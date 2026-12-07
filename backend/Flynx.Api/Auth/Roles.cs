using System.Security.Claims;

namespace Flynx.Api.Auth;

/// <summary>Role names used in [Authorize(Roles = ...)] — they match USERS.role.</summary>
public static class Roles
{
    public const string Customer = "CUSTOMER";
    public const string Owner = "OWNER";
    public const string Admin = "ADMIN";
    public const string OwnerOrAdmin = Owner + "," + Admin;
}

/// <summary>Custom claim types added after the Supabase token is validated.</summary>
public static class FlynxClaims
{
    public const string UserId = "flynx_user_id";
    public const string OwnerId = "flynx_owner_id";
    public const string Role = "flynx_role";
}

public static class ClaimsPrincipalExtensions
{
    /// <summary>USERS.id of the signed-in person, or null if they have not completed their profile.</summary>
    public static Guid? AppUserId(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue(FlynxClaims.UserId), out var id) ? id : null;

    /// <summary>OWNERS.id when the signed-in person is an aircraft owner.</summary>
    public static Guid? OwnerId(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue(FlynxClaims.OwnerId), out var id) ? id : null;

    /// <summary>Supabase Auth user id (the token's "sub" claim).</summary>
    public static Guid? AuthUserId(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue("sub"), out var id) ? id : null;

    public static string? EmailClaim(this ClaimsPrincipal user) => user.FindFirstValue("email");
}
