using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Flynx.Api.Models;

/// <summary>
/// USERS — every person who can sign in to FLYNX (customers, aircraft owners and administrators).
/// Credentials live in Supabase Auth, so this table stores no passwords (FR-01);
/// <see cref="AuthUserId"/> links the row to the Supabase Auth account.
/// </summary>
public class User
{
    [Key]
    public Guid Id { get; set; }

    /// <summary>Supabase Auth user id (auth.users.id). Null until the person signs in for the first time.</summary>
    public Guid? AuthUserId { get; set; }

    [Required]
    public UserRole Role { get; set; } = UserRole.Customer;

    [Required, MaxLength(50)]
    public string FirstName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? MiddleName { get; set; }

    [Required, MaxLength(50)]
    public string LastName { get; set; } = string.Empty;

    [Required, MaxLength(150), EmailAddress]
    public string Email { get; set; } = string.Empty;

    public DateOnly? Birthday { get; set; }

    [MaxLength(255)]
    public string? Address { get; set; }

    [MaxLength(20)]
    public string? PhoneNo { get; set; }

    /// <summary>FK → SUBSCRIPTION_TIERS. Null means the free (Basic) tier.</summary>
    public Guid? SubscriptionTierId { get; set; }
    public SubscriptionTier? SubscriptionTier { get; set; }

    /// <summary>When the paid tier stops applying (no auto-renewal in the sandbox).</summary>
    public DateTime? SubscriptionExpiresAt { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }

    // Navigation properties
    public Owner? OwnerProfile { get; set; }
    public TopupWallet? Wallet { get; set; }
    public ICollection<Reservation> Reservations { get; set; } = new List<Reservation>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
    public ICollection<Reward> Rewards { get; set; } = new List<Reward>();

    [NotMapped]
    public string FullName => string.IsNullOrWhiteSpace(MiddleName)
        ? $"{FirstName} {LastName}"
        : $"{FirstName} {MiddleName![0]}. {LastName}";
}
