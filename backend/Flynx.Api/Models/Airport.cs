using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>AIRPORTS — airports and heliports used as aircraft bases and trip endpoints.</summary>
public class Airport
{
    [Key]
    public Guid Id { get; set; }

    /// <summary>IATA (3) or ICAO (4) code, or a local heliport identifier.</summary>
    [Required, StringLength(4, MinimumLength = 3)]
    public string Code { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string City { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Country { get; set; } = string.Empty;

    [Required]
    public AirportType Type { get; set; } = AirportType.Airport;

    /// <summary>Coordinates are needed to compute route distance, flight time, fares and live positions.</summary>
    [Range(-90, 90), Precision(9, 6)]
    public decimal Latitude { get; set; }

    [Range(-180, 180), Precision(9, 6)]
    public decimal Longitude { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; }

    public ICollection<Aircraft> BasedAircraft { get; set; } = new List<Aircraft>();
}
