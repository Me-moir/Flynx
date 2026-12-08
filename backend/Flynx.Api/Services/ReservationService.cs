using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Validation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Services;

public record BookingCalculation(
    FareQuoteDto Quote, Aircraft Aircraft, Airport Origin, Airport Destination,
    DateTime DepartUtc, DateTime? ReturnUtc, DateTime BlockStart, DateTime BlockEnd, RouteEstimate Route);

/// <summary>
/// Reservation life cycle (FR-07..FR-10, FR-22, BR-01, BR-02, BR-08..BR-15):
/// PENDING (aircraft held for 30 minutes) → CONFIRMED (paid) → COMPLETED (flown),
/// or CANCELLED (by the customer, the operator, FLYNX, or because the hold expired).
/// </summary>
public class ReservationService(
    AppDbContext db,
    PricingService pricing,
    MembershipService membership,
    RewardService rewards,
    WalletService wallets,
    IPaymentGateway gateway,
    AuditService audit,
    NotificationService notifications,
    IOptions<BookingOptions> options)
{
    private readonly BookingOptions _opt = options.Value;

    // ------------------------------------------------------------------ queries

    public IQueryable<Reservation> Query() => db.Reservations
        .Include(r => r.User)
        .Include(r => r.Aircraft).ThenInclude(a => a.Owner).ThenInclude(o => o.User)
        .Include(r => r.OriginAirport)
        .Include(r => r.DestAirport)
        .Include(r => r.Passengers)
        .Include(r => r.Payments)
        .Include(r => r.Rewards)
        .AsSplitQuery();

    /// <summary>
    /// Customers see their own bookings, owners the bookings of their aircraft, admins and the system
    /// everything. Anyone else (no FLYNX profile, or a deactivated one) sees nothing.
    /// </summary>
    public static IQueryable<Reservation> VisibleTo(IQueryable<Reservation> query, Actor actor) =>
        actor.IsAdmin || actor.IsSystem ? query
        : actor.IsOwner && actor.OwnerId is { } ownerId ? query.Where(r => r.Aircraft.OwnerId == ownerId)
        : actor.IsCustomer && actor.UserId is { } userId ? query.Where(r => r.UserId == userId)
        : query.Where(r => false);

    public async Task<Reservation> GetAsync(Guid id, Actor actor, CancellationToken ct = default) =>
        await VisibleTo(Query(), actor).FirstOrDefaultAsync(r => r.Id == id, ct)
        ?? throw new NotFoundException("Reservation not found.");

    public ReservationDto ToDto(Reservation r)
    {
        var now = DateTime.UtcNow;
        var payments = r.Payments.Where(p => p.Purpose == PaymentPurpose.Reservation)
            .OrderByDescending(p => p.CreatedAt).ToList();
        return new ReservationDto
        {
            Id = r.Id,
            BookingRef = r.BookingRef,
            Status = r.Status,
            TripType = r.TripType,
            DepartAt = r.DepartAt,
            ArrivalAt = r.ArrivalAt,
            ReturnAt = r.ReturnAt,
            ReturnArrivalAt = r.ReturnArrivalAt,
            EstFlightMinutes = r.EstFlightMinutes,
            DistanceKm = r.DistanceKm,
            PaxCount = r.PaxCount,
            Insured = r.Insured,
            BaseFare = r.BaseFare,
            InsuranceFee = r.InsuranceFee,
            DiscountPercent = r.DiscountPercent,
            DiscountAmount = r.DiscountAmount,
            PointsRedeemed = r.PointsRedeemed,
            PointsDiscount = r.PointsDiscount,
            TotalAmount = r.TotalAmount,
            Currency = r.Currency,
            SpecialRequests = r.SpecialRequests,
            HoldExpiresAt = r.HoldExpiresAt,
            ConfirmedAt = r.ConfirmedAt,
            CancelledAt = r.CancelledAt,
            CancellationReason = r.CancellationReason,
            CompletedAt = r.CompletedAt,
            CreatedAt = r.CreatedAt,
            Customer = r.User is null ? new UserSummaryDto { Id = r.UserId } : Map.UserSummary(r.User),
            Aircraft = Map.AircraftSummary(r.Aircraft),
            Origin = Map.Airport(r.OriginAirport),
            Destination = Map.Airport(r.DestAirport),
            Passengers = r.Passengers.OrderByDescending(p => p.IsLead).ThenBy(p => p.FullName)
                .Select(p => new PassengerDto
                {
                    Id = p.Id, FullName = p.FullName, BirthDate = p.BirthDate, Nationality = p.Nationality,
                    IdDocumentNo = p.IdDocumentNo, IsLead = p.IsLead,
                }).ToList(),
            Payments = payments.Select(p => PaymentMapper.ToDto(p, r.User?.FullName, r.BookingRef)).ToList(),
            AmountPaid = payments.Where(p => p.Status is PaymentStatus.Paid or PaymentStatus.Refunded).Sum(p => p.Amount),
            AmountRefunded = payments.Sum(p => p.RefundAmount ?? 0),
            PointsEarned = r.Rewards.Where(x => x.Type == RewardType.Earned).Sum(x => x.Points),
            CanPay = r.Status == ReservationStatus.Pending && r.HoldExpiresAt > now,
            CanCancel = r.Status == ReservationStatus.Pending ||
                        (r.Status == ReservationStatus.Confirmed && r.DepartAt > now.AddHours(_opt.PartialRefundHours)),
            CanComplete = r.Status == ReservationStatus.Confirmed && now >= (r.ReturnAt ?? r.DepartAt),
            CanEditDetails = r.Status is ReservationStatus.Pending or ReservationStatus.Confirmed && r.DepartAt > now,
        };
    }

    // ------------------------------------------------------------------ pricing & availability

    /// <summary>
    /// Validates a trip request and prices it. Field problems throw <see cref="FieldValidationException"/>;
    /// availability problems (aircraft busy, out of range, not bookable) set Quote.Available = false.
    /// </summary>
    public async Task<BookingCalculation> CalculateAsync(QuoteRequest req, User? customer, bool strictPoints,
        int minLeadHours, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, List<string>>();
        void Error(string field, string message)
        {
            if (!errors.TryGetValue(field, out var list)) errors[field] = list = [];
            list.Add(message);
        }
        void ThrowIfErrors()
        {
            if (errors.Count > 0)
                throw new FieldValidationException(errors.ToDictionary(e => e.Key, e => e.Value.ToArray()));
        }

        var aircraft = await db.Aircraft.WithDetails().FirstOrDefaultAsync(a => a.Id == req.AircraftId, ct);
        var origin = await db.Airports.FirstOrDefaultAsync(a => a.Id == req.OriginAirportId, ct);
        var destination = await db.Airports.FirstOrDefaultAsync(a => a.Id == req.DestAirportId, ct);
        if (aircraft is null) Error("aircraftId", "This aircraft does not exist.");
        if (origin is null || !origin.IsActive) Error("originAirportId", "Choose an active departure airport.");
        if (destination is null || !destination.IsActive) Error("destAirportId", "Choose an active destination.");
        ThrowIfErrors();

        // Fixed-wing aircraft need a runway: heliports are for helicopters only.
        if (aircraft!.Category != AircraftCategory.Helicopter)
        {
            if (origin!.Type == AirportType.Heliport)
                Error("originAirportId", $"{origin.Name} is a heliport, so only helicopters can use it.");
            if (destination!.Type == AirportType.Heliport)
                Error("destAirportId", $"{destination.Name} is a heliport, so only helicopters can use it.");
        }

        var pax = req.PaxCount ?? 1;
        if (pax > aircraft.SeatCapacity)
            Error("paxCount", $"The {aircraft.Model} seats up to {aircraft.SeatCapacity} passengers.");

        var now = DateTime.UtcNow;
        var depart = ToUtcMinute(req.DepartAt!.Value);
        if (depart < now.AddHours(minLeadHours))
            Error("departAt", minLeadHours > 0
                ? $"Departure must be at least {minLeadHours} hours from now."
                : "Departure must be in the future.");
        else if (depart > now.AddDays(_opt.MaxAdvanceDays))
            Error("departAt", $"Bookings open up to {_opt.MaxAdvanceDays} days ahead.");

        var route = pricing.EstimateRoute(origin!, destination!, aircraft);
        var tripType = req.TripType ?? TripType.OneWay;
        DateTime? returnUtc = null;
        if (tripType == TripType.RoundTrip && req.ReturnAt is { } returnAt)
        {
            returnUtc = ToUtcMinute(returnAt);
            var earliest = depart.AddMinutes(route.FlightMinutes + _opt.TurnaroundMinutes);
            if (returnUtc < earliest)
                Error("returnAt", $"The return can depart from {Clock.FormatPh(earliest)} at the earliest (flight time plus turnaround).");
            else if (returnUtc > depart.AddDays(30))
                Error("returnAt", "A round trip must return within 30 days. Book two one-way trips instead.");
        }
        ThrowIfErrors();

        var tier = customer is null
            ? await membership.GetFreeTierAsync(ct)
            : await membership.GetEffectiveTierAsync(customer, ct);
        var rule = await rewards.GetActiveRuleAsync(ct);
        var balance = customer is null ? 0 : await rewards.GetBalanceAsync(customer.Id, ct);
        var quote = pricing.Quote(aircraft, origin!, destination!, tripType, pax, req.Insured, tier,
            req.PointsToRedeem, balance, rule);

        if (strictPoints && req.PointsToRedeem > 0 && quote.PointsRedeemed != req.PointsToRedeem)
        {
            var message = rule is null ? "Rewards are not available right now."
                : req.PointsToRedeem > balance ? $"You only have {balance:N0} points."
                : req.PointsToRedeem < rule.MinRedeemPoints ? $"Redeem at least {rule.MinRedeemPoints:N0} points at a time."
                : $"You can redeem up to {quote.MaxRedeemablePoints:N0} points on this booking.";
            throw new FieldValidationException("pointsToRedeem", message);
        }

        var block = pricing.BlockWindow(depart, returnUtc, route.FlightMinutes);
        quote.DepartAt = depart;
        quote.ArrivalAt = depart.AddMinutes(route.FlightMinutes);
        quote.ReturnAt = returnUtc;
        quote.ReturnArrivalAt = returnUtc?.AddMinutes(route.FlightMinutes);

        if (quote.Available)
        {
            var issues = AircraftRules.BookabilityIssues(aircraft, Clock.TodayPh);
            if (issues.Count > 0)
            {
                quote.Available = false;
                quote.UnavailableReason = issues[0];
            }
        }
        if (quote.Available)
        {
            var conflict = await FindConflictAsync(aircraft.Id, block.Start, block.End, null, ct);
            if (conflict is not null)
            {
                quote.Available = false;
                quote.UnavailableReason =
                    $"This aircraft is already reserved from {Clock.FormatPh(conflict.BlockStartAt)} to {Clock.FormatPh(conflict.BlockEndAt)} " +
                    "(including preparation and turnaround). Choose another time or aircraft.";
            }
        }

        return new BookingCalculation(quote, aircraft, origin!, destination!, depart, returnUtc, block.Start, block.End, route);
    }

    /// <summary>BR-08: an aircraft cannot have two active reservations whose block windows overlap.</summary>
    public Task<Reservation?> FindConflictAsync(Guid aircraftId, DateTime start, DateTime end, Guid? excludeId,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        return db.Reservations.AsNoTracking()
            .Where(r => r.AircraftId == aircraftId &&
                        (excludeId == null || r.Id != excludeId.Value) &&
                        (r.Status == ReservationStatus.Confirmed ||
                         (r.Status == ReservationStatus.Pending && r.HoldExpiresAt > now)) &&
                        r.BlockStartAt < end && r.BlockEndAt > start)
            .OrderBy(r => r.BlockStartAt)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<FareQuoteDto> QuoteAsync(QuoteRequest req, Guid? userId, CancellationToken ct = default)
    {
        User? customer = null;
        if (userId is not null)
        {
            customer = await db.Users.Include(u => u.SubscriptionTier).FirstOrDefaultAsync(u => u.Id == userId, ct);
            if (customer?.Role != UserRole.Customer) customer = null;
        }
        var calc = await CalculateAsync(req, customer, strictPoints: false, _opt.MinLeadHours, ct);
        return calc.Quote;
    }

    // ------------------------------------------------------------------ create

    public async Task<ReservationDto> CreateAsync(CreateReservationRequest req, Actor actor, CancellationToken ct = default)
    {
        if (!actor.IsAdmin && !actor.IsCustomer)
            throw new ForbiddenException("Only customer accounts can book flights.");
        var customerId = actor.IsAdmin
            ? req.CustomerId ?? throw new FieldValidationException("customerId", "Choose the customer you are booking for.")
            : actor.UserId!.Value;

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Row locks serialise bookings of the same aircraft (no double booking)
        // and of the same customer (points cannot be spent twice).
        await db.LockRowAsync(LockableTable.Aircraft, req.AircraftId!.Value, ct);
        await db.LockRowAsync(LockableTable.Users, customerId, ct);

        var customer = await db.Users.Include(u => u.SubscriptionTier).FirstOrDefaultAsync(u => u.Id == customerId, ct)
            ?? throw new FieldValidationException("customerId", "Customer not found.");
        if (customer.Role != UserRole.Customer)
            throw new FieldValidationException("customerId", "Only customer accounts can hold reservations.");
        if (!customer.IsActive)
            throw new ForbiddenException("This customer account is deactivated.");

        await ExpireHoldsAsync(req.AircraftId, ct); // release unpaid holds that already timed out

        var calc = await CalculateAsync(req, customer, strictPoints: true,
            actor.IsAdmin ? 0 : _opt.MinLeadHours, ct);
        if (!calc.Quote.Available)
            throw new ConflictException(calc.Quote.UnavailableReason ?? "This aircraft is not available.");

        var now = DateTime.UtcNow;
        var q = calc.Quote;
        var reservation = new Reservation
        {
            Id = Guid.NewGuid(),
            BookingRef = await NewBookingRefAsync(ct),
            UserId = customer.Id,
            User = customer,
            AircraftId = calc.Aircraft.Id,
            Aircraft = calc.Aircraft,
            OriginAirportId = calc.Origin.Id,
            OriginAirport = calc.Origin,
            DestAirportId = calc.Destination.Id,
            DestAirport = calc.Destination,
            TripType = req.TripType ?? TripType.OneWay,
            DepartAt = calc.DepartUtc,
            ReturnAt = calc.ReturnUtc,
            EstFlightMinutes = calc.Route.FlightMinutes,
            DistanceKm = (decimal)calc.Route.DistanceKm,
            BlockStartAt = calc.BlockStart,
            BlockEndAt = calc.BlockEnd,
            PaxCount = req.PaxCount!.Value,
            Insured = req.Insured,
            Status = ReservationStatus.Pending,
            BaseFare = q.BaseFare,
            InsuranceFee = q.InsuranceFee,
            DiscountPercent = q.DiscountPercent,
            DiscountAmount = q.DiscountAmount,
            PointsRedeemed = q.PointsRedeemed,
            PointsDiscount = q.PointsDiscount,
            TotalAmount = q.Total,
            Currency = "PHP",
            SpecialRequests = Clean(req.SpecialRequests),
            HoldExpiresAt = now.AddMinutes(_opt.HoldMinutes),
        };

        var lead = true;
        foreach (var p in req.Passengers!)
        {
            reservation.Passengers.Add(new ReservationPassenger
            {
                Id = Guid.NewGuid(),
                FullName = p.FullName!.Trim(),
                BirthDate = p.BirthDate,
                Nationality = Clean(p.Nationality),
                IdDocumentNo = Clean(p.IdDocumentNo),
                IsLead = lead,
            });
            lead = false;
        }
        db.Reservations.Add(reservation);

        if (q.PointsRedeemed > 0)
        {
            db.Rewards.Add(new Reward
            {
                Id = Guid.NewGuid(),
                UserId = customer.Id,
                ReservationId = reservation.Id,
                Points = -q.PointsRedeemed,
                Type = RewardType.Redeemed,
                Description = $"Redeemed on booking {reservation.BookingRef} (−₱{q.PointsDiscount:N2})",
            });
        }

        if (reservation.TotalAmount == 0) // fully covered by points: nothing to pay
            MarkConfirmed(reservation);

        audit.Log("RESERVATION_CREATED", nameof(Reservation), reservation.Id, new
        {
            reservation.BookingRef, reservation.TotalAmount, BookedBy = actor.IsAdmin ? "ADMIN" : "CUSTOMER",
        });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (reservation.Status == ReservationStatus.Confirmed) notifications.ReservationConfirmed(reservation);
        else notifications.ReservationCreated(reservation);
        return ToDto(reservation);
    }

    public void MarkConfirmed(Reservation r)
    {
        r.Status = ReservationStatus.Confirmed;
        r.ConfirmedAt = DateTime.UtcNow;
        r.HoldExpiresAt = null;
        audit.Log("RESERVATION_CONFIRMED", nameof(Reservation), r.Id, new { r.BookingRef });
    }

    // ------------------------------------------------------------------ change

    /// <summary>Customer (or admin) update of passenger names and special requests before departure.</summary>
    public async Task<ReservationDto> UpdateDetailsAsync(Guid id, UpdateReservationDetailsRequest req, Actor actor,
        CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var r = await LockAndLoadAsync(id, actor, ct);
        if (r.Status is not (ReservationStatus.Pending or ReservationStatus.Confirmed) || r.DepartAt <= DateTime.UtcNow)
            throw new ConflictException("Passenger details can only be changed before departure.");
        if (req.Passengers!.Count != r.PaxCount)
            throw new FieldValidationException("passengers", (r.PaxCount == 1 ? "Enter the passenger's details." : $"Enter the details of all {r.PaxCount} passengers."));

        foreach (var old in r.Passengers.ToList()) db.ReservationPassengers.Remove(old);
        var lead = true;
        foreach (var p in req.Passengers)
        {
            db.ReservationPassengers.Add(new ReservationPassenger
            {
                Id = Guid.NewGuid(),
                ReservationId = r.Id,
                FullName = p.FullName!.Trim(),
                BirthDate = p.BirthDate,
                Nationality = Clean(p.Nationality),
                IdDocumentNo = Clean(p.IdDocumentNo),
                IsLead = lead,
            });
            lead = false;
        }
        r.SpecialRequests = Clean(req.SpecialRequests);
        r.UpdatedAt = DateTime.UtcNow;
        audit.Log("RESERVATION_DETAILS_UPDATED", nameof(Reservation), r.Id, new { r.BookingRef, Passengers = req.Passengers.Count });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ToDto(await GetAsync(id, actor, ct));
    }

    /// <summary>Operator/admin reschedule. The fare stays the same; the new time must be free.</summary>
    public async Task<ReservationDto> RescheduleAsync(Guid id, AdminUpdateReservationRequest req, Actor actor,
        CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var aircraftId = await VisibleTo(db.Reservations, actor).Where(x => x.Id == id)
            .Select(x => (Guid?)x.AircraftId).FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Reservation not found.");
        await db.LockRowAsync(LockableTable.Aircraft, aircraftId, ct);
        var r = await LockAndLoadAsync(id, actor, ct);

        if (r.Status is not (ReservationStatus.Pending or ReservationStatus.Confirmed))
            throw new ConflictException("Only pending or confirmed reservations can be rescheduled.");

        var depart = ToUtcMinute(req.DepartAt!.Value);
        if (depart <= DateTime.UtcNow)
            throw new FieldValidationException("departAt", "The new departure must be in the future.");

        DateTime? returnUtc = null;
        if (r.TripType == TripType.RoundTrip)
        {
            if (req.ReturnAt is null)
                throw new FieldValidationException("returnAt", "Return date and time are required for a round trip.");
            returnUtc = ToUtcMinute(req.ReturnAt.Value);
            var earliest = depart.AddMinutes(r.EstFlightMinutes + _opt.TurnaroundMinutes);
            if (returnUtc < earliest)
                throw new FieldValidationException("returnAt",
                    $"The return can depart from {Clock.FormatPh(earliest)} at the earliest (flight time plus turnaround).");
        }

        var block = pricing.BlockWindow(depart, returnUtc, r.EstFlightMinutes);
        var conflict = await FindConflictAsync(r.AircraftId, block.Start, block.End, r.Id, ct);
        if (conflict is not null)
            throw new ConflictException(
                $"The aircraft is already reserved from {Clock.FormatPh(conflict.BlockStartAt)} to {Clock.FormatPh(conflict.BlockEndAt)}.");

        var previous = new { r.DepartAt, r.ReturnAt };
        r.DepartAt = depart;
        r.ReturnAt = returnUtc;
        r.BlockStartAt = block.Start;
        r.BlockEndAt = block.End;
        r.SpecialRequests = Clean(req.SpecialRequests);
        audit.Log("RESERVATION_RESCHEDULED", nameof(Reservation), r.Id, new
        {
            r.BookingRef, From = previous, To = new { r.DepartAt, r.ReturnAt },
        });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ToDto(r);
    }

    // ------------------------------------------------------------------ cancel

    public CancellationPreviewDto PreviewCancellation(Reservation r, Actor actor)
    {
        var paid = r.Payments.Where(p => p.Purpose == PaymentPurpose.Reservation && p.Status == PaymentStatus.Paid)
            .Sum(p => p.Amount);
        var preview = new CancellationPreviewDto { AmountPaid = paid };

        switch (r.Status)
        {
            case ReservationStatus.Cancelled:
                preview.Message = "This reservation is already cancelled.";
                return preview;
            case ReservationStatus.Completed:
                preview.Message = "Completed flights cannot be cancelled.";
                return preview;
            case ReservationStatus.Pending:
                preview.CanCancel = true;
                preview.RefundPercent = 100;
                preview.RefundAmount = paid;
                preview.PointsRestored = r.PointsRedeemed;
                preview.Message = "Nothing has been charged yet. The aircraft will be released" +
                                  (r.PointsRedeemed > 0 ? $" and your {r.PointsRedeemed:N0} points returned." : ".");
                return preview;
        }

        int percent;
        if (!actor.IsCustomer)
        {
            percent = 100; // the operator or FLYNX cancelled: customer is always fully refunded
        }
        else
        {
            var hoursLeft = (r.DepartAt - DateTime.UtcNow).TotalHours;
            if (hoursLeft >= _opt.FullRefundHours) percent = 100;
            else if (hoursLeft >= _opt.PartialRefundHours) percent = _opt.PartialRefundPercent;
            else
            {
                preview.Message = $"Online cancellation closes {_opt.PartialRefundHours} hours before departure. " +
                                  "Please contact FLYNX support for help with this booking.";
                return preview;
            }
        }

        preview.CanCancel = true;
        preview.RefundPercent = percent;
        preview.RefundAmount = Math.Round(paid * percent / 100m, 2);
        preview.PointsRestored = (int)Math.Floor(r.PointsRedeemed * percent / 100m);
        preview.Message = !actor.IsCustomer
            ? $"The customer will receive a full refund of ₱{preview.RefundAmount:N2}."
            : percent == 100
                ? $"You are cancelling more than {_opt.FullRefundHours} hours before departure: full refund of ₱{preview.RefundAmount:N2}."
                : $"Cancelling {_opt.PartialRefundHours}–{_opt.FullRefundHours} hours before departure refunds {percent}%: ₱{preview.RefundAmount:N2}.";
        return preview;
    }

    public async Task<CancellationPreviewDto> PreviewCancellationAsync(Guid id, Actor actor, CancellationToken ct = default) =>
        PreviewCancellation(await GetAsync(id, actor, ct), actor);

    public async Task<ReservationDto> CancelAsync(Guid id, string reason, Actor actor, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var r = await LockAndLoadAsync(id, actor, ct);
        var preview = PreviewCancellation(r, actor);
        if (!preview.CanCancel)
            throw new AppException(preview.Message, StatusCodes.Status409Conflict, "Cannot cancel");

        var now = DateTime.UtcNow;
        decimal refunded = 0;
        foreach (var p in r.Payments.Where(p => p.Purpose == PaymentPurpose.Reservation && p.Status == PaymentStatus.Paid).ToList())
        {
            var amount = Math.Round(p.Amount * preview.RefundPercent / 100m, 2);
            if (amount <= 0) continue;
            await RefundPaymentAsync(p, amount, $"Refund for cancelled booking {r.BookingRef}", ct);
            refunded += amount;
        }
        foreach (var p in r.Payments.Where(p => p.Status == PaymentStatus.Pending))
        {
            p.Status = PaymentStatus.Failed;
            p.FailureReason = "Reservation cancelled";
        }
        if (preview.PointsRestored > 0)
        {
            db.Rewards.Add(new Reward
            {
                Id = Guid.NewGuid(),
                UserId = r.UserId,
                ReservationId = r.Id,
                Points = preview.PointsRestored,
                Type = RewardType.Adjustment,
                Description = $"Points returned after booking {r.BookingRef} was cancelled",
            });
        }

        r.Status = ReservationStatus.Cancelled;
        r.CancelledAt = now;
        r.CancellationReason = reason.Trim();
        r.HoldExpiresAt = null;

        audit.Log("RESERVATION_CANCELLED", nameof(Reservation), r.Id, new
        {
            r.BookingRef, Reason = reason, preview.RefundPercent, Refunded = refunded, By = (object?)actor.Role ?? "SYSTEM",
        });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        notifications.ReservationCancelled(r, refunded);
        return ToDto(r);
    }

    /// <summary>Returns money to where it came from: the wallet, or the original card/QR Ph account via the gateway.</summary>
    public async Task RefundPaymentAsync(Payment p, decimal amount, string description, CancellationToken ct = default)
    {
        var alreadyRefunded = p.RefundAmount ?? 0;
        if (amount <= 0 || alreadyRefunded + amount > p.Amount)
            throw new AppException("The refund cannot be more than what was paid.");

        if (p.Method == PaymentMethod.Wallet)
            await wallets.ApplyAsync(p.UserId, amount, WalletTransactionType.Refund, description, p.Id, p.ReservationId, ct);
        else
            gateway.Refund(p, amount);

        p.Status = PaymentStatus.Refunded;
        p.RefundAmount = alreadyRefunded + amount;
        p.RefundedAt = DateTime.UtcNow;
        audit.Log("PAYMENT_REFUNDED", nameof(Payment), p.Id, new { p.GatewayRef, Amount = amount, description });
    }

    // ------------------------------------------------------------------ complete

    public async Task<ReservationDto> CompleteAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        if (actor.IsCustomer) throw new ForbiddenException("Only the operator or FLYNX can complete a flight.");
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var r = await LockAndLoadAsync(id, actor, ct);
        if (r.Status != ReservationStatus.Confirmed)
            throw new ConflictException("Only confirmed reservations can be marked completed.");
        if (DateTime.UtcNow < (r.ReturnAt ?? r.DepartAt))
            throw new AppException("A flight can be marked completed once its last leg has departed.",
                StatusCodes.Status409Conflict, "Too early");

        var points = await CompleteInternalAsync(r, ct);
        audit.Log("RESERVATION_COMPLETED", nameof(Reservation), r.Id, new { r.BookingRef, PointsAwarded = points });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        notifications.ReservationCompleted(r, points);
        return ToDto(r);
    }

    private async Task<int> CompleteInternalAsync(Reservation r, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        r.Status = ReservationStatus.Completed;
        r.CompletedAt = now;
        var tier = await membership.GetEffectiveTierAsync(r.User, ct);
        var points = await rewards.AwardForCompletionAsync(r, tier, ct);

        var finalAirport = r.TripType == TripType.RoundTrip ? r.OriginAirport : r.DestAirport;
        db.LiveFlightData.Add(new LiveFlightData
        {
            Id = Guid.NewGuid(),
            AircraftId = r.AircraftId,
            ReservationId = r.Id,
            Source = "SIMULATOR",
            Latitude = finalAirport.Latitude,
            Longitude = finalAirport.Longitude,
            AltitudeFt = 0,
            GroundSpeedKts = 0,
            FlightStatus = FlightStatus.Landed,
            UpdatedAt = now,
        });
        return points;
    }

    // ------------------------------------------------------------------ background jobs

    /// <summary>Cancels PENDING reservations whose payment hold has passed (BR-09). Returns how many.</summary>
    public async Task<int> ExpireHoldsAsync(Guid? aircraftId = null, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var query = db.Reservations.Where(r => r.Status == ReservationStatus.Pending &&
                                               r.HoldExpiresAt != null && r.HoldExpiresAt <= now);
        if (aircraftId is not null) query = query.Where(r => r.AircraftId == aircraftId);
        var ids = await query.OrderBy(r => r.HoldExpiresAt).Select(r => r.Id).Take(200).ToListAsync(ct);

        var count = 0;
        foreach (var id in ids)
        {
            var ownTransaction = db.Database.CurrentTransaction is null
                ? await db.Database.BeginTransactionAsync(ct)
                : null;
            try
            {
                // Conditional update: does nothing if a payment confirmed the booking a moment ago.
                var changed = await db.Reservations
                    .Where(r => r.Id == id && r.Status == ReservationStatus.Pending && r.HoldExpiresAt <= now)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(r => r.Status, ReservationStatus.Cancelled)
                        .SetProperty(r => r.CancelledAt, now)
                        .SetProperty(r => r.CancellationReason, "Payment was not completed within the hold period.")
                        .SetProperty(r => r.HoldExpiresAt, (DateTime?)null)
                        .SetProperty(r => r.UpdatedAt, now), ct);
                if (changed == 1)
                {
                    var info = await db.Reservations.AsNoTracking().Where(r => r.Id == id)
                        .Select(r => new { r.UserId, r.PointsRedeemed, r.BookingRef }).FirstAsync(ct);
                    if (info.PointsRedeemed > 0)
                    {
                        db.Rewards.Add(new Reward
                        {
                            Id = Guid.NewGuid(),
                            UserId = info.UserId,
                            ReservationId = id,
                            Points = info.PointsRedeemed,
                            Type = RewardType.Adjustment,
                            Description = $"Points returned after booking {info.BookingRef} expired unpaid",
                        });
                    }
                    await db.Payments.Where(p => p.ReservationId == id && p.Status == PaymentStatus.Pending)
                        .ExecuteUpdateAsync(s => s
                            .SetProperty(p => p.Status, PaymentStatus.Failed)
                            .SetProperty(p => p.FailureReason, "Payment hold expired"), ct);
                    audit.Log("RESERVATION_HOLD_EXPIRED", nameof(Reservation), id, new { info.BookingRef });
                    await db.SaveChangesAsync(ct);
                    count++;
                }
                if (ownTransaction is not null) await ownTransaction.CommitAsync(ct);
            }
            finally
            {
                if (ownTransaction is not null) await ownTransaction.DisposeAsync();
            }
        }
        return count;
    }

    /// <summary>Marks confirmed flights as completed a while after the aircraft is released.</summary>
    public async Task<int> AutoCompleteAsync(CancellationToken ct = default)
    {
        var cutoff = DateTime.UtcNow.AddHours(-_opt.AutoCompleteAfterHours);
        var ids = await db.Reservations
            .Where(r => r.Status == ReservationStatus.Confirmed && r.BlockEndAt <= cutoff)
            .OrderBy(r => r.BlockEndAt).Select(r => r.Id).Take(50).ToListAsync(ct);

        var count = 0;
        foreach (var id in ids)
        {
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var r = await LockAndLoadAsync(id, Actor.System, ct);
            if (r.Status != ReservationStatus.Confirmed) continue;
            var points = await CompleteInternalAsync(r, ct);
            audit.Log("RESERVATION_AUTO_COMPLETED", nameof(Reservation), r.Id, new { r.BookingRef, PointsAwarded = points });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            notifications.ReservationCompleted(r, points);
            count++;
        }
        return count;
    }

    // ------------------------------------------------------------------ delete / ticket / verify

    public async Task DeleteAsync(Guid id, CancellationToken ct = default)
    {
        var r = await db.Reservations.Include(x => x.Payments).FirstOrDefaultAsync(x => x.Id == id, ct)
                ?? throw new NotFoundException("Reservation not found.");
        if (r.Status is ReservationStatus.Pending or ReservationStatus.Confirmed)
            throw new ConflictException("Cancel the reservation before deleting it.");
        if (r.Payments.Count > 0)
            throw new ConflictException("This reservation has payment records, which must be kept for accounting. Leave it cancelled instead.");
        db.Reservations.Remove(r);
        audit.Log("RESERVATION_DELETED", nameof(Reservation), r.Id, new { r.BookingRef, Status = r.Status });
        await db.SaveChangesAsync(ct);
    }

    public async Task<TicketDto> GetTicketAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        var r = await GetAsync(id, actor, ct);
        if (r.Status is not (ReservationStatus.Confirmed or ReservationStatus.Completed))
            throw new ConflictException("The e-ticket is issued once the booking is paid and confirmed.");
        var crew = await db.CrewMembers.AsNoTracking()
            .Where(c => c.AircraftId == r.AircraftId && c.IsActive).ToListAsync(ct);
        return new TicketDto
        {
            Reservation = ToDto(r),
            Crew = crew.OrderBy(c => (int)c.Role).ThenBy(c => c.Name)
                .Select(c => new CrewPublicDto { Name = c.Name, Role = c.Role }).ToList(),
            OperatorName = Map.OperatorName(r.Aircraft.Owner),
            OperatorPhone = r.Aircraft.Owner.User?.PhoneNo,
            IssuedAt = r.ConfirmedAt ?? r.CreatedAt,
        };
    }

    public async Task<BookingVerificationDto> VerifyAsync(string bookingRef, CancellationToken ct = default)
    {
        var code = (bookingRef ?? "").Trim().ToUpperInvariant();
        var r = await db.Reservations.AsNoTracking()
                    .Include(x => x.OriginAirport).Include(x => x.DestAirport).Include(x => x.Aircraft)
                    .FirstOrDefaultAsync(x => x.BookingRef == code, ct)
                ?? throw new NotFoundException("No booking was found with that reference.");
        return new BookingVerificationDto
        {
            BookingRef = r.BookingRef,
            Status = r.Status,
            Valid = r.Status is ReservationStatus.Confirmed or ReservationStatus.Completed,
            TripType = r.TripType,
            OriginCode = r.OriginAirport.Code,
            OriginCity = r.OriginAirport.City,
            DestinationCode = r.DestAirport.Code,
            DestinationCity = r.DestAirport.City,
            DepartAt = r.DepartAt,
            ReturnAt = r.ReturnAt,
            AircraftModel = r.Aircraft.Model,
            RegistrationNo = r.Aircraft.RegistrationNo,
            PaxCount = r.PaxCount,
        };
    }

    // ------------------------------------------------------------------ helpers

    private async Task<Reservation> LockAndLoadAsync(Guid id, Actor actor, CancellationToken ct)
    {
        await db.LockRowAsync(LockableTable.Reservations, id, ct);
        return await VisibleTo(Query(), actor).FirstOrDefaultAsync(r => r.Id == id, ct)
               ?? throw new NotFoundException("Reservation not found.");
    }

    private async Task<string> NewBookingRefAsync(CancellationToken ct)
    {
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var candidate = BookingRef.New();
            if (!await db.Reservations.AnyAsync(r => r.BookingRef == candidate, ct)) return candidate;
        }
        throw new AppException("Could not generate a booking reference. Please try again.", StatusCodes.Status503ServiceUnavailable);
    }

    public static DateTime ToUtcMinute(DateTimeOffset value)
    {
        var utc = value.UtcDateTime;
        return new DateTime(utc.Year, utc.Month, utc.Day, utc.Hour, utc.Minute, 0, DateTimeKind.Utc);
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
