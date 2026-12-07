using System.ComponentModel.DataAnnotations;

namespace Flynx.Api.Models;

/// <summary>
/// CREW_MEMBERS — pilots and crew assigned to one aircraft.
/// BR-03: a PILOT or CO_PILOT must have a licence number (also enforced by a CHECK constraint).
/// </summary>
public class CrewMember
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid AircraftId { get; set; }
    public Aircraft Aircraft { get; set; } = null!;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public CrewRole Role { get; set; }

    [MaxLength(50)]
    public string? LicenseNo { get; set; }

    public DateOnly? LicenseExpiry { get; set; }

    [MaxLength(20)]
    public string? PhoneNo { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; }

    public bool RequiresLicense => Role is CrewRole.Pilot or CrewRole.CoPilot;
}
