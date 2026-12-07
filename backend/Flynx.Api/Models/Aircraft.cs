using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// AIRCRAFT — a jet, helicopter or turboprop listed by an owner. The whole aircraft is chartered
/// per reservation (no per-seat booking). Belongs to one owner and is based at one airport (BR-07).
/// </summary>
public class Aircraft
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid OwnerId { get; set; }
    public Owner Owner { get; set; } = null!;

    [Required]
    public Guid HomeAirportId { get; set; }
    public Airport HomeAirport { get; set; } = null!;

    /// <summary>Tail number, e.g. RP-C8818.</summary>
    [Required, MaxLength(10)]
    public string RegistrationNo { get; set; } = string.Empty;

    /// <summary>Make and model, e.g. "Airbus H125".</summary>
    [Required, MaxLength(100)]
    public string Model { get; set; } = string.Empty;

    [Required]
    public AircraftCategory Category { get; set; }

    [Range(1, 50)]
    public int SeatCapacity { get; set; }

    /// <summary>Typical cruise speed in knots; used to estimate flight time.</summary>
    [Range(60, 650)]
    public int CruiseSpeedKts { get; set; }

    /// <summary>Maximum range in nautical miles; trips longer than this are rejected.</summary>
    [Range(50, 8000)]
    public int RangeNm { get; set; }

    /// <summary>Charter price per flight hour in PHP.</summary>
    [Range(1000, 5_000_000), Precision(12, 2)]
    public decimal HourlyRate { get; set; }

    [Required, MaxLength(100)]
    public string InsurancePolicy { get; set; } = string.Empty;

    [Range(1950, 2100)]
    public int? YearBuilt { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }

    [MaxLength(1000)]
    public string? Description { get; set; }

    [Required]
    public AircraftStatus Status { get; set; } = AircraftStatus.Active;

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public ICollection<CrewMember> CrewMembers { get; set; } = new List<CrewMember>();
    public ICollection<Reservation> Reservations { get; set; } = new List<Reservation>();
    public ICollection<LiveFlightData> LiveFlightData { get; set; } = new List<LiveFlightData>();
}
