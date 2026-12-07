using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Services;

public static class PaymentMapper
{
    public static PaymentDto ToDto(Payment p, string? customerName = null, string? bookingRef = null) => new()
    {
        Id = p.Id,
        UserId = p.UserId,
        CustomerName = p.User?.FullName ?? customerName ?? "",
        ReservationId = p.ReservationId,
        BookingRef = p.Reservation?.BookingRef ?? bookingRef,
        Purpose = p.Purpose,
        Method = p.Method,
        MethodDetail = p.MethodDetail,
        Amount = p.Amount,
        Currency = p.Currency,
        Status = p.Status,
        GatewayRef = p.GatewayRef,
        FailureReason = p.FailureReason,
        RefundAmount = p.RefundAmount,
        RefundedAt = p.RefundedAt,
        Description = p.Description,
        CreatedAt = p.CreatedAt,
        PaidAt = p.PaidAt,
    };
}

/// <summary>
/// Payments (FR-19..FR-23, FR-25..FR-27): reservations, wallet top-ups and membership fees.
/// Each payment is recorded in PAYMENTS whether it succeeds or fails.
/// </summary>
public class PaymentService(
    AppDbContext db,
    IPaymentGateway gateway,
    WalletService wallets,
    MembershipService membership,
    ReservationService reservations,
    AuditService audit,
    NotificationService notifications)
{
    public async Task<CheckoutResultDto> CheckoutAsync(CheckoutRequest req, Guid userId, CancellationToken ct = default)
    {
        var user = await db.Users.Include(u => u.SubscriptionTier).FirstOrDefaultAsync(u => u.Id == userId, ct)
                   ?? throw new NotFoundException("Account not found.");
        if (user.Role != UserRole.Customer)
            throw new ForbiddenException("Only customer accounts can make payments.");

        return req.Purpose switch
        {
            PaymentPurpose.Reservation => await PayReservationAsync(req, user, ct),
            PaymentPurpose.WalletTopup => await TopUpAsync(req, user, ct),
            PaymentPurpose.Subscription => await PaySubscriptionAsync(req, user, ct),
            _ => throw new FieldValidationException("purpose", "Unknown payment purpose."),
        };
    }

    private async Task<CheckoutResultDto> PayReservationAsync(CheckoutRequest req, User user, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.LockRowAsync(LockableTable.Reservations, req.ReservationId!.Value, ct);
        var r = await db.Reservations
                    .Include(x => x.Payments).Include(x => x.OriginAirport).Include(x => x.DestAirport)
                    .Include(x => x.Aircraft).Include(x => x.User).Include(x => x.Rewards)
                    .FirstOrDefaultAsync(x => x.Id == req.ReservationId && x.UserId == user.Id, ct)
                ?? throw new NotFoundException("Reservation not found.");

        if (r.Payments.Any(p => p.Status == PaymentStatus.Paid))
            throw new ConflictException("This reservation is already paid.");
        if (r.Status != ReservationStatus.Pending)
            throw new ConflictException($"This reservation can no longer be paid (status: {r.Status.ToString().ToLowerInvariant()}).");
        if (r.HoldExpiresAt is null || r.HoldExpiresAt <= DateTime.UtcNow)
            throw new ConflictException("The payment window for this booking has expired. Please book again.");

        var payment = NewPayment(user, PaymentPurpose.Reservation, req.Method!.Value, r.TotalAmount,
            $"Charter {r.BookingRef}: {r.OriginAirport.Code} → {r.DestAirport.Code}");
        payment.ReservationId = r.Id;
        db.Payments.Add(payment);

        await ChargeAsync(payment, req, user, WalletTransactionType.Payment, $"Payment for booking {r.BookingRef}", r.Id, ct);
        if (payment.Status == PaymentStatus.Paid) reservations.MarkConfirmed(r);

        audit.Log(payment.Status == PaymentStatus.Paid ? "PAYMENT_SUCCEEDED" : "PAYMENT_FAILED", nameof(Payment), payment.Id,
            new { payment.GatewayRef, payment.Amount, Method = payment.Method.ToString(), r.BookingRef, payment.FailureReason });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (payment.Status == PaymentStatus.Paid)
        {
            notifications.PaymentReceipt(user, payment);
            notifications.ReservationConfirmed(r);
        }
        return Result(payment, user, r.Status,
            payment.Status == PaymentStatus.Paid
                ? $"Payment received. Booking {r.BookingRef} is confirmed."
                : payment.FailureReason ?? "Payment failed.");
    }

    private async Task<CheckoutResultDto> TopUpAsync(CheckoutRequest req, User user, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var amount = Math.Round(req.Amount!.Value, 2);
        var payment = NewPayment(user, PaymentPurpose.WalletTopup, req.Method!.Value, amount, "FLYNX wallet top-up");
        db.Payments.Add(payment);

        var result = gateway.Charge(req, amount);
        Apply(payment, result);
        if (payment.Status == PaymentStatus.Paid)
            await wallets.ApplyAsync(user.Id, amount, WalletTransactionType.Topup,
                $"Top-up via {payment.MethodDetail}", payment.Id, null, ct);

        audit.Log(payment.Status == PaymentStatus.Paid ? "WALLET_TOPUP" : "PAYMENT_FAILED", nameof(Payment), payment.Id,
            new { payment.GatewayRef, payment.Amount, payment.FailureReason });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (payment.Status == PaymentStatus.Paid) notifications.PaymentReceipt(user, payment);
        return Result(payment, user, null, payment.Status == PaymentStatus.Paid
            ? $"₱{amount:N2} was added to your wallet."
            : payment.FailureReason ?? "Payment failed.");
    }

    private async Task<CheckoutResultDto> PaySubscriptionAsync(CheckoutRequest req, User user, CancellationToken ct)
    {
        var tier = await db.SubscriptionTiers.FirstOrDefaultAsync(t => t.Id == req.SubscriptionTierId && t.IsActive, ct)
                   ?? throw new FieldValidationException("subscriptionTierId", "This membership tier is not available.");
        if (tier.MonthlyFee <= 0)
            throw new FieldValidationException("subscriptionTierId", $"{tier.Name} is free, so choose it without paying.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.LockRowAsync(LockableTable.Users, user.Id, ct);
        var payment = NewPayment(user, PaymentPurpose.Subscription, req.Method!.Value, tier.MonthlyFee,
            $"{tier.Name} membership, 1 month");
        db.Payments.Add(payment);

        await ChargeAsync(payment, req, user, WalletTransactionType.Subscription, $"{tier.Name} membership fee", null, ct);
        if (payment.Status == PaymentStatus.Paid) membership.Activate(user, tier);

        audit.Log(payment.Status == PaymentStatus.Paid ? "SUBSCRIPTION_PAID" : "PAYMENT_FAILED", nameof(Payment), payment.Id,
            new { payment.GatewayRef, payment.Amount, Tier = tier.Name, payment.FailureReason });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (payment.Status == PaymentStatus.Paid) notifications.PaymentReceipt(user, payment);
        return Result(payment, user, null, payment.Status == PaymentStatus.Paid
            ? user.SubscriptionExpiresAt is { } until
                ? $"Welcome to {tier.Name}! Your membership is active until {Validation.Clock.FormatPhDate(until)}."
                : $"Welcome to {tier.Name}!"
            : payment.FailureReason ?? "Payment failed.");
    }

    /// <summary>Wallet payments move money inside FLYNX; everything else goes to the gateway.</summary>
    private async Task ChargeAsync(Payment payment, CheckoutRequest req, User user, WalletTransactionType walletType,
        string description, Guid? reservationId, CancellationToken ct)
    {
        if (payment.Method == PaymentMethod.Wallet)
        {
            // Throws 400 "Insufficient balance" (and nothing is saved) if the wallet cannot cover it.
            await wallets.ApplyAsync(user.Id, -payment.Amount, walletType, description, payment.Id, reservationId, ct);
            payment.Status = PaymentStatus.Paid;
            payment.PaidAt = DateTime.UtcNow;
            payment.MethodDetail = "FLYNX Wallet";
            return;
        }
        Apply(payment, gateway.Charge(req, payment.Amount));
    }

    private static void Apply(Payment payment, GatewayResult result)
    {
        payment.GatewayRef = result.GatewayRef;
        payment.MethodDetail = result.MethodDetail.Length > 60 ? result.MethodDetail[..60] : result.MethodDetail;
        payment.Status = result.Success ? PaymentStatus.Paid : PaymentStatus.Failed;
        payment.FailureReason = result.FailureReason;
        payment.PaidAt = result.Success ? DateTime.UtcNow : null;
    }

    private static Payment NewPayment(User user, PaymentPurpose purpose, PaymentMethod method, decimal amount, string description) => new()
    {
        Id = Guid.NewGuid(),
        UserId = user.Id,
        Purpose = purpose,
        Method = method,
        Amount = amount,
        Currency = "PHP",
        Status = PaymentStatus.Pending,
        GatewayRef = BookingRef.NewGatewayRef(),
        Description = description,
    };

    private CheckoutResultDto Result(Payment payment, User user, ReservationStatus? reservationStatus, string message)
    {
        var wallet = db.TopupWallets.Local.FirstOrDefault(w => w.UserId == user.Id);
        return new CheckoutResultDto
        {
            Success = payment.Status == PaymentStatus.Paid,
            Message = message,
            Payment = PaymentMapper.ToDto(payment, user.FullName),
            ReservationStatus = reservationStatus,
            WalletBalance = wallet?.Balance,
            SubscriptionTierName = user.SubscriptionTier?.Name,
            SubscriptionExpiresAt = user.SubscriptionExpiresAt,
        };
    }

    // ------------------------------------------------------------------ admin actions

    /// <summary>Resolve a payment stuck in PENDING (e.g. a bank transfer confirmed by phone).</summary>
    public async Task<PaymentDto> UpdateStatusAsync(Guid id, PaymentStatus status, string? note, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var payment = await db.Payments.Include(p => p.User).Include(p => p.Reservation)
                          .FirstOrDefaultAsync(p => p.Id == id, ct)
                      ?? throw new NotFoundException("Payment not found.");
        if (payment.Status != PaymentStatus.Pending)
            throw new ConflictException($"Only pending payments can be updated. This one is {payment.Status.ToString().ToLowerInvariant()}.");

        if (status == PaymentStatus.Failed)
        {
            payment.Status = PaymentStatus.Failed;
            payment.FailureReason = string.IsNullOrWhiteSpace(note) ? "Marked failed by FLYNX" : note.Trim();
        }
        else
        {
            switch (payment.Purpose)
            {
                case PaymentPurpose.Reservation:
                    await db.LockRowAsync(LockableTable.Reservations, payment.ReservationId!.Value, ct);
                    await db.Entry(payment.Reservation!).ReloadAsync(ct);
                    if (payment.Reservation!.Status != ReservationStatus.Pending)
                        throw new ConflictException($"The reservation is already {payment.Reservation.Status.ToString().ToLowerInvariant()}. Mark this payment as failed instead.");
                    reservations.MarkConfirmed(payment.Reservation);
                    break;
                case PaymentPurpose.WalletTopup:
                    await wallets.ApplyAsync(payment.UserId, payment.Amount, WalletTransactionType.Topup,
                        "Top-up confirmed by FLYNX", payment.Id, null, ct);
                    break;
                case PaymentPurpose.Subscription:
                    var tier = await db.SubscriptionTiers.FirstOrDefaultAsync(t => t.MonthlyFee == payment.Amount && t.IsActive, ct)
                               ?? throw new ConflictException("No active tier matches this payment amount.");
                    membership.Activate(payment.User, tier);
                    break;
            }
            payment.Status = PaymentStatus.Paid;
            payment.PaidAt = DateTime.UtcNow;
            payment.FailureReason = null;
        }

        audit.Log("PAYMENT_STATUS_UPDATED", nameof(Payment), payment.Id, new { payment.GatewayRef, Status = status, note });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return PaymentMapper.ToDto(payment);
    }

    /// <summary>
    /// Full refund of a payment by an admin (FR-16, FR-23). Refunding a confirmed booking's payment cancels the booking;
    /// refunding a top-up takes the money back out of the wallet; refunding a membership ends it.
    /// </summary>
    public async Task<PaymentDto> RefundAsync(Guid id, string reason, Actor actor, CancellationToken ct = default)
    {
        var target = await db.Payments.AsNoTracking().Include(p => p.Reservation)
                         .FirstOrDefaultAsync(p => p.Id == id, ct)
                     ?? throw new NotFoundException("Payment not found.");

        if (target.Purpose == PaymentPurpose.Reservation && target.Reservation is { Status: ReservationStatus.Confirmed or ReservationStatus.Pending })
        {
            if (target.Status != PaymentStatus.Paid) throw new ConflictException("Only paid payments can be refunded.");
            await reservations.CancelAsync(target.ReservationId!.Value, $"Refunded by FLYNX: {reason}", actor, ct);
            return PaymentMapper.ToDto(await db.Payments.AsNoTracking().Include(p => p.User).Include(p => p.Reservation)
                .FirstAsync(p => p.Id == id, ct));
        }

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var payment = await db.Payments.Include(p => p.User).Include(p => p.Reservation)
            .FirstAsync(p => p.Id == id, ct);
        var remaining = payment.Amount - (payment.RefundAmount ?? 0);
        if (payment.Status is not (PaymentStatus.Paid or PaymentStatus.Refunded) || remaining <= 0)
            throw new ConflictException("There is nothing left to refund on this payment.");

        switch (payment.Purpose)
        {
            case PaymentPurpose.WalletTopup:
                // Take the top-up back out of the wallet first (fails if it was already spent).
                await wallets.ApplyAsync(payment.UserId, -remaining, WalletTransactionType.Adjustment,
                    $"Top-up {payment.GatewayRef} refunded to {payment.MethodDetail}", payment.Id, null, ct);
                gateway.Refund(payment, remaining);
                payment.Status = PaymentStatus.Refunded;
                payment.RefundAmount = payment.Amount;
                payment.RefundedAt = DateTime.UtcNow;
                break;
            case PaymentPurpose.Subscription:
                await reservations.RefundPaymentAsync(payment, remaining, $"Membership refund: {reason}", ct);
                if (payment.User.SubscriptionExpiresAt > DateTime.UtcNow)
                {
                    payment.User.SubscriptionExpiresAt = DateTime.UtcNow;
                }
                break;
            default:
                // Completed or already-cancelled bookings: refund what is left without changing the booking.
                await reservations.RefundPaymentAsync(payment, remaining, $"Refund for booking {payment.Reservation?.BookingRef}: {reason}", ct);
                break;
        }

        audit.Log("PAYMENT_REFUNDED_BY_ADMIN", nameof(Payment), payment.Id, new { payment.GatewayRef, Amount = remaining, reason });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return PaymentMapper.ToDto(payment);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var payment = await db.Payments.FirstOrDefaultAsync(p => p.Id == id, ct)
                      ?? throw new NotFoundException("Payment not found.");
        if (payment.Status != PaymentStatus.Failed)
            throw new ConflictException("Only failed payments can be deleted. Paid and refunded payments are kept for accounting.");
        db.Payments.Remove(payment);
        audit.Log("PAYMENT_DELETED", nameof(Payment), payment.Id, new { payment.GatewayRef, payment.Amount });
        await db.SaveChangesAsync(ct);
    }
}
