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

/// <summary>LIVE_FLIGHT_DATA module: flight tracking for customers, owners and admins (FR-11, FR-32, FR-33).</summary>
[Route("api/live-flights")]
[Authorize]
public class LiveFlightsController(
    AppDbContext db,
    LiveFlightService liveFlights,
    ReservationService reservations,
    AuditService audit) : ApiControllerBase
{
    /// <summary>Current position and status of a booked flight.</summary>
    [HttpGet("reservation/{reservationId:guid}")]
    public async Task<LiveStatusDto> ForReservation(Guid reservationId, CancellationToken ct)
    {
        var r = await reservations.GetAsync(reservationId, CurrentActor, ct);
        return await liveFlights.GetStatusAsync(r, ct);
    }

    /// <summary>Flights in the air now or departing in the next 12 hours (owners: their fleet only).</summary>
    [HttpGet("active")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public Task<List<LiveStatusDto>> Active(CancellationToken ct) =>
        liveFlights.GetActiveAsync(IsAdmin ? null : RequireOwnerId(), ct);

    [HttpGet]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<PagedResult<LiveFlightDataDto>>> List(
        [FromQuery] Guid? aircraftId, [FromQuery] Guid? reservationId, [FromQuery] string? source,
        [FromQuery] FlightStatus? flightStatus, [FromQuery] int page = 1, [FromQuery] int pageSize = 30, CancellationToken ct = default)
    {
        var query = Scope(db.LiveFlightData.AsNoTracking()).Include(l => l.Aircraft).Include(l => l.Reservation).AsQueryable();
        if (aircraftId is not null) query = query.Where(l => l.AircraftId == aircraftId);
        if (reservationId is not null) query = query.Where(l => l.ReservationId == reservationId);
        if (!string.IsNullOrWhiteSpace(source)) query = query.Where(l => l.Source == source.Trim().ToUpper());
        if (flightStatus is not null) query = query.Where(l => l.FlightStatus == flightStatus);
        return (await query.OrderByDescending(l => l.UpdatedAt).ToPagedAsync(page, pageSize, ct)).Map(LiveFlightService.ToDto);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<LiveFlightDataDto>> Get(Guid id, CancellationToken ct)
    {
        var row = await Scope(db.LiveFlightData.AsNoTracking()).Include(l => l.Aircraft).Include(l => l.Reservation)
                      .FirstOrDefaultAsync(l => l.Id == id, ct)
                  ?? throw new NotFoundException("Live flight record not found.");
        return LiveFlightService.ToDto(row);
    }

    /// <summary>Manual update by the operator or FLYNX, e.g. report a delay. Overrides the simulator for a while.</summary>
    [HttpPost]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<LiveFlightDataDto>> Create(LiveFlightUpsertRequest req, CancellationToken ct)
    {
        await ValidateAsync(req, ct);
        var row = new LiveFlightData { Id = Guid.NewGuid() };
        Apply(row, req);
        db.LiveFlightData.Add(row);
        audit.Log("LIVE_DATA_CREATED", nameof(LiveFlightData), row.Id, new { row.AircraftId, Status = row.FlightStatus, row.Source });
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = row.Id }, (await Get(row.Id, ct)).Value);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<LiveFlightDataDto>> Update(Guid id, LiveFlightUpsertRequest req, CancellationToken ct)
    {
        var row = await Scope(db.LiveFlightData).FirstOrDefaultAsync(l => l.Id == id, ct)
                  ?? throw new NotFoundException("Live flight record not found.");
        await ValidateAsync(req, ct);
        Apply(row, req);
        audit.Log("LIVE_DATA_UPDATED", nameof(LiveFlightData), row.Id, new { Status = row.FlightStatus });
        await db.SaveChangesAsync(ct);
        return (await Get(id, ct)).Value!;
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var row = await Scope(db.LiveFlightData).FirstOrDefaultAsync(l => l.Id == id, ct)
                  ?? throw new NotFoundException("Live flight record not found.");
        db.LiveFlightData.Remove(row);
        audit.Log("LIVE_DATA_DELETED", nameof(LiveFlightData), row.Id);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>Puts a confirmed demo flight in the air right now, so live tracking can be shown in a presentation.</summary>
    [HttpPost("demo-flight")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<object> DemoFlight([FromServices] DbSeeder seeder, CancellationToken ct)
    {
        var id = await seeder.EnsureLiveDemoFlightAsync(force: true, ct)
                 ?? throw new ConflictException("No aircraft is free for a demo flight right now.");
        audit.Log("DEMO_FLIGHT_REQUESTED", nameof(Reservation), id);
        await db.SaveChangesAsync(ct);
        return new { ReservationId = id };
    }

    /// <summary>Runs one simulator tick immediately (handy during a demo).</summary>
    [HttpPost("simulate-tick")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<object> SimulateTick(CancellationToken ct) => new { Written = await liveFlights.TickAsync(ct) };

    // ------------------------------------------------------------------ helpers

    private IQueryable<LiveFlightData> Scope(IQueryable<LiveFlightData> query)
    {
        if (IsAdmin) return query;
        var ownerId = RequireOwnerId();
        return query.Where(l => l.Aircraft.OwnerId == ownerId);
    }

    private async Task ValidateAsync(LiveFlightUpsertRequest req, CancellationToken ct)
    {
        var ownerId = IsAdmin ? (Guid?)null : RequireOwnerId();
        if (!await db.Aircraft.AnyAsync(a => a.Id == req.AircraftId && (ownerId == null || a.OwnerId == ownerId), ct))
            throw new FieldValidationException("aircraftId", "Choose one of your aircraft.");
        if (req.ReservationId is { } rid &&
            !await db.Reservations.AnyAsync(r => r.Id == rid && r.AircraftId == req.AircraftId, ct))
            throw new FieldValidationException("reservationId", "This booking is not on the selected aircraft.");
        if ((req.Latitude is null) != (req.Longitude is null))
            throw new FieldValidationException("longitude", "Enter both latitude and longitude, or neither.");
    }

    private static void Apply(LiveFlightData row, LiveFlightUpsertRequest req)
    {
        row.AircraftId = req.AircraftId!.Value;
        row.ReservationId = req.ReservationId;
        row.Source = (req.Source ?? "MANUAL").Trim().ToUpperInvariant();
        row.Latitude = req.Latitude is { } lat ? Math.Round(lat, 6) : null;
        row.Longitude = req.Longitude is { } lng ? Math.Round(lng, 6) : null;
        row.AltitudeFt = req.AltitudeFt;
        row.GroundSpeedKts = req.GroundSpeedKts;
        row.HeadingDeg = req.HeadingDeg;
        row.FlightStatus = req.FlightStatus!.Value;
        row.UpdatedAt = DateTime.UtcNow;
    }
}
