using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;
using Flynx.Api.Validation;

namespace Flynx.Api.Dtos;

public class OwnerDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string FirstName { get; set; } = "";
    public string? MiddleName { get; set; }
    public string LastName { get; set; } = "";
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public DateOnly? Birthday { get; set; }
    public string? Address { get; set; }
    public string? PhoneNo { get; set; }
    public string LicenseCert { get; set; } = "";
    public string? CompanyName { get; set; }
    public VerificationStatus VerificationStatus { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public string? VerificationNotes { get; set; }
    public bool IsActive { get; set; }
    public bool IsLinked { get; set; }
    public int AircraftCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Admin create/edit of an aircraft owner (FR-04, FR-15).</summary>
public class OwnerUpsertRequest
{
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

    [Required(ErrorMessage = "Birthday is required.")]
    [MinimumAge(18)]
    public DateOnly? Birthday { get; set; }

    [Required(ErrorMessage = "Address is required.")]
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

    [Required(ErrorMessage = "Verification status is required.")]
    public VerificationStatus? VerificationStatus { get; set; }

    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? VerificationNotes { get; set; }

    public bool IsActive { get; set; } = true;
}

public class VerifyOwnerRequest
{
    [Required(ErrorMessage = "Choose a verification status.")]
    public VerificationStatus? Status { get; set; }

    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? Notes { get; set; }
}

public class OwnerDashboardDto
{
    public OwnerProfileDto Owner { get; set; } = new();
    public int AircraftCount { get; set; }
    public int BookableAircraft { get; set; }
    public int UpcomingFlights { get; set; }
    public int CompletedFlights { get; set; }
    public decimal GrossEarnings { get; set; }
    public decimal PlatformCommission { get; set; }
    public decimal NetEarnings { get; set; }
    public decimal CommissionPercent { get; set; }
    public List<MonthValueDto> EarningsByMonth { get; set; } = [];
    public List<ReservationDto> Upcoming { get; set; } = [];
    public List<string> Alerts { get; set; } = [];
}

public class MonthValueDto
{
    public string Month { get; set; } = "";
    public decimal Value { get; set; }
    public int Count { get; set; }
}
