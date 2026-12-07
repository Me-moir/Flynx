using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;
using Flynx.Api.Validation;

namespace Flynx.Api.Dtos;

public class CrewMemberDto
{
    public Guid Id { get; set; }
    public Guid AircraftId { get; set; }
    public string AircraftModel { get; set; } = "";
    public string AircraftRegistration { get; set; } = "";
    public string Name { get; set; } = "";
    public CrewRole Role { get; set; }
    public string? LicenseNo { get; set; }
    public DateOnly? LicenseExpiry { get; set; }
    public bool LicenseValid { get; set; }
    public string? PhoneNo { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Add/edit a pilot or crew member (FR-13). BR-03: pilots need a licence number.</summary>
public class CrewMemberUpsertRequest : IValidatableObject
{
    [Required(ErrorMessage = "Choose the aircraft.")]
    public Guid? AircraftId { get; set; }

    [Required(ErrorMessage = "Name is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? Name { get; set; }

    [Required(ErrorMessage = "Role is required.")]
    public CrewRole? Role { get; set; }

    [StringLength(50, ErrorMessage = "Must be at most {1} characters.")]
    public string? LicenseNo { get; set; }

    public DateOnly? LicenseExpiry { get; set; }

    [PhoneNumber]
    [StringLength(20, ErrorMessage = "Must be at most {1} characters.")]
    public string? PhoneNo { get; set; }

    public bool IsActive { get; set; } = true;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Role is CrewRole.Pilot or CrewRole.CoPilot)
        {
            if (string.IsNullOrWhiteSpace(LicenseNo))
                yield return new ValidationResult("A pilot must have a licence number.", ["licenseNo"]);
            if (LicenseExpiry is { } expiry && expiry < Clock.TodayPh)
                yield return new ValidationResult("This licence has already expired.", ["licenseExpiry"]);
        }
    }
}
