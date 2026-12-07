using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Flynx.Api.Controllers;

/// <summary>
/// Base class for the JSON API. [ApiController] makes ASP.NET Core check the Data Annotations on
/// every request model and answer 400 with the field errors before the action runs.
/// </summary>
[ApiController]
[Produces("application/json")]
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>The FLYNX USERS.id of the signed-in user.</summary>
    protected Guid CurrentUserId =>
        User.AppUserId() ?? throw new ForbiddenException("Finish setting up your FLYNX profile first.");

    protected Guid? CurrentOwnerId => User.OwnerId();

    protected bool IsAdmin => User.IsInRole(Roles.Admin);
    protected bool IsOwner => User.IsInRole(Roles.Owner);
    protected bool IsCustomer => User.IsInRole(Roles.Customer);

    protected Actor CurrentActor => Actor.From(User);

    /// <summary>Owners only ever act on their own records.</summary>
    protected Guid RequireOwnerId() =>
        CurrentOwnerId ?? throw new ForbiddenException("This action needs an operator (owner) account.");

    /// <summary>
    /// List filters: either end may be left open ("from 7 Dec onwards"). Dates are Philippine dates;
    /// the result is a UTC [from, to) window with null for an open end.
    /// </summary>
    protected static (DateTime? From, DateTime? To) OpenRange(DateOnly? from, DateOnly? to)
    {
        if (from is not null && to is not null && from > to) (from, to) = (to, from);
        DateTime? fromUtc = from?.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc) - Validation.Clock.PhOffset;
        DateTime? toUtc = to?.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc) - Validation.Clock.PhOffset;
        return (fromUtc, toUtc);
    }

    protected static (DateTime From, DateTime To) Range(DateOnly? from, DateOnly? to, int defaultDays = 30)
    {
        // Dates are Philippine dates; convert to a UTC [from, to) window.
        var toDate = to ?? Validation.Clock.TodayPh;
        var fromDate = from ?? toDate.AddDays(-defaultDays + 1);
        if (fromDate > toDate) (fromDate, toDate) = (toDate, fromDate);
        var fromUtc = fromDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc) - Validation.Clock.PhOffset;
        var toUtc = toDate.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc) - Validation.Clock.PhOffset;
        return (fromUtc, toUtc);
    }
}
