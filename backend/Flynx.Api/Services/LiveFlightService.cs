using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Services;

public record FlightLeg(int Number, Airport From, Airport To, DateTime DepartAt, DateTime ArriveAt);

public record SimulatedState(
    FlightStatus Status, FlightLeg Leg, double Progress, double Lat, double Lng,
    int AltitudeFt, int GroundSpeedKts, int HeadingDeg, string Message);

/// <summary>
/// Live flight tracking (FR-11, FR-32, FR-33). Real flight-tracking feeds (OpenSky, etc.) need the aircraft's
/// transponder code and a paid licence, so FLYNX simulates each confirmed flight along the great-circle
/// route from its schedule and stores snapshots in LIVE_FLIGHT_DATA. Operators and admins can post
/// MANUAL updates (e.g. a delay) which override the simulator for a while.
/// </summary>
public class LiveFlightService(AppDbContext db, IOptions<LiveFlightOptions> options, IOptions<BookingOptions> booking)
{
    private readonly LiveFlightOptions _opt = options.Value;
    private readonly int _taxiMinutes = booking.Value.TaxiAllowanceMinutes;

    public static List<FlightLeg> Legs(Reservation r)
    {
        var legs = new List<FlightLeg> { new(1, r.OriginAirport, r.DestAirport, r.DepartAt, r.ArrivalAt) };
        if (r.TripType == TripType.RoundTrip && r.ReturnAt is { } ret)
            legs.Add(new FlightLeg(2, r.DestAirport, r.OriginAirport, ret, ret.AddMinutes(r.EstFlightMinutes)));
        return legs;
    }

    private static int CruiseAltitude(AircraftCategory category, double distanceKm) => category switch
    {
        AircraftCategory.Jet => distanceKm < 250 ? 23000 : distanceKm < 700 ? 35000 : 41000,
        AircraftCategory.Turboprop => distanceKm < 200 ? 14000 : 25000,
        AircraftCategory.Piston => 8500,
        _ => 2500, // helicopters fly low
    };

    /// <summary>Where the aircraft should be right now according to the schedule.</summary>
    public SimulatedState Simulate(Reservation r, DateTime now)
    {
        var legs = Legs(r);
        var aircraft = r.Aircraft;

        if (r.Status == ReservationStatus.Cancelled)
        {
            var first = legs[0];
            return new(FlightStatus.Cancelled, first, 0, (double)first.From.Latitude, (double)first.From.Longitude,
                0, 0, 0, "This flight was cancelled.");
        }

        foreach (var leg in legs)
        {
            double fromLat = (double)leg.From.Latitude, fromLng = (double)leg.From.Longitude;
            double toLat = (double)leg.To.Latitude, toLng = (double)leg.To.Longitude;
            var heading = Geo.Bearing(fromLat, fromLng, toLat, toLng);

            if (now < leg.DepartAt)
            {
                var minutes = (leg.DepartAt - now).TotalMinutes;
                var message = minutes <= 90
                    ? $"Boarding soon. Departs from {leg.From.Code} in {Math.Ceiling(minutes)} min."
                    : leg.Number == 1 ? $"Scheduled to depart from {leg.From.Code}." : $"On the ground at {leg.From.Code}, waiting for the return flight.";
                return new(leg.Number == 1 ? FlightStatus.Scheduled : FlightStatus.Landed, leg, 0, fromLat, fromLng, 0, 0, heading, message);
            }

            if (now < leg.ArriveAt)
            {
                var total = (leg.ArriveAt - leg.DepartAt).TotalMinutes;
                var elapsed = (now - leg.DepartAt).TotalMinutes;
                var taxiOut = Math.Min(_taxiMinutes / 2.0, total * 0.2);
                var taxiIn = Math.Min(_taxiMinutes / 2.0, total * 0.2);
                var airborne = Math.Max(1, total - taxiOut - taxiIn);
                var progress = Math.Clamp(elapsed / total, 0, 1);

                if (elapsed < taxiOut)
                    return new(FlightStatus.InFlight, leg, progress * 100, fromLat, fromLng, 0, 15, heading,
                        $"Taxiing for departure at {leg.From.Code}.");
                if (elapsed > total - taxiIn)
                    return new(FlightStatus.InFlight, leg, progress * 100, toLat, toLng, 0, 15, heading,
                        $"Landed at {leg.To.Code}, taxiing to the gate.");

                var f = Math.Clamp((elapsed - taxiOut) / airborne, 0, 1);
                var (lat, lng) = Geo.Interpolate(fromLat, fromLng, toLat, toLng, f);
                var distance = Geo.DistanceKm(fromLat, fromLng, toLat, toLng);
                var cruise = CruiseAltitude(aircraft.Category, distance);
                const double climb = 0.18, descent = 0.18;
                var altitude = f < climb ? cruise * f / climb : f > 1 - descent ? cruise * (1 - f) / descent : cruise;
                var speedFactor = f < climb || f > 1 - descent ? 0.72 : 1.0;
                var remainingMin = Math.Max(1, (int)Math.Ceiling((leg.ArriveAt - now).TotalMinutes));
                var currentHeading = f < 0.99 ? Geo.Bearing(lat, lng, toLat, toLng) : heading;
                return new(FlightStatus.InFlight, leg, progress * 100, lat, lng,
                    (int)(Math.Round(altitude / 100) * 100),
                    (int)Math.Round(aircraft.CruiseSpeedKts * speedFactor),
                    currentHeading,
                    $"En route to {leg.To.Code}, about {remainingMin} min to arrival.");
            }
        }

        var last = legs[^1];
        return new(FlightStatus.Landed, last, 100, (double)last.To.Latitude, (double)last.To.Longitude, 0, 0, 0,
            $"Arrived at {last.To.Code}.");
    }

