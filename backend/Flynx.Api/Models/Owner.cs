using System.ComponentModel.DataAnnotations;

namespace Flynx.Api.Models;

/// <summary>
/// OWNERS — aircraft-owner profile (1-to-1 with USERS). Personal details such as name, email,
/// birthday, address and phone live in USERS so they are not stored twice (3NF).
/// An owner's aircraft are only listed publicly once an admin marks the owner VERIFIED.
/// </summary>
public class Owner
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    /// <summary>Air Operator Certificate, pilot licence or ownership certificate number.</summary>
    [Required, MaxLength(100)]
    public string LicenseCert { get; set; } = string.Empty;

    [MaxLength(150)]
    public string? CompanyName { get; set; }

    [Required]
    public VerificationStatus VerificationStatus { get; set; } = VerificationStatus.Pending;

    public DateTime? VerifiedAt { get; set; }

    [MaxLength(255)]
    public string? VerificationNotes { get; set; }

    public DateTime CreatedAt { get; set; }

    public ICollection<Aircraft> Aircraft { get; set; } = new List<Aircraft>();
}
