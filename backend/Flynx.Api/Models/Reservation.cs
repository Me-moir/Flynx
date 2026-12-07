using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// RESERVATIONS — a customer's charter of one whole aircraft for a one-way or round trip.
/// The fare breakdown is stored so the price a customer paid never changes afterwards.
/// [BlockStartAt, BlockEndAt) is the window the aircraft is unavailable to anyone else
/// (prep time + flight(s) + turnaround); overlapping active windows are rejected (no double booking).
/// </summary>
public class Reservation
{
    [Key]
    public Guid Id { get; set; }

    /// <summary>Human-friendly booking reference shown on the e-ticket, e.g. "K7M2QX".</summary>
    [Required, MaxLength(8)]
    public string BookingRef { get; set; } = string.Empty;

    [Required]
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    [Required]
    public Guid AircraftId { get; set; }
    public Aircraft Aircraft { get; set; } = null!;

    [Required]
    public Guid OriginAirportId { get; set; }
    public Airport OriginAirport { get; set; } = null!;

    [Required]
    public Guid DestAirportId { get; set; }
    public Airport DestAirport { get; set; } = null!;

    [Required]
    public TripType TripType { get; set; } = TripType.OneWay;

    /// <summary>Scheduled departure of the outbound leg (UTC).</summary>
    public DateTime DepartAt { get; set; }

    /// <summary>Scheduled departure of the return leg (round trips only, UTC).</summary>
    public DateTime? ReturnAt { get; set; }

    /// <summary>Estimated block time of one leg, in minutes.</summary>
    [Range(1, 2000)]
    public int EstFlightMinutes { get; set; }

    [Precision(8, 1)]
    public decimal DistanceKm { get; set; }

    public DateTime BlockStartAt { get; set; }
    public DateTime BlockEndAt { get; set; }

    /// <summary>BR-01: must not exceed the aircraft's seat capacity.</summary>
    [Range(1, 50)]
    public int PaxCount { get; set; }

    public bool Insured { get; set; }

    [Required]
    public ReservationStatus Status { get; set; } = ReservationStatus.Pending;

    // ---- Fare breakdown (PHP) ----
    [Precision(12, 2)] public decimal BaseFare { get; set; }
    [Precision(12, 2)] public decimal InsuranceFee { get; set; }
    [Precision(5, 2)] public decimal DiscountPercent { get; set; }
    [Precision(12, 2)] public decimal DiscountAmount { get; set; }
    public int PointsRedeemed { get; set; }
    [Precision(12, 2)] public decimal PointsDiscount { get; set; }
    [Precision(12, 2)] public decimal TotalAmount { get; set; }

    [Required, MaxLength(3)]
    public string Currency { get; set; } = "PHP";

    [MaxLength(500)]
    public string? SpecialRequests { get; set; }

    /// <summary>Unpaid (PENDING) reservations hold the aircraft only until this time.</summary>
    public DateTime? HoldExpiresAt { get; set; }

    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }

    [MaxLength(255)]
    public string? CancellationReason { get; set; }

    public DateTime? CompletedAt { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public ICollection<ReservationPassenger> Passengers { get; set; } = new List<ReservationPassenger>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
    public ICollection<Reward> Rewards { get; set; } = new List<Reward>();
    public ICollection<LiveFlightData> LiveFlightData { get; set; } = new List<LiveFlightData>();

    public DateTime ArrivalAt => DepartAt.AddMinutes(EstFlightMinutes);
    public DateTime? ReturnArrivalAt => ReturnAt?.AddMinutes(EstFlightMinutes);
}
