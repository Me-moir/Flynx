using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Controllers;

/// <summary>PAYMENTS module: checkout through the sandbox gateway or wallet, history, and admin resolution/refunds.</summary>
[Route("api/payments")]
[Authorize]
public class PaymentsController(AppDbContext db, PaymentService payments, IPaymentGateway gateway) : ApiControllerBase
{
    /// <summary>Test cards and rules of the sandbox gateway, shown on the checkout page.</summary>
    [HttpGet("sandbox-info")]
    [AllowAnonymous]
    public object SandboxInfo() => new
    {
        Cards = gateway.TestCards,
        Rules = new[]
        {
            "Use any future expiry date and any 3-digit CVC.",
            "E-wallet mobile numbers ending in 0000 are declined.",
            "Bank transfers and crypto payments are confirmed instantly in the sandbox.",
            "Card numbers and CVCs are never stored. Only the brand and last 4 digits are kept.",
        },
    };

    /// <summary>Pay for a reservation, top up the wallet, or buy a membership.</summary>
    [HttpPost("checkout")]
    [Authorize(Roles = Roles.Customer)]
    public Task<CheckoutResultDto> Checkout(CheckoutRequest req, CancellationToken ct) =>
        payments.CheckoutAsync(req, CurrentUserId, ct);

    [HttpGet("mine")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<PagedResult<PaymentDto>>> Mine(
        [FromQuery] PaymentPurpose? purpose, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        var query = db.Payments.AsNoTracking().Include(p => p.User).Include(p => p.Reservation).Where(p => p.UserId == userId);
        if (purpose is not null) query = query.Where(p => p.Purpose == purpose);
        return (await query.OrderByDescending(p => p.CreatedAt).ToPagedAsync(page, pageSize, ct)).Map(p => PaymentMapper.ToDto(p));
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PagedResult<PaymentDto>>> List(
        [FromQuery] PaymentStatus? status, [FromQuery] PaymentPurpose? purpose, [FromQuery] PaymentMethod? method,
        [FromQuery] string? search, [FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var query = db.Payments.AsNoTracking().Include(p => p.User).Include(p => p.Reservation).AsQueryable();
        if (status is not null) query = query.Where(p => p.Status == status);
        if (purpose is not null) query = query.Where(p => p.Purpose == purpose);
        if (method is not null) query = query.Where(p => p.Method == method);
        var (fromUtc, toUtc) = OpenRange(from, to);
        if (fromUtc is not null) query = query.Where(p => p.CreatedAt >= fromUtc);
        if (toUtc is not null) query = query.Where(p => p.CreatedAt < toUtc);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(p => (p.GatewayRef != null && EF.Functions.ILike(p.GatewayRef, term)) ||
                                     EF.Functions.ILike(p.User.FirstName + " " + p.User.LastName, term) ||
                                     EF.Functions.ILike(p.User.Email, term) ||
                                     (p.Reservation != null && EF.Functions.ILike(p.Reservation.BookingRef, term)));
        }
        return (await query.OrderByDescending(p => p.CreatedAt).ToPagedAsync(page, pageSize, ct)).Map(p => PaymentMapper.ToDto(p));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<PaymentDto>> Get(Guid id, CancellationToken ct)
    {
        var payment = await db.Payments.AsNoTracking().Include(p => p.User).Include(p => p.Reservation)
                          .FirstOrDefaultAsync(p => p.Id == id, ct);
        if (payment is null || (!IsAdmin && payment.UserId != User.AppUserId()))
            throw new NotFoundException("Payment not found.");
        return PaymentMapper.ToDto(payment);
    }

    [HttpPut("{id:guid}/status")]
    [Authorize(Roles = Roles.Admin)]
    public Task<PaymentDto> UpdateStatus(Guid id, UpdatePaymentStatusRequest req, CancellationToken ct) =>
        payments.UpdateStatusAsync(id, req.Status!.Value, req.Note, ct);

    [HttpPost("{id:guid}/refund")]
    [Authorize(Roles = Roles.Admin)]
    public Task<PaymentDto> Refund(Guid id, RefundPaymentRequest req, CancellationToken ct) =>
        payments.RefundAsync(id, req.Reason!, CurrentActor, ct);

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await payments.DeleteAsync(id, ct);
        return NoContent();
    }
}
