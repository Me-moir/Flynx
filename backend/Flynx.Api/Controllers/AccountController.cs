using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Controllers;

/// <summary>
/// Sign-in is handled by Supabase Auth (Google or email + password; FLYNX stores no passwords — FR-01).
/// These endpoints connect a Supabase login to a FLYNX profile in the USERS table.
/// </summary>
[Route("api/account")]
[Authorize]
public class AccountController(
    AppDbContext db,
    SupabaseAuthClient supabase,
    MembershipService membership,
    WalletService wallets,
    AuditService audit,
    ILogger<AccountController> logger) : ApiControllerBase
{
    /// <summary>Who am I? Links a pre-created profile (e.g. the demo admin) on first sign-in.</summary>
    [HttpGet("me")]
    public async Task<ActionResult<MeResponse>> Me(CancellationToken ct)
    {
        var authUserId = User.AuthUserId() ?? throw new ForbiddenException("Invalid session.");
        var email = User.EmailClaim()?.Trim().ToLowerInvariant();

        var user = await LoadProfileQuery().FirstOrDefaultAsync(u => u.AuthUserId == authUserId, ct);
        if (user is null && !string.IsNullOrEmpty(email))
        {
            // A profile created by an admin (or the seed data) waits for its owner's first sign-in.
            var invited = await db.Users.FirstOrDefaultAsync(u => u.AuthUserId == null && u.Email.ToLower() == email, ct);
            if (invited is not null && await ProvedEmailOwnershipAsync(ct))
            {
                invited.AuthUserId = authUserId;
                audit.Log("ACCOUNT_LINKED", nameof(User), invited.Id, new { invited.Email });
                await db.SaveChangesAsync(ct);
                user = await LoadProfileQuery().FirstAsync(u => u.Id == invited.Id, ct);
            }
        }

        if (user is null)
            return new MeResponse { AuthUserId = authUserId, Email = email, Status = "no_profile" };
        if (!user.IsActive)
            return new MeResponse { AuthUserId = authUserId, Email = email, Status = "inactive" };

        if (user.LastLoginAt is null || user.LastLoginAt < DateTime.UtcNow.AddMinutes(-10))
        {
            await db.Users.Where(u => u.Id == user.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.LastLoginAt, DateTime.UtcNow), ct);
        }

        return new MeResponse { AuthUserId = authUserId, Email = email, Status = "ok", Profile = await ToProfileAsync(user, ct) };
    }

    [HttpPost("register/customer")]
    public async Task<ActionResult<UserProfileDto>> RegisterCustomer(RegisterCustomerRequest req, CancellationToken ct)
    {
        var (authUserId, email) = await EnsureNoProfileAsync(ct);
        var basic = await membership.GetFreeTierAsync(ct);
        var user = new User
        {
            Id = Guid.NewGuid(),
            AuthUserId = authUserId,
            Role = UserRole.Customer,
            FirstName = req.FirstName!.Trim(),
            MiddleName = Clean(req.MiddleName),
            LastName = req.LastName!.Trim(),
            Email = email,
            Birthday = req.Birthday,
            Address = Clean(req.Address),
            PhoneNo = Clean(req.PhoneNo),
            SubscriptionTierId = basic?.Id,
            LastLoginAt = DateTime.UtcNow,
        };
        db.Users.Add(user);
        audit.Log("CUSTOMER_REGISTERED", nameof(User), user.Id, new { user.Email });
        await db.SaveChangesAsync(ct);
        await wallets.GetOrCreateAsync(user.Id, ct);
        logger.LogInformation("New customer profile {UserId}", user.Id);
        return await ToProfileAsync(await LoadProfileQuery().FirstAsync(u => u.Id == user.Id, ct), ct);
    }

    /// <summary>FR-04 / FR-35: aircraft owners register with their operator licence and wait for verification.</summary>
    [HttpPost("register/owner")]
    public async Task<ActionResult<UserProfileDto>> RegisterOwner(RegisterOwnerRequest req, CancellationToken ct)
    {
        var (authUserId, email) = await EnsureNoProfileAsync(ct);
        var user = new User
        {
            Id = Guid.NewGuid(),
            AuthUserId = authUserId,
            Role = UserRole.Owner,
            FirstName = req.FirstName!.Trim(),
            MiddleName = Clean(req.MiddleName),
            LastName = req.LastName!.Trim(),
            Email = email,
            Birthday = req.Birthday,
            Address = Clean(req.Address),
            PhoneNo = Clean(req.PhoneNo),
            LastLoginAt = DateTime.UtcNow,
            OwnerProfile = new Owner
            {
                Id = Guid.NewGuid(),
                LicenseCert = req.LicenseCert!.Trim(),
                CompanyName = Clean(req.CompanyName),
                VerificationStatus = VerificationStatus.Pending,
            },
        };
        db.Users.Add(user);
        audit.Log("OWNER_REGISTERED", nameof(Owner), user.OwnerProfile.Id, new { user.Email, user.OwnerProfile.CompanyName });
        await db.SaveChangesAsync(ct);
        return await ToProfileAsync(await LoadProfileQuery().FirstAsync(u => u.Id == user.Id, ct), ct);
    }

    [HttpPut("profile")]
    public async Task<ActionResult<UserProfileDto>> UpdateProfile(UpdateProfileRequest req, CancellationToken ct)
    {
        var user = await db.Users.Include(u => u.OwnerProfile).FirstOrDefaultAsync(u => u.Id == CurrentUserId, ct)
                   ?? throw new NotFoundException("Profile not found.");
        if (user.Role == UserRole.Customer && req.Birthday is null)
            throw new FieldValidationException("birthday", "Birthday is required.");

        user.FirstName = req.FirstName!.Trim();
        user.MiddleName = Clean(req.MiddleName);
        user.LastName = req.LastName!.Trim();
        user.Birthday = req.Birthday;
        user.Address = Clean(req.Address);
        user.PhoneNo = Clean(req.PhoneNo);

        if (user.OwnerProfile is { } owner)
        {
            if (string.IsNullOrWhiteSpace(req.LicenseCert))
                throw new FieldValidationException("licenseCert", "Your operator licence / AOC number is required.");
            if (!string.Equals(owner.LicenseCert, req.LicenseCert.Trim(), StringComparison.OrdinalIgnoreCase) &&
                owner.VerificationStatus == VerificationStatus.Verified)
            {
                // A new licence must be checked again.
                owner.VerificationStatus = VerificationStatus.Pending;
                owner.VerificationNotes = "Licence changed. Waiting for re-verification.";
            }
            owner.LicenseCert = req.LicenseCert.Trim();
            owner.CompanyName = Clean(req.CompanyName);
        }

        audit.Log("PROFILE_UPDATED", nameof(User), user.Id);
        await db.SaveChangesAsync(ct);
        return await ToProfileAsync(await LoadProfileQuery().FirstAsync(u => u.Id == user.Id, ct), ct);
    }

    // ------------------------------------------------------------------ helpers

    private IQueryable<User> LoadProfileQuery() =>
        db.Users.Include(u => u.OwnerProfile).Include(u => u.SubscriptionTier);

    private async Task<UserProfileDto> ToProfileAsync(User u, CancellationToken ct)
    {
        var tier = u.Role == UserRole.Customer ? await membership.GetEffectiveTierAsync(u, ct) : null;
        return new UserProfileDto
        {
            Id = u.Id,
            Role = u.Role,
            FirstName = u.FirstName,
            MiddleName = u.MiddleName,
            LastName = u.LastName,
            FullName = u.FullName,
            Email = u.Email,
            Birthday = u.Birthday,
            Address = u.Address,
            PhoneNo = u.PhoneNo,
            IsActive = u.IsActive,
            CreatedAt = u.CreatedAt,
            SubscriptionTier = tier is null ? null : Map.Tier(tier),
            SubscriptionExpiresAt = tier?.MonthlyFee > 0 ? u.SubscriptionExpiresAt : null,
            Owner = u.OwnerProfile is { } o
                ? new OwnerProfileDto
                {
                    Id = o.Id, LicenseCert = o.LicenseCert, CompanyName = o.CompanyName,
                    VerificationStatus = o.VerificationStatus, VerifiedAt = o.VerifiedAt, VerificationNotes = o.VerificationNotes,
                }
                : null,
        };
    }

    private async Task<(Guid AuthUserId, string Email)> EnsureNoProfileAsync(CancellationToken ct)
    {
        var authUserId = User.AuthUserId() ?? throw new ForbiddenException("Invalid session.");
        var email = User.EmailClaim()?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(email))
            throw new AppException("Your sign-in did not include an email address.", StatusCodes.Status400BadRequest);

        if (await db.Users.AnyAsync(u => u.AuthUserId == authUserId, ct))
            throw new ConflictException("You already have a FLYNX profile.");
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == email, ct))
            throw new ConflictException("A FLYNX profile is already set up for this email. To link it, sign out and sign in with Google using this address, or ask a FLYNX administrator for help.");
        return (authUserId, email);
    }

    /// <summary>
    /// Asks Supabase whether the signed-in person has proved they own their email address
    /// (Google sign-in, or a confirmation link they opened). See SupabaseUser.ProvedEmailOwnership.
    /// </summary>
    private async Task<bool> ProvedEmailOwnershipAsync(CancellationToken ct)
    {
        var header = Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) return false;
        var user = await supabase.GetUserAsync(header["Bearer ".Length..].Trim(), ct);
        return user?.ProvedEmailOwnership == true;
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
