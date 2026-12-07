using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Validation;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Services;

/// <summary>
/// Aircraft rules shared by the catalogue, booking and owner screens.
/// An aircraft can be booked only when it is ACTIVE, its owner is VERIFIED (and active),
/// and at least one active pilot with a valid licence is assigned to it.
/// </summary>
public static class AircraftRules
{
    public static IQueryable<Aircraft> WithDetails(this IQueryable<Aircraft> query) => query
        .Include(a => a.Owner).ThenInclude(o => o.User)
        .Include(a => a.HomeAirport)
        .Include(a => a.CrewMembers);

    /// <summary>Database-side filter matching <see cref="BookabilityIssues"/>.</summary>
    public static IQueryable<Aircraft> Bookable(this IQueryable<Aircraft> query, DateOnly today) => query.Where(a =>
        a.Status == AircraftStatus.Active &&
        a.Owner.VerificationStatus == VerificationStatus.Verified &&
        a.Owner.User.IsActive &&
        a.CrewMembers.Any(c => c.IsActive && c.Role == CrewRole.Pilot && c.LicenseNo != null && c.LicenseNo != "" &&
                               (c.LicenseExpiry == null || c.LicenseExpiry >= today)));

    public static bool LicenseValid(CrewMember c, DateOnly today) =>
        !c.RequiresLicense || (!string.IsNullOrWhiteSpace(c.LicenseNo) && (c.LicenseExpiry is null || c.LicenseExpiry >= today));

    public static int ValidPilotCount(Aircraft a, DateOnly today) =>
        a.CrewMembers.Count(c => c.IsActive && c.Role == CrewRole.Pilot && LicenseValid(c, today));

    public static List<string> BookabilityIssues(Aircraft a, DateOnly today)
    {
        var issues = new List<string>();
        if (a.Status != AircraftStatus.Active)
            issues.Add(a.Status == AircraftStatus.Maintenance ? "This aircraft is under maintenance." : "This aircraft is not in service.");
        if (a.Owner is not null && a.Owner.VerificationStatus != VerificationStatus.Verified)
            issues.Add("The operator has not been verified by FLYNX yet.");
        if (a.Owner?.User is { IsActive: false })
            issues.Add("The operator's account is suspended.");
        if (ValidPilotCount(a, today) == 0)
            issues.Add("No pilot with a valid licence is assigned to this aircraft.");
        return issues;
    }

    public static T Fill<T>(T dto, Aircraft a, bool includePrivate) where T : AircraftDto
    {
        var today = Clock.TodayPh;
        var issues = BookabilityIssues(a, today);
        dto.Id = a.Id;
        dto.OwnerId = a.OwnerId;
        dto.OperatorName = a.Owner is null ? "" : Map.OperatorName(a.Owner);
        dto.OwnerVerification = a.Owner?.VerificationStatus ?? VerificationStatus.Pending;
        dto.HomeAirport = a.HomeAirport is null ? new AirportSummaryDto() : Map.Airport(a.HomeAirport);
        dto.RegistrationNo = a.RegistrationNo;
        dto.Model = a.Model;
        dto.Category = a.Category;
        dto.SeatCapacity = a.SeatCapacity;
        dto.CruiseSpeedKts = a.CruiseSpeedKts;
        dto.RangeNm = a.RangeNm;
        dto.HourlyRate = a.HourlyRate;
        dto.InsurancePolicy = includePrivate ? a.InsurancePolicy : null;
        dto.YearBuilt = a.YearBuilt;
        dto.ImageUrl = a.ImageUrl;
        dto.Description = a.Description;
        dto.Status = a.Status;
        dto.CrewCount = a.CrewMembers.Count(c => c.IsActive);
        dto.PilotCount = ValidPilotCount(a, today);
        dto.IsBookable = issues.Count == 0;
        dto.BookabilityIssues = issues;
        dto.CreatedAt = a.CreatedAt;
        return dto;
    }

    public static AircraftDto ToDto(Aircraft a, bool includePrivate = false) => Fill(new AircraftDto(), a, includePrivate);
}
