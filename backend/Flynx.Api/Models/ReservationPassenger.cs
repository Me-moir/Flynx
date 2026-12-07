using System.ComponentModel.DataAnnotations;

namespace Flynx.Api.Models;

/// <summary>
/// RESERVATION_PASSENGERS — passenger manifest of a reservation (one row per person flying).
/// Charter operators must know who is on board; only the minimum personal data is kept (RA 10173).
/// </summary>
public class ReservationPassenger
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid ReservationId { get; set; }
    public Reservation Reservation { get; set; } = null!;

    [Required, MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    public DateOnly? BirthDate { get; set; }

    [MaxLength(60)]
    public string? Nationality { get; set; }

    /// <summary>Passport or government ID number (optional).</summary>
    [MaxLength(30)]
    public string? IdDocumentNo { get; set; }

    public bool IsLead { get; set; }
}
