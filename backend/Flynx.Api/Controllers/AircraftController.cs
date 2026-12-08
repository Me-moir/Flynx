using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Flynx.Api.Validation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Controllers;

/// <summary>AIRCRAFT module: public catalogue and search (FR-06) and owner/admin fleet management (FR-12).</summary>
[Route("api/aircraft")]
public class AircraftController(
    AppDbContext db,
    PricingService pricing,
    MembershipService membership,
    RewardService rewards,
    AuditService audit,
    IOptions<BookingOptions> bookingOptions) : ApiControllerBase
{
    private readonly BookingOptions _opt = bookingOptions.Value;

    // ------------------------------------------------------------------ public

    /// <summary>Bookable aircraft (public catalogue).</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<PagedResult<AircraftDto>>> Catalogue(
        [FromQuery] AircraftCategory? category, [FromQuery] int? minSeats, [FromQuery] string? search,
        [FromQuery] string? sort, [FromQuery] int page = 1, [FromQuery] int pageSize = 12, CancellationToken ct = default)
    {
        var query = db.Aircraft.AsNoTracking().WithDetails().Bookable(Clock.TodayPh);
        if (category is not null) query = query.Where(a => a.Category == category);
        if (minSeats is > 0) query = query.Where(a => a.SeatCapacity >= minSeats);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(a => EF.Functions.ILike(a.Model, term) || EF.Functions.ILike(a.RegistrationNo, term) ||
                                     EF.Functions.ILike(a.HomeAirport.City, term) ||
                                     (a.Owner.CompanyName != null && EF.Functions.ILike(a.Owner.CompanyName, term)));
        }
        query = sort switch
        {
            "price_desc" => query.OrderByDescending(a => a.HourlyRate),
            "seats" => query.OrderByDescending(a => a.SeatCapacity).ThenBy(a => a.HourlyRate),
            "speed" => query.OrderByDescending(a => a.CruiseSpeedKts),
            _ => query.OrderBy(a => a.HourlyRate),
        };
        var paged = await query.AsSplitQuery().ToPagedAsync(page, pageSize, ct);
        return paged.Map(a => AircraftRules.ToDto(a));
    }

    /// <summary>A few aircraft for the home page, mixing categories.</summary>
    [HttpGet("featured")]
    [AllowAnonymous]
    public async Task<ActionResult<List<AircraftDto>>> Featured(CancellationToken ct)
    {
        var all = await db.Aircraft.AsNoTracking().WithDetails().Bookable(Clock.TodayPh).AsSplitQuery().ToListAsync(ct);
        return all.GroupBy(a => a.Category)
            .SelectMany(g => g.OrderByDescending(a => a.HourlyRate).Take(2))
            .OrderBy(a => a.Category).ThenByDescending(a => a.HourlyRate)
            .Take(6).Select(a => AircraftRules.ToDto(a)).ToList();
    }

    /// <summary>FR-06: aircraft free to fly this route at this time, each with a price quote.</summary>
    [HttpGet("search")]
    [AllowAnonymous]
    public async Task<ActionResult<AircraftSearchResponse>> Search([FromQuery] AircraftSearchRequest req, CancellationToken ct)
    {
        var origin = await db.Airports.AsNoTracking().FirstOrDefaultAsync(a => a.Id == req.OriginAirportId && a.IsActive, ct)
                     ?? throw new FieldValidationException("originAirportId", "Choose an active departure airport.");
        var dest = await db.Airports.AsNoTracking().FirstOrDefaultAsync(a => a.Id == req.DestAirportId && a.IsActive, ct)
                   ?? throw new FieldValidationException("destAirportId", "Choose an active destination.");

        var now = DateTime.UtcNow;
        var depart = ReservationService.ToUtcMinute(req.DepartAt!.Value);
        if (depart < now.AddHours(_opt.MinLeadHours))
            throw new FieldValidationException("departAt", $"Departure must be at least {_opt.MinLeadHours} hours from now.");
        if (depart > now.AddDays(_opt.MaxAdvanceDays))
            throw new FieldValidationException("departAt", $"Bookings open up to {_opt.MaxAdvanceDays} days ahead.");
        var tripType = req.TripType ?? TripType.OneWay;
        DateTime? returnUtc = tripType == TripType.RoundTrip && req.ReturnAt is { } r ? ReservationService.ToUtcMinute(r) : null;

        // Pricing depends on the customer's membership tier.
        User? customer = null;
        if (IsCustomer)
            customer = await db.Users.Include(u => u.SubscriptionTier).FirstOrDefaultAsync(u => u.Id == CurrentUserId, ct);
        var tier = customer is null ? await membership.GetFreeTierAsync(ct) : await membership.GetEffectiveTierAsync(customer, ct);
        var rule = await rewards.GetActiveRuleAsync(ct);
        var balance = customer is null ? 0 : await rewards.GetBalanceAsync(customer.Id, ct);

        var response = new AircraftSearchResponse
        {
            RouteDistanceKm = Math.Round(Geo.DistanceKm((double)origin.Latitude, (double)origin.Longitude,
                (double)dest.Latitude, (double)dest.Longitude), 1),
        };

        var candidates = await db.Aircraft.AsNoTracking().WithDetails().Bookable(Clock.TodayPh)
            .Where(a => a.SeatCapacity >= req.PaxCount).AsSplitQuery().ToListAsync(ct);
        if (req.Category is not null) candidates = candidates.Where(a => a.Category == req.Category).ToList();
        if (origin.Type == AirportType.Heliport || dest.Type == AirportType.Heliport)
        {
            candidates = candidates.Where(a => a.Category == AircraftCategory.Helicopter).ToList();
            response.Notes.Add("A heliport is part of this trip, so only helicopters are shown.");
        }

        var windowStart = depart.AddDays(-1);
        var windowEnd = (returnUtc ?? depart).AddDays(2);
        var busy = await db.Reservations.AsNoTracking()
            .Where(x => (x.Status == ReservationStatus.Confirmed ||
                         (x.Status == ReservationStatus.Pending && x.HoldExpiresAt > now)) &&
                        x.BlockStartAt < windowEnd && x.BlockEndAt > windowStart)
            .Select(x => new { x.AircraftId, x.BlockStartAt, x.BlockEndAt })
            .ToListAsync(ct);

        var outOfRange = 0;
        foreach (var aircraft in candidates)
        {
            var route = pricing.EstimateRoute(origin, dest, aircraft);
            if (!route.WithinRange) { outOfRange++; continue; }
            if (returnUtc is not null && returnUtc < depart.AddMinutes(route.FlightMinutes + _opt.TurnaroundMinutes))
            {
                response.UnavailableCount++;
                continue;
            }
            var block = pricing.BlockWindow(depart, returnUtc, route.FlightMinutes);
            if (busy.Any(b => b.AircraftId == aircraft.Id && b.BlockStartAt < block.End && b.BlockEndAt > block.Start))
            {
                response.UnavailableCount++;
                continue;
            }

            var quote = pricing.Quote(aircraft, origin, dest, tripType, req.PaxCount, req.Insured, tier, 0, balance, rule);
            quote.DepartAt = depart;
            quote.ArrivalAt = depart.AddMinutes(route.FlightMinutes);
            quote.ReturnAt = returnUtc;
            quote.ReturnArrivalAt = returnUtc?.AddMinutes(route.FlightMinutes);
            response.Results.Add(new AircraftSearchResultDto
            {
                Aircraft = AircraftRules.ToDto(aircraft),
                Quote = quote,
                BaseDistanceKm = Math.Round(Geo.DistanceKm((double)aircraft.HomeAirport.Latitude, (double)aircraft.HomeAirport.Longitude,
                    (double)origin.Latitude, (double)origin.Longitude), 1),
            });
        }

        response.Results = response.Results.OrderBy(x => x.Quote!.Total).ToList();
        if (outOfRange > 0)
            response.Notes.Add($"{outOfRange} aircraft cannot fly {response.RouteDistanceKm:N0} km without refuelling and are not shown.");
        if (response.UnavailableCount > 0)
            response.Notes.Add($"{response.UnavailableCount} aircraft {(response.UnavailableCount == 1 ? "is" : "are")} already booked at that time.");
        if (response.Results.Count == 0)
            response.Notes.Add("No aircraft are free for this trip. Try a different time or fewer passengers.");
        return response;
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<AircraftDetailDto>> Get(Guid id, CancellationToken ct)
    {
        var aircraft = await db.Aircraft.AsNoTracking().WithDetails().AsSplitQuery().FirstOrDefaultAsync(a => a.Id == id, ct)
                       ?? throw new NotFoundException("Aircraft not found.");
        var canSeePrivate = IsAdmin || (IsOwner && CurrentOwnerId == aircraft.OwnerId);
        var dto = AircraftRules.Fill(new AircraftDetailDto(), aircraft, canSeePrivate);

        var now = DateTime.UtcNow;
        dto.Crew = aircraft.CrewMembers.Where(c => c.IsActive).OrderBy(c => (int)c.Role).ThenBy(c => c.Name)
            .Select(c => new CrewPublicDto { Name = c.Name, Role = c.Role }).ToList();
        dto.BlockedWindows = await db.Reservations.AsNoTracking()
            .Where(r => r.AircraftId == id && r.BlockEndAt > now && r.BlockStartAt < now.AddDays(90) &&
                        (r.Status == ReservationStatus.Confirmed ||
                         (r.Status == ReservationStatus.Pending && r.HoldExpiresAt > now)))
            .OrderBy(r => r.BlockStartAt)
            .Select(r => new BlockedWindowDto { From = r.BlockStartAt, To = r.BlockEndAt })
            .ToListAsync(ct);
        dto.CompletedFlights = await db.Reservations.CountAsync(r => r.AircraftId == id && r.Status == ReservationStatus.Completed, ct);
        return dto;
    }

    // ------------------------------------------------------------------ owner / admin

    /// <summary>Fleet list for owners (their own aircraft) and admins (all aircraft).</summary>
    [HttpGet("manage")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<PagedResult<AircraftDto>>> Manage(
        [FromQuery] AircraftStatus? status, [FromQuery] AircraftCategory? category, [FromQuery] string? search,
        [FromQuery] Guid? ownerId, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var query = db.Aircraft.AsNoTracking().WithDetails();
        if (!IsAdmin)
        {
            var myOwnerId = RequireOwnerId();
            query = query.Where(a => a.OwnerId == myOwnerId);
        }
        else if (ownerId is not null) query = query.Where(a => a.OwnerId == ownerId);
        if (status is not null) query = query.Where(a => a.Status == status);
        if (category is not null) query = query.Where(a => a.Category == category);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(a => EF.Functions.ILike(a.Model, term) || EF.Functions.ILike(a.RegistrationNo, term) ||
                                     (a.Owner.CompanyName != null && EF.Functions.ILike(a.Owner.CompanyName, term)));
        }
        var paged = await query.OrderBy(a => a.Model).ThenBy(a => a.RegistrationNo).AsSplitQuery().ToPagedAsync(page, pageSize, ct);
        return paged.Map(a => AircraftRules.ToDto(a, includePrivate: true));
    }

    [HttpPost]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<AircraftDto>> Create(AircraftUpsertRequest req, CancellationToken ct)
    {
        var ownerId = await ResolveOwnerAsync(req, ct);
        var registration = NormalizeRegistration(req.RegistrationNo!);
        await ValidateAsync(req, registration, null, ct);

        var aircraft = new Aircraft { Id = Guid.NewGuid(), OwnerId = ownerId };
        Apply(aircraft, req, registration);
        db.Aircraft.Add(aircraft);
        audit.Log("AIRCRAFT_CREATED", nameof(Aircraft), aircraft.Id, new { aircraft.RegistrationNo, aircraft.Model });
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = aircraft.Id }, await LoadAsync(aircraft.Id, ct));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<AircraftDto>> Update(Guid id, AircraftUpsertRequest req, CancellationToken ct)
    {
        var aircraft = await FindManageableAsync(id, ct);
        var registration = NormalizeRegistration(req.RegistrationNo!);
        await ValidateAsync(req, registration, aircraft, ct);
        if (IsAdmin && req.OwnerId is { } newOwner && newOwner != aircraft.OwnerId)
        {
            if (!await db.Owners.AnyAsync(o => o.Id == newOwner, ct))
                throw new FieldValidationException("ownerId", "Choose a valid owner.");
            aircraft.OwnerId = newOwner;
        }
        Apply(aircraft, req, registration);
        audit.Log("AIRCRAFT_UPDATED", nameof(Aircraft), aircraft.Id, new { aircraft.RegistrationNo, Status = aircraft.Status });
        await db.SaveChangesAsync(ct);
        return await LoadAsync(id, ct);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var aircraft = await FindManageableAsync(id, ct);
        if (await db.Reservations.AnyAsync(r => r.AircraftId == id, ct))
            throw new ConflictException("This aircraft has booking history, which must be kept. Set its status to Inactive instead.");
        db.Aircraft.Remove(aircraft); // its crew assignments and live data go with it
        audit.Log("AIRCRAFT_DELETED", nameof(Aircraft), aircraft.Id, new { aircraft.RegistrationNo });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ------------------------------------------------------------------ helpers

    private async Task<Aircraft> FindManageableAsync(Guid id, CancellationToken ct)
    {
        var aircraft = await db.Aircraft.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (aircraft is null || (!IsAdmin && aircraft.OwnerId != CurrentOwnerId))
            throw new NotFoundException("Aircraft not found.");
        return aircraft;
    }

    private async Task<Guid> ResolveOwnerAsync(AircraftUpsertRequest req, CancellationToken ct)
    {
        if (!IsAdmin) return RequireOwnerId();
        if (req.OwnerId is null) throw new FieldValidationException("ownerId", "Choose the aircraft owner.");
        if (!await db.Owners.AnyAsync(o => o.Id == req.OwnerId, ct))
            throw new FieldValidationException("ownerId", "Choose a valid owner.");
        return req.OwnerId.Value;
    }

    private async Task ValidateAsync(AircraftUpsertRequest req, string registration, Aircraft? existing, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        if (await db.Aircraft.AnyAsync(a => a.RegistrationNo == registration && (existing == null || a.Id != existing.Id), ct))
            errors["registrationNo"] = [$"{registration} is already registered on FLYNX."];

        var home = await db.Airports.AsNoTracking().FirstOrDefaultAsync(a => a.Id == req.HomeAirportId, ct);
        if (home is null || !home.IsActive)
            errors["homeAirportId"] = ["Choose an active home airport."];
        else if (home.Type == AirportType.Heliport && req.Category != AircraftCategory.Helicopter)
            errors["homeAirportId"] = ["Only helicopters can be based at a heliport."];

        if (req.YearBuilt is { } year && year > Clock.TodayPh.Year + 1)
            errors["yearBuilt"] = ["Year built cannot be in the future."];

        if (existing is not null)
        {
            var now = DateTime.UtcNow;
            var upcoming = db.Reservations.Where(r => r.AircraftId == existing.Id && r.DepartAt > now &&
                (r.Status == ReservationStatus.Confirmed || r.Status == ReservationStatus.Pending));
            var maxPax = await upcoming.Select(r => (int?)r.PaxCount).MaxAsync(ct) ?? 0;
            if (req.SeatCapacity < maxPax)
                errors["seatCapacity"] = [$"An upcoming booking has {maxPax} passengers. Seat capacity cannot be lower."];
            if (req.Status != AircraftStatus.Active && existing.Status == AircraftStatus.Active)
            {
                var count = await upcoming.CountAsync(ct);
                if (count > 0)
                    errors["status"] = [$"{count} upcoming {(count == 1 ? "booking uses" : "bookings use")} this aircraft. Reschedule or cancel {(count == 1 ? "it" : "them")} first."];
            }
        }
        if (errors.Count > 0) throw new FieldValidationException(errors);
    }

    private static void Apply(Aircraft a, AircraftUpsertRequest req, string registration)
    {
        a.HomeAirportId = req.HomeAirportId!.Value;
        a.RegistrationNo = registration;
        a.Model = req.Model!.Trim();
        a.Category = req.Category!.Value;
        a.SeatCapacity = req.SeatCapacity!.Value;
        a.CruiseSpeedKts = req.CruiseSpeedKts!.Value;
        a.RangeNm = req.RangeNm!.Value;
        a.HourlyRate = Math.Round(req.HourlyRate!.Value, 2);
        a.InsurancePolicy = req.InsurancePolicy!.Trim();
        a.YearBuilt = req.YearBuilt;
        a.ImageUrl = string.IsNullOrWhiteSpace(req.ImageUrl) ? null : req.ImageUrl.Trim();
        a.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        a.Status = req.Status!.Value;
    }

    private static string NormalizeRegistration(string value)
    {
        var upper = value.Trim().ToUpperInvariant();
        // Philippine civil registrations are written RP-Cxxxx.
        return upper.StartsWith("RP") && !upper.StartsWith("RP-") ? "RP-" + upper[2..] : upper;
    }

    private async Task<AircraftDto> LoadAsync(Guid id, CancellationToken ct)
    {
        var aircraft = await db.Aircraft.AsNoTracking().WithDetails().AsSplitQuery().FirstAsync(a => a.Id == id, ct);
        return AircraftRules.ToDto(aircraft, includePrivate: true);
    }
}
