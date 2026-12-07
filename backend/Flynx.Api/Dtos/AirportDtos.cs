using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;

namespace Flynx.Api.Dtos;

public class AirportDto : AirportSummaryDto
{
    public bool IsActive { get; set; }
    public int BasedAircraftCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Create/edit an airport or heliport (admin).</summary>
public class AirportUpsertRequest
{
    [Required(ErrorMessage = "Airport code is required.")]
    [StringLength(4, MinimumLength = 3, ErrorMessage = "Code must be 3 (IATA) or 4 (ICAO) characters.")]
    [RegularExpression("^[A-Za-z0-9]+$", ErrorMessage = "Code can only contain letters and numbers.")]
    public string? Code { get; set; }

    [Required(ErrorMessage = "Airport name is required.")]
    [StringLength(150, ErrorMessage = "Must be at most {1} characters.")]
    public string? Name { get; set; }

    [Required(ErrorMessage = "City is required.")]
    [StringLength(100, ErrorMessage = "Must be at most {1} characters.")]
    public string? City { get; set; }

    [Required(ErrorMessage = "Country is required.")]
    [StringLength(100, ErrorMessage = "Must be at most {1} characters.")]
    public string? Country { get; set; }

    [Required(ErrorMessage = "Choose airport or heliport.")]
    public AirportType? Type { get; set; }

    [Required(ErrorMessage = "Latitude is required.")]
    [Range(-90, 90, ErrorMessage = "Latitude must be between -90 and 90.")]
    public decimal? Latitude { get; set; }

    [Required(ErrorMessage = "Longitude is required.")]
    [Range(-180, 180, ErrorMessage = "Longitude must be between -180 and 180.")]
    public decimal? Longitude { get; set; }

    public bool IsActive { get; set; } = true;
}
