using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;
using Flynx.Api.Validation;

namespace Flynx.Api.Dtos;

/// <summary>Response of GET /api/account/me.</summary>
public class MeResponse
{
    public Guid AuthUserId { get; set; }
    public string? Email { get; set; }
    /// <summary>"ok", "no_profile" (must complete registration) or "inactive" (deactivated by an admin).</summary>
    public string Status { get; set; } = "ok";
    public UserProfileDto? Profile { get; set; }
}

public class UserProfileDto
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
    public DateTime CreatedAt { get; set; }
    /// <summary>Effective tier (falls back to the free tier when a paid tier expired).</summary>
    public TierSummaryDto? SubscriptionTier { get; set; }
    public DateTime? SubscriptionExpiresAt { get; set; }
    public OwnerProfileDto? Owner { get; set; }
}

public class OwnerProfileDto
{
    public Guid Id { get; set; }
    public string LicenseCert { get; set; } = "";
    public string? CompanyName { get; set; }
    public VerificationStatus VerificationStatus { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public string? VerificationNotes { get; set; }
}

/// <summary>Customer registration (FR-03). Sent after signing in with Google or email.</summary>
public class RegisterCustomerRequest
{
    [Required(ErrorMessage = "First name is required.")]
    [StringLength(50, ErrorMessage = "First name must be at most 50 characters.")]
    public string? FirstName { get; set; }

    [StringLength(50, ErrorMessage = "Middle name must be at most 50 characters.")]
    public string? MiddleName { get; set; }

    [Required(ErrorMessage = "Last name is required.")]
    [StringLength(50, ErrorMessage = "Last name must be at most 50 characters.")]
    public string? LastName { get; set; }

    [Required(ErrorMessage = "Birthday is required.")]
    [MinimumAge(18, ErrorMessage = "You must be at least 18 years old to book a charter.")]
    public DateOnly? Birthday { get; set; }

    [StringLength(255, ErrorMessage = "Address must be at most 255 characters.")]
    public string? Address { get; set; }

    [PhoneNumber]
    [StringLength(20, ErrorMessage = "Must be at most {1} characters.")]
    public string? PhoneNo { get; set; }
}

/// <summary>Owner registration (FR-04): name, birthday, address, phone and licence/certificate number.</summary>
public class RegisterOwnerRequest
{
    [Required(ErrorMessage = "First name is required.")]
    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? FirstName { get; set; }

    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? MiddleName { get; set; }

    [Required(ErrorMessage = "Last name is required.")]
    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? LastName { get; set; }

    [Required(ErrorMessage = "Birthday is required.")]
    [MinimumAge(18, ErrorMessage = "Aircraft owners must be at least 18 years old.")]
    public DateOnly? Birthday { get; set; }

    [Required(ErrorMessage = "Business or home address is required.")]
    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? Address { get; set; }

    [Required(ErrorMessage = "Phone number is required.")]
    [PhoneNumber]
    [StringLength(20, ErrorMessage = "Must be at most {1} characters.")]
    public string? PhoneNo { get; set; }

    [Required(ErrorMessage = "Licence or certificate number is required.")]
    [StringLength(100, MinimumLength = 4, ErrorMessage = "Licence or certificate number must be 4–100 characters.")]
    public string? LicenseCert { get; set; }

    [StringLength(150, ErrorMessage = "Must be at most {1} characters.")]
    public string? CompanyName { get; set; }
}

/// <summary>Profile update for the signed-in user. Owner fields are only used for owners.</summary>
public class UpdateProfileRequest
{
    [Required(ErrorMessage = "First name is required.")]
    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? FirstName { get; set; }

    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? MiddleName { get; set; }

    [Required(ErrorMessage = "Last name is required.")]
    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? LastName { get; set; }

    [Required(ErrorMessage = "Birthday is required.")]
    [MinimumAge(18)]
    public DateOnly? Birthday { get; set; }

    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? Address { get; set; }

    [PhoneNumber]
    [StringLength(20, ErrorMessage = "Must be at most {1} characters.")]
    public string? PhoneNo { get; set; }

    [StringLength(100, MinimumLength = 4, ErrorMessage = "Licence or certificate number must be 4–100 characters.")]
    public string? LicenseCert { get; set; }

    [StringLength(150, ErrorMessage = "Must be at most {1} characters.")]
    public string? CompanyName { get; set; }
}
