using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;
using Flynx.Api.Validation;

namespace Flynx.Api.Dtos;

public class UserListItemDto
{
    public Guid Id { get; set; }
    public UserRole Role { get; set; }
    public string FirstName { get; set; } = "";
    public string? MiddleName { get; set; }
    public string LastName { get; set; } = "";
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public DateOnly? Birthday { get; set; }
    public string? Address { get; set; }
    public string? PhoneNo { get; set; }
    public bool IsActive { get; set; }
    /// <summary>True once the person has signed in and their Supabase account is linked.</summary>
    public bool IsLinked { get; set; }
    public Guid? SubscriptionTierId { get; set; }
    public string? TierName { get; set; }
    public DateTime? SubscriptionExpiresAt { get; set; }
    public decimal? WalletBalance { get; set; }
    public int ReservationCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? LastLoginAt { get; set; }
}

/// <summary>
/// Admin create/edit of a customer or administrator account (FR-15).
/// The person signs in later with the same email; the account is linked automatically.
/// Owners are managed through /api/owners because they also need a licence.
/// </summary>
public class UserUpsertRequest : IValidatableObject
{
    [Required(ErrorMessage = "Role is required.")]
    public UserRole? Role { get; set; }

    [Required(ErrorMessage = "First name is required.")]
    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? FirstName { get; set; }

    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? MiddleName { get; set; }

    [Required(ErrorMessage = "Last name is required.")]
    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? LastName { get; set; }

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    [StringLength(150, ErrorMessage = "Must be at most {1} characters.")]
    public string? Email { get; set; }

    [MinimumAge(18)]
    public DateOnly? Birthday { get; set; }

    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? Address { get; set; }

    [PhoneNumber]
    [StringLength(20, ErrorMessage = "Must be at most {1} characters.")]
    public string? PhoneNo { get; set; }

    public bool IsActive { get; set; } = true;

    public Guid? SubscriptionTierId { get; set; }

    /// <summary>Sent with an offset (or Z); stored in UTC.</summary>
    public DateTimeOffset? SubscriptionExpiresAt { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Role == UserRole.Owner)
            yield return new ValidationResult("Create owners from the Owners page (a licence number is required).", ["role"]);
        if (Role == UserRole.Customer && Birthday is null)
            yield return new ValidationResult("Birthday is required for customers.", ["birthday"]);
    }
}
