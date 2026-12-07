using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// LIVE_FLIGHT_DATA — position/status snapshots for an aircraft, optionally tied to the reservation
/// being flown. Source is SIMULATOR (built-in feed), MANUAL (entered by owner/admin) or an
/// external provider such as OPENSKY.
/// </summary>
public class LiveFlightData
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid AircraftId { get; set; }
    public Aircraft Aircraft { get; set; } = null!;

    public Guid? ReservationId { get; set; }
    public Reservation? Reservation { get; set; }

    [Required, MaxLength(20)]
    public string Source { get; set; } = "SIMULATOR";

    [Range(-90, 90), Precision(9, 6)]
    public decimal? Latitude { get; set; }

    [Range(-180, 180), Precision(9, 6)]
    public decimal? Longitude { get; set; }

    [Range(0, 60000)]
    public int? AltitudeFt { get; set; }

    [Range(0, 700)]
    public int? GroundSpeedKts { get; set; }

    [Range(0, 359)]
    public int? HeadingDeg { get; set; }

    [Required]
    public FlightStatus FlightStatus { get; set; } = FlightStatus.Scheduled;

    /// <summary>Time the feed last updated this record.</summary>
    public DateTime UpdatedAt { get; set; }
}
