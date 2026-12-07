using Flynx.Api.Auth;
using Flynx.Api.Models;
using System.Security.Claims;

namespace Flynx.Api.Services;

/// <summary>Who is performing an action: a signed-in user, or the system (background jobs).</summary>
public record Actor(Guid? UserId, UserRole? Role, Guid? OwnerId)
{
    public static readonly Actor System = new(null, null, null);

    public bool IsSystem => UserId is null;
    public bool IsAdmin => Role == UserRole.Admin;
    public bool IsOwner => Role == UserRole.Owner;
    public bool IsCustomer => Role == UserRole.Customer;

    public static Actor From(ClaimsPrincipal user)
    {
        UserRole? role = user.IsInRole(Roles.Admin) ? UserRole.Admin
            : user.IsInRole(Roles.Owner) ? UserRole.Owner
            : user.IsInRole(Roles.Customer) ? UserRole.Customer
            : null;
        return new Actor(user.AppUserId(), role, user.OwnerId());
    }
}
