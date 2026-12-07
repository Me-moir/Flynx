using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;

namespace Flynx.Api.Dtos;

public class AircraftDto
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public string OperatorName { get; set; } = "";
    public VerificationStatus OwnerVerification { get; set; }
    public AirportSummaryDto HomeAirport { get; set; } = new();
    public string RegistrationNo { get; set; } = "";
    public string Model { get; set; } = "";
    public AircraftCategory Category { get; set; }
    public int SeatCapacity { get; set; }
    public int CruiseSpeedKts { get; set; }
    public int RangeNm { get; set; }
    public decimal HourlyRate { get; set; }
    /// <summary>Only returned to the owner and admins.</summary>
    public string? InsurancePolicy { get; set; }
    public int? YearBuilt { get; set; }
    public string? ImageUrl { get; set; }
    public string? Description { get; set; }
    public AircraftStatus Status { get; set; }
    public int CrewCount { get; set; }
    public int PilotCount { get; set; }
    /// <summary>Active, owner verified and at least one pilot with a valid licence.</summary>
    public bool IsBookable { get; set; }
    public List<string> BookabilityIssues { get; set; } = [];
    public DateTime CreatedAt { get; set; }
}

public class AircraftDetailDto : AircraftDto
{
    public List<CrewPublicDto> Crew { get; set; } = [];
    /// <summary>Upcoming times the aircraft is already reserved (no customer details).</summary>
    public List<BlockedWindowDto> BlockedWindows { get; set; } = [];
    public int CompletedFlights { get; set; }
}

public class CrewPublicDto
{
    public string Name { get; set; } = "";
    public CrewRole Role { get; set; }
}

public class BlockedWindowDto
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
}

public class AircraftSearchResultDto
{
    public AircraftDto Aircraft { get; set; } = new();
    public FareQuoteDto? Quote { get; set; }
    /// <summary>Distance from the aircraft's home base to the requested departure airport.</summary>
    public double? BaseDistanceKm { get; set; }
}

public class AircraftSearchResponse
{
    public List<AircraftSearchResultDto> Results { get; set; } = [];
    public int UnavailableCount { get; set; }
    public double? RouteDistanceKm { get; set; }
    public List<string> Notes { get; set; } = [];
}

/// <summary>Owner/admin create or edit of an aircraft (FR-12).</summary>
public class AircraftUpsertRequest
{
    /// <summary>Admins choose the owner; owners always create aircraft for themselves.</summary>
    public Guid? OwnerId { get; set; }

    [Required(ErrorMessage = "Home airport is required.")]
    public Guid? HomeAirportId { get; set; }

    [Required(ErrorMessage = "Registration (tail) number is required.")]
    [RegularExpression(@"^[A-Za-z]{1,2}-?[A-Za-z0-9]{1,6}$", ErrorMessage = "Use a tail number like RP-C8818.")]
    [StringLength(10, ErrorMessage = "Must be at most {1} characters.")]
    public string? RegistrationNo { get; set; }

    [Required(ErrorMessage = "Make and model are required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? Model { get; set; }

    [Required(ErrorMessage = "Choose a category (jet, helicopter, turboprop or piston).")]
    public AircraftCategory? Category { get; set; }

    [Required(ErrorMessage = "Seat capacity is required.")]
    [Range(1, 50, ErrorMessage = "Seat capacity must be between 1 and 50.")]
    public int? SeatCapacity { get; set; }

    [Required(ErrorMessage = "Cruise speed is required.")]
    [Range(60, 650, ErrorMessage = "Cruise speed must be between 60 and 650 knots.")]
    public int? CruiseSpeedKts { get; set; }

    [Required(ErrorMessage = "Range is required.")]
    [Range(50, 8000, ErrorMessage = "Range must be between 50 and 8,000 nautical miles.")]
    public int? RangeNm { get; set; }

    [Required(ErrorMessage = "Hourly rate is required.")]
    [Range(1000, 5_000_000, ErrorMessage = "Hourly rate must be between ₱1,000 and ₱5,000,000.")]
    public decimal? HourlyRate { get; set; }

    [Required(ErrorMessage = "Insurance policy number is required.")]
    [StringLength(100, MinimumLength = 4, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? InsurancePolicy { get; set; }

    [Range(1950, 2100, ErrorMessage = "Enter a valid year.")]
    public int? YearBuilt { get; set; }

    [Url(ErrorMessage = "Enter a full image URL starting with https://")]
    [StringLength(500, ErrorMessage = "Must be at most {1} characters.")]
    public string? ImageUrl { get; set; }

    [StringLength(1000, ErrorMessage = "Must be at most {1} characters.")]
    public string? Description { get; set; }

    [Required(ErrorMessage = "Status is required.")]
    public AircraftStatus? Status { get; set; }
}

/// <summary>Customer search: which aircraft can fly this route at this time (FR-06).</summary>
public class AircraftSearchRequest : IValidatableObject
{
    [Required(ErrorMessage = "Choose the departure airport.")]
    public Guid? OriginAirportId { get; set; }

    [Required(ErrorMessage = "Choose the destination.")]
    public Guid? DestAirportId { get; set; }

    [Required(ErrorMessage = "Departure date and time are required.")]
    public DateTimeOffset? DepartAt { get; set; }

    public DateTimeOffset? ReturnAt { get; set; }

    public TripType? TripType { get; set; } = Models.TripType.OneWay;

    [Range(1, 50, ErrorMessage = "Passengers must be between 1 and 50.")]
    public int PaxCount { get; set; } = 1;

    public AircraftCategory? Category { get; set; }

    public bool Insured { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (OriginAirportId is not null && OriginAirportId == DestAirportId)
            yield return new ValidationResult("Origin and destination must be different airports.", ["destAirportId"]);
        if (TripType == Models.TripType.RoundTrip)
        {
            if (ReturnAt is null)
                yield return new ValidationResult("Return date and time are required for a round trip.", ["returnAt"]);
            else if (DepartAt is not null && ReturnAt <= DepartAt)
                yield return new ValidationResult("Return must be after the outbound departure.", ["returnAt"]);
        }
    }
}
