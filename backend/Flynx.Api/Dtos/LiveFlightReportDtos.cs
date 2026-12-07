using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;

namespace Flynx.Api.Dtos;

// ---------------- Live flight data ----------------

public class LiveFlightDataDto
{
    public Guid Id { get; set; }
    public Guid AircraftId { get; set; }
    public string AircraftModel { get; set; } = "";
    public string RegistrationNo { get; set; } = "";
    public Guid? ReservationId { get; set; }
    public string? BookingRef { get; set; }
    public string Source { get; set; } = "";
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public int? AltitudeFt { get; set; }
    public int? GroundSpeedKts { get; set; }
    public int? HeadingDeg { get; set; }
    public FlightStatus FlightStatus { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Manual live-data entry by an owner or admin (e.g. report a delay).</summary>
public class LiveFlightUpsertRequest
{
    [Required(ErrorMessage = "Choose the aircraft.")]
    public Guid? AircraftId { get; set; }

    public Guid? ReservationId { get; set; }

    [Required(ErrorMessage = "Source is required.")]
    [RegularExpression("^(MANUAL|SIMULATOR|OPENSKY|KAYAK)$", ErrorMessage = "Source must be MANUAL, SIMULATOR, OPENSKY or KAYAK.")]
    public string? Source { get; set; } = "MANUAL";

    [Range(-90, 90, ErrorMessage = "Latitude must be between -90 and 90.")]
    public decimal? Latitude { get; set; }

    [Range(-180, 180, ErrorMessage = "Longitude must be between -180 and 180.")]
    public decimal? Longitude { get; set; }

    [Range(0, 60000, ErrorMessage = "Altitude must be 0–60,000 ft.")]
    public int? AltitudeFt { get; set; }

    [Range(0, 700, ErrorMessage = "Ground speed must be 0–700 knots.")]
    public int? GroundSpeedKts { get; set; }

    [Range(0, 359, ErrorMessage = "Heading must be 0–359°.")]
    public int? HeadingDeg { get; set; }

    [Required(ErrorMessage = "Flight status is required.")]
    public FlightStatus? FlightStatus { get; set; }
}

public class TrackPointDto
{
    public double Lat { get; set; }
    public double Lng { get; set; }
}

public class LiveStatusDto
{
    public Guid ReservationId { get; set; }
    public string BookingRef { get; set; } = "";
    public ReservationStatus ReservationStatus { get; set; }
    public FlightStatus FlightStatus { get; set; }
    public string Source { get; set; } = "SIMULATOR";
    public int Leg { get; set; } = 1;
    public double ProgressPercent { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public int? AltitudeFt { get; set; }
    public int? GroundSpeedKts { get; set; }
    public int? HeadingDeg { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime LegDepartAt { get; set; }
    public DateTime LegArrivalAt { get; set; }
    public AirportSummaryDto LegOrigin { get; set; } = new();
    public AirportSummaryDto LegDestination { get; set; } = new();
    public AircraftSummaryDto Aircraft { get; set; } = new();
    public List<TrackPointDto> Track { get; set; } = [];
    public List<TrackPointDto> PlannedRoute { get; set; } = [];
    public string Message { get; set; } = "";
}

// ---------------- Reports & dashboard ----------------

public class AdminDashboardDto
{
    public int TotalBookings { get; set; }
    public int PendingBookings { get; set; }
    public int UpcomingFlights { get; set; }
    public int CompletedFlights { get; set; }
    public int CancelledBookings { get; set; }
    public int FlightsInAir { get; set; }
    public decimal GrossRevenue { get; set; }
    public decimal Refunds { get; set; }
    public decimal NetRevenue { get; set; }
    public decimal WalletTopups { get; set; }
    public decimal SubscriptionRevenue { get; set; }
    public decimal PlatformCommission { get; set; }
    public int ActiveAircraft { get; set; }
    public int Customers { get; set; }
    public int Owners { get; set; }
    public int PendingOwnerVerifications { get; set; }
    public int FailedPayments30d { get; set; }
    public double UtilizationPercent30d { get; set; }
    public List<MonthValueDto> RevenueByMonth { get; set; } = [];
    public List<LabelValueDto> BookingsByStatus { get; set; } = [];
    public List<LabelValueDto> RevenueByCategory { get; set; } = [];
    public List<RouteReportRow> TopRoutes { get; set; } = [];
    public List<ReservationDto> UpcomingDepartures { get; set; } = [];
    public List<PaymentDto> RecentPayments { get; set; } = [];
}

public class LabelValueDto
{
    public string Label { get; set; } = "";
    public decimal Value { get; set; }
    public int Count { get; set; }
}

public class SalesReportRow
{
    public DateTime Date { get; set; }
    public string GatewayRef { get; set; } = "";
    public string Customer { get; set; } = "";
    public PaymentPurpose Purpose { get; set; }
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; }
    public string? BookingRef { get; set; }
    public decimal Amount { get; set; }
    public decimal Refunded { get; set; }
    public decimal Net { get; set; }
}

public class RouteReportRow
{
    public string Origin { get; set; } = "";
    public string Destination { get; set; } = "";
    public string Route { get; set; } = "";
    public int Bookings { get; set; }
    public int Passengers { get; set; }
    public decimal Revenue { get; set; }
    public double AvgLoadFactorPercent { get; set; }
}

public class UtilizationReportRow
{
    public Guid AircraftId { get; set; }
    public string Aircraft { get; set; } = "";
    public string RegistrationNo { get; set; } = "";
    public AircraftCategory Category { get; set; }
    public string Operator { get; set; } = "";
    public int Flights { get; set; }
    public double FlightHours { get; set; }
    public double UtilizationPercent { get; set; }
    public double AvgLoadFactorPercent { get; set; }
    public decimal Revenue { get; set; }
}

public class ReportEnvelope<T>
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public List<T> Rows { get; set; } = [];
    public Dictionary<string, decimal> Totals { get; set; } = [];
}

public class AuditLogDto
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public string? UserName { get; set; }
    public string Action { get; set; } = "";
    public string EntityType { get; set; } = "";
    public string? EntityId { get; set; }
    public string? Details { get; set; }
    public string? IpAddress { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PublicStatsDto
{
    public int Aircraft { get; set; }
    public int Jets { get; set; }
    public int Helicopters { get; set; }
    public int Turboprops { get; set; }
    public int Airports { get; set; }
    public int Heliports { get; set; }
    public int CompletedFlights { get; set; }
    public int Operators { get; set; }
}
