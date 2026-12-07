using Flynx.Api.Models;

namespace Flynx.Api.Dtos;

public class AirportSummaryDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string City { get; set; } = "";
    public string Country { get; set; } = "";
    public AirportType Type { get; set; }
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
}

public class AircraftSummaryDto
{
    public Guid Id { get; set; }
    public string Model { get; set; } = "";
    public string RegistrationNo { get; set; } = "";
    public AircraftCategory Category { get; set; }
    public int SeatCapacity { get; set; }
    public string? ImageUrl { get; set; }
    public Guid OwnerId { get; set; }
    public string OperatorName { get; set; } = "";
}

public class UserSummaryDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string? PhoneNo { get; set; }
}

public class TierSummaryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public decimal MonthlyFee { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal PointsMultiplier { get; set; }
}

/// <summary>Projection helpers that turn entities into DTOs.</summary>
public static class Map
{
    public static AirportSummaryDto Airport(Airport a) => new()
    {
        Id = a.Id, Code = a.Code, Name = a.Name, City = a.City, Country = a.Country,
        Type = a.Type, Latitude = a.Latitude, Longitude = a.Longitude,
    };

    public static string OperatorName(Owner o) =>
        !string.IsNullOrWhiteSpace(o.CompanyName) ? o.CompanyName! : o.User?.FullName ?? "Private owner";

    public static AircraftSummaryDto AircraftSummary(Aircraft a) => new()
    {
        Id = a.Id, Model = a.Model, RegistrationNo = a.RegistrationNo, Category = a.Category,
        SeatCapacity = a.SeatCapacity, ImageUrl = a.ImageUrl, OwnerId = a.OwnerId,
        OperatorName = a.Owner is null ? "" : OperatorName(a.Owner),
    };

    public static UserSummaryDto UserSummary(User u) => new()
    {
        Id = u.Id, FullName = u.FullName, Email = u.Email, PhoneNo = u.PhoneNo,
    };

    public static TierSummaryDto Tier(SubscriptionTier t) => new()
    {
        Id = t.Id, Name = t.Name, MonthlyFee = t.MonthlyFee,
        DiscountPercent = t.DiscountPercent, PointsMultiplier = t.PointsMultiplier,
    };
}