    private static List<TrackPointDto> GreatCircle(double lat1, double lng1, double lat2, double lng2, int points)
    {
        var list = new List<TrackPointDto>(points + 1);
        for (var i = 0; i <= points; i++)
        {
            var (lat, lng) = Geo.Interpolate(lat1, lng1, lat2, lng2, i / (double)points);
            list.Add(new TrackPointDto { Lat = Math.Round(lat, 5), Lng = Math.Round(lng, 5) });
        }
        return list;
    }

    public async Task<LiveStatusDto> GetStatusAsync(Reservation r, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var sim = Simulate(r, now);
        var leg = sim.Leg;

        var dto = new LiveStatusDto
        {
            ReservationId = r.Id,
            BookingRef = r.BookingRef,
            ReservationStatus = r.Status,
            FlightStatus = sim.Status,
            Source = "SIMULATOR",
            Leg = leg.Number,
            ProgressPercent = Math.Round(sim.Progress, 1),
            Latitude = sim.Lat,
            Longitude = sim.Lng,
            AltitudeFt = sim.AltitudeFt,
            GroundSpeedKts = sim.GroundSpeedKts,
            HeadingDeg = sim.HeadingDeg,
            UpdatedAt = now,
            LegDepartAt = leg.DepartAt,
            LegArrivalAt = leg.ArriveAt,
            LegOrigin = Map.Airport(leg.From),
            LegDestination = Map.Airport(leg.To),
            Aircraft = Map.AircraftSummary(r.Aircraft),
            Message = sim.Message,
        };

        if (r.Status == ReservationStatus.Pending)
            dto.Message = "Tracking starts once the booking is paid and confirmed.";

        // A recent manual (or external feed) update wins over the simulator.
        var manual = await db.LiveFlightData.AsNoTracking()
            .Where(l => l.ReservationId == r.Id && l.Source != "SIMULATOR" &&
                        l.UpdatedAt >= now.AddMinutes(-_opt.ManualOverrideMinutes))
            .OrderByDescending(l => l.UpdatedAt).FirstOrDefaultAsync(ct);
        if (manual is not null && r.Status == ReservationStatus.Confirmed)
        {
            dto.Source = manual.Source;
            dto.FlightStatus = manual.FlightStatus;
            dto.UpdatedAt = manual.UpdatedAt;
            if (manual.Latitude is { } lat && manual.Longitude is { } lng)
            {
                dto.Latitude = (double)lat;
                dto.Longitude = (double)lng;
            }
            dto.AltitudeFt = manual.AltitudeFt ?? dto.AltitudeFt;
            dto.GroundSpeedKts = manual.GroundSpeedKts ?? dto.GroundSpeedKts;
            dto.HeadingDeg = manual.HeadingDeg ?? dto.HeadingDeg;
            dto.Message = manual.FlightStatus switch
            {
                FlightStatus.Delayed => "The operator reported a delay. We will update you shortly.",
                FlightStatus.Cancelled => "The operator reported this flight as cancelled.",
                _ => $"Update from {manual.Source.ToLowerInvariant()} source.",
            };
        }

        double fromLat = (double)leg.From.Latitude, fromLng = (double)leg.From.Longitude;
        dto.PlannedRoute = GreatCircle(fromLat, fromLng, (double)leg.To.Latitude, (double)leg.To.Longitude, 48);
        dto.Track = dto.FlightStatus == FlightStatus.InFlight && dto.Latitude is { } curLat && dto.Longitude is { } curLng
            ? GreatCircle(fromLat, fromLng, curLat, curLng, 24)
            : [];
        return dto;
    }

