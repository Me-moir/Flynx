using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Controllers;

/// <summary>RESERVATIONS module: quote, book, view, change, cancel and complete charter flights (FR-07..FR-10, FR-14, FR-16).</summary>
[Route("api/reservations")]
[Authorize]
public class ReservationsController(ReservationService reservations) : ApiControllerBase
{
    /// <summary>Price and availability check. Works signed out; signed-in customers get their member discount.</summary>
    [HttpPost("quote")]
    [AllowAnonymous]
    public Task<FareQuoteDto> Quote(QuoteRequest req, CancellationToken ct) =>
        reservations.QuoteAsync(req, IsCustomer ? CurrentUserId : null, ct);

    /// <summary>FR-07: book. The aircraft is held for 30 minutes until payment (BR-09).</summary>
    [HttpPost]
    [Authorize(Roles = Roles.Customer + "," + Roles.Admin)]
    public async Task<ActionResult<ReservationDto>> Create(CreateReservationRequest req, CancellationToken ct)
    {
        var dto = await reservations.CreateAsync(req, CurrentActor, ct);
        return CreatedAtAction(nameof(Get), new { id = dto.Id }, dto);
    }

    /// <summary>The signed-in customer's trips. scope = upcoming | past | cancelled | all.</summary>
    [HttpGet("mine")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<PagedResult<ReservationDto>>> Mine(
        [FromQuery] string? scope, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        var now = DateTime.UtcNow;
        var query = reservations.Query().Where(r => r.UserId == userId);
        query = scope switch
        {
            "upcoming" => query.Where(r => (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed) &&
                                           r.BlockEndAt >= now).OrderBy(r => r.DepartAt),
            "past" => query.Where(r => r.Status == ReservationStatus.Completed ||
                                       (r.Status == ReservationStatus.Confirmed && r.BlockEndAt < now)).OrderByDescending(r => r.DepartAt),
            "cancelled" => query.Where(r => r.Status == ReservationStatus.Cancelled).OrderByDescending(r => r.CancelledAt),
            _ => query.OrderByDescending(r => r.DepartAt),
        };
        return (await query.ToPagedAsync(page, pageSize, ct)).Map(reservations.ToDto);
    }

    /// <summary>Owners see bookings of their aircraft; admins see all bookings.</summary>
    [HttpGet]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<PagedResult<ReservationDto>>> List(
        [FromQuery] ReservationStatus? status, [FromQuery] Guid? aircraftId, [FromQuery] Guid? customerId,
        [FromQuery] string? search, [FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        [FromQuery] string? sort, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var query = ReservationService.VisibleTo(reservations.Query(), CurrentActor);
        if (status is not null) query = query.Where(r => r.Status == status);
        if (aircraftId is not null) query = query.Where(r => r.AircraftId == aircraftId);
        if (customerId is not null) query = query.Where(r => r.UserId == customerId);
        var (fromUtc, toUtc) = OpenRange(from, to);
        if (fromUtc is not null) query = query.Where(r => r.DepartAt >= fromUtc);
        if (toUtc is not null) query = query.Where(r => r.DepartAt < toUtc);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(r => EF.Functions.ILike(r.BookingRef, term) ||
                                     EF.Functions.ILike(r.User.FirstName + " " + r.User.LastName, term) ||
                                     EF.Functions.ILike(r.User.Email, term) ||
                                     EF.Functions.ILike(r.Aircraft.RegistrationNo, term) ||
                                     EF.Functions.ILike(r.OriginAirport.Code, term) ||
                                     EF.Functions.ILike(r.DestAirport.Code, term));
        }
        query = sort switch
        {
            "depart_asc" => query.OrderBy(r => r.DepartAt),
            "created_desc" => query.OrderByDescending(r => r.CreatedAt),
            "amount_desc" => query.OrderByDescending(r => r.TotalAmount),
            _ => query.OrderByDescending(r => r.DepartAt),
        };
        return (await query.ToPagedAsync(page, pageSize, ct)).Map(reservations.ToDto);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ReservationDto>> Get(Guid id, CancellationToken ct) =>
        reservations.ToDto(await reservations.GetAsync(id, CurrentActor, ct));

    /// <summary>Customer edit: passenger details and special requests (before departure).</summary>
    [HttpPut("{id:guid}/details")]
    [Authorize(Roles = Roles.Customer + "," + Roles.Admin)]
    public Task<ReservationDto> UpdateDetails(Guid id, UpdateReservationDetailsRequest req, CancellationToken ct) =>
        reservations.UpdateDetailsAsync(id, req, CurrentActor, ct);

    /// <summary>Operator/admin reschedule (same fare; the new time must be free).</summary>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public Task<ReservationDto> Reschedule(Guid id, AdminUpdateReservationRequest req, CancellationToken ct) =>
        reservations.RescheduleAsync(id, req, CurrentActor, ct);

    /// <summary>FR-23 / BR-14: how much would be refunded if this booking were cancelled now.</summary>
    [HttpGet("{id:guid}/cancellation-preview")]
    public Task<CancellationPreviewDto> CancellationPreview(Guid id, CancellationToken ct) =>
        reservations.PreviewCancellationAsync(id, CurrentActor, ct);

    [HttpPost("{id:guid}/cancel")]
    public Task<ReservationDto> Cancel(Guid id, CancelReservationRequest req, CancellationToken ct) =>
        reservations.CancelAsync(id, req.Reason!, CurrentActor, ct);

    [HttpPost("{id:guid}/complete")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public Task<ReservationDto> Complete(Guid id, CancellationToken ct) =>
        reservations.CompleteAsync(id, CurrentActor, ct);

    /// <summary>FR-38: e-ticket (boarding pass) for a confirmed booking.</summary>
    [HttpGet("{id:guid}/ticket")]
    public Task<TicketDto> Ticket(Guid id, CancellationToken ct) => reservations.GetTicketAsync(id, CurrentActor, ct);

    /// <summary>Scanning the e-ticket QR code opens this public check (no personal data).</summary>
    [HttpGet("verify/{bookingRef}")]
    [AllowAnonymous]
    public Task<BookingVerificationDto> Verify(string bookingRef, CancellationToken ct) =>
        reservations.VerifyAsync(bookingRef, ct);

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await reservations.DeleteAsync(id, ct);
        return NoContent();
    }
}
