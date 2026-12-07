using System.Security.Claims;
using Flynx.Api.Data;
using Flynx.Api.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Auth;

/// <summary>
/// Runs after the Supabase JWT is validated: looks up the matching USERS row and adds the
/// FLYNX user id, owner id and role as claims. [Authorize(Roles = "ADMIN")] then works normally.
/// Deactivated users get no role, so every protected endpoint refuses them.
/// </summary>
public class AppUserClaimsTransformation(AppDbContext db) : IClaimsTransformation
{
    public async Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity?.IsAuthenticated != true) return principal;
        if (principal.HasClaim(c => c.Type == FlynxClaims.UserId)) return principal; // already added

        var authUserId = principal.AuthUserId();
        if (authUserId is null) return principal;

        var account = await db.Users.AsNoTracking()
            .Where(u => u.AuthUserId == authUserId)
            .Select(u => new { u.Id, u.Role, u.IsActive, OwnerId = u.OwnerProfile != null ? (Guid?)u.OwnerProfile.Id : null })
            .FirstOrDefaultAsync();

        if (account is null || !account.IsActive) return principal;

        var claims = new List<Claim>
        {
            new(FlynxClaims.UserId, account.Id.ToString()),
            new(FlynxClaims.Role, EnumText<UserRole>.ToDb(account.Role)),
        };
        if (account.OwnerId is { } ownerId) claims.Add(new Claim(FlynxClaims.OwnerId, ownerId.ToString()));

        principal.AddIdentity(new ClaimsIdentity(claims, "flynx", "email", FlynxClaims.Role));
        return principal;
    }
}