    /// <summary>Flights in the air now or departing within the next 12 hours (for the live map).</summary>
    public async Task<List<LiveStatusDto>> GetActiveAsync(Guid? ownerId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var query = db.Reservations
            .Include(r => r.Aircraft).ThenInclude(a => a.Owner).ThenInclude(o => o.User)
            .Include(r => r.OriginAirport).Include(r => r.DestAirport)
            .Where(r => r.Status == ReservationStatus.Confirmed &&
                        r.BlockStartAt <= now.AddHours(12) && r.BlockEndAt >= now);
        if (ownerId is not null) query = query.Where(r => r.Aircraft.OwnerId == ownerId);
        var list = await query.OrderBy(r => r.DepartAt).Take(100).ToListAsync(ct);

        var result = new List<LiveStatusDto>();
        foreach (var r in list) result.Add(await GetStatusAsync(r, ct));
        return result.OrderByDescending(s => s.FlightStatus == FlightStatus.InFlight).ThenBy(s => s.LegDepartAt).ToList();
    }

    /// <summary>Background tick: store a snapshot for every flight that is moving or changed state.</summary>
    public async Task<int> TickAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var reservations = await db.Reservations
            .Include(r => r.Aircraft).Include(r => r.OriginAirport).Include(r => r.DestAirport)
            .Where(r => r.Status == ReservationStatus.Confirmed && r.DepartAt <= now && r.BlockEndAt >= now)
            .ToListAsync(ct);

        var written = 0;
        foreach (var r in reservations)
        {
            var latest = await db.LiveFlightData.AsNoTracking()
                .Where(l => l.ReservationId == r.Id).OrderByDescending(l => l.UpdatedAt).FirstOrDefaultAsync(ct);
            if (latest is not null && latest.Source != "SIMULATOR" &&
                latest.UpdatedAt >= now.AddMinutes(-_opt.ManualOverrideMinutes))
                continue; // manual override still in effect

            var sim = Simulate(r, now);
            if (sim.Status != FlightStatus.InFlight && latest?.FlightStatus == sim.Status) continue;

            db.LiveFlightData.Add(new LiveFlightData
            {
                Id = Guid.NewGuid(),
                AircraftId = r.AircraftId,
                ReservationId = r.Id,
                Source = "SIMULATOR",
                Latitude = Math.Round((decimal)sim.Lat, 6),
                Longitude = Math.Round((decimal)sim.Lng, 6),
                AltitudeFt = sim.AltitudeFt,
                GroundSpeedKts = sim.GroundSpeedKts,
                HeadingDeg = sim.HeadingDeg,
                FlightStatus = sim.Status,
                UpdatedAt = now,
            });
            written++;
        }
        await db.SaveChangesAsync(ct);

        // Keep the table small: in-flight simulator points older than 3 days are no longer useful.
        await db.LiveFlightData
            .Where(l => l.Source == "SIMULATOR" && l.FlightStatus == FlightStatus.InFlight && l.UpdatedAt < now.AddDays(-3))
            .ExecuteDeleteAsync(ct);
        return written;
    }

    public static LiveFlightDataDto ToDto(LiveFlightData l) => new()
    {
        Id = l.Id,
        AircraftId = l.AircraftId,
        AircraftModel = l.Aircraft?.Model ?? "",
        RegistrationNo = l.Aircraft?.RegistrationNo ?? "",
        ReservationId = l.ReservationId,
        BookingRef = l.Reservation?.BookingRef,
        Source = l.Source,
        Latitude = l.Latitude,
        Longitude = l.Longitude,
        AltitudeFt = l.AltitudeFt,
        GroundSpeedKts = l.GroundSpeedKts,
        HeadingDeg = l.HeadingDeg,
        FlightStatus = l.FlightStatus,
        UpdatedAt = l.UpdatedAt,
    };
}
