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

/// <summary>USERS module (admin CRUD of customer and admin accounts). Owners are managed in /api/owners.</summary>
[Route("api/users")]
[Authorize(Roles = Roles.Admin)]
public class UsersController(AppDbContext db, WalletService wallets, AuditService audit) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<UserListItemDto>>> List(
        [FromQuery] string? search, [FromQuery] UserRole? role, [FromQuery] bool? isActive,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var query = db.Users.AsNoTracking().AsQueryable();
        if (role is not null) query = query.Where(u => u.Role == role);
        if (isActive is not null) query = query.Where(u => u.IsActive == isActive);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(u => EF.Functions.ILike(u.FirstName + " " + u.LastName, term) ||
                                     EF.Functions.ILike(u.Email, term) ||
                                     (u.PhoneNo != null && EF.Functions.ILike(u.PhoneNo, term)));
        }

        return await query.OrderBy(u => u.LastName).ThenBy(u => u.FirstName)
            .Select(Projection)
            .ToPagedAsync(page, pageSize, ct);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<UserListItemDto>> Get(Guid id, CancellationToken ct) => await LoadAsync(id, ct);

    private async Task<UserListItemDto> LoadAsync(Guid id, CancellationToken ct) =>
        await db.Users.AsNoTracking().Where(u => u.Id == id).Select(Projection).FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("User not found.");

    /// <summary>
    /// Creates a profile that is linked automatically the first time someone signs in to
    /// Supabase with the same (verified) email address.
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<UserListItemDto>> Create(UserUpsertRequest req, CancellationToken ct)
    {
        var email = req.Email!.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == email, ct))
            throw new FieldValidationException("email", "Another account already uses this email.");
        await EnsureTierAsync(req, ct);

        var user = new User
        {
            Id = Guid.NewGuid(),
            Role = req.Role!.Value,
            FirstName = req.FirstName!.Trim(),
            MiddleName = Clean(req.MiddleName),
            LastName = req.LastName!.Trim(),
            Email = email,
            Birthday = req.Birthday,
            Address = Clean(req.Address),
            PhoneNo = Clean(req.PhoneNo),
            IsActive = req.IsActive,
            SubscriptionTierId = req.Role == UserRole.Customer ? req.SubscriptionTierId ?? await BasicTierIdAsync(ct) : null,
            SubscriptionExpiresAt = req.Role == UserRole.Customer ? req.SubscriptionExpiresAt?.UtcDateTime : null,
        };
        db.Users.Add(user);
        audit.Log("USER_CREATED", nameof(User), user.Id, new { user.Email, Role = user.Role });
        await db.SaveChangesAsync(ct);
        if (user.Role == UserRole.Customer) await wallets.GetOrCreateAsync(user.Id, ct);
        return CreatedAtAction(nameof(Get), new { id = user.Id }, await LoadAsync(user.Id, ct));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<UserListItemDto>> Update(Guid id, UserUpsertRequest req, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct) ?? throw new NotFoundException("User not found.");
        if (user.Role == UserRole.Owner)
            throw new ConflictException("Edit owners from the Owners page.");

        var email = req.Email!.Trim().ToLowerInvariant();
        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            if (user.AuthUserId is not null)
                throw new FieldValidationException("email", "This account already signs in with its email, so the email cannot be changed here.");
            if (await db.Users.AnyAsync(u => u.Id != id && u.Email.ToLower() == email, ct))
                throw new FieldValidationException("email", "Another account already uses this email.");
        }
        if (id == CurrentUserId && (req.Role != UserRole.Admin || !req.IsActive))
            throw new FieldValidationException(req.Role != UserRole.Admin ? "role" : "isActive",
                "You cannot remove your own admin access.");
        if (user.Role == UserRole.Customer && req.Role != UserRole.Customer &&
            await db.Reservations.AnyAsync(r => r.UserId == id, ct))
            throw new FieldValidationException("role", "This customer has reservations, so the role cannot be changed.");
        await EnsureTierAsync(req, ct);

        user.Role = req.Role!.Value;
        user.FirstName = req.FirstName!.Trim();
        user.MiddleName = Clean(req.MiddleName);
        user.LastName = req.LastName!.Trim();
        user.Email = email;
        user.Birthday = req.Birthday;
        user.Address = Clean(req.Address);
        user.PhoneNo = Clean(req.PhoneNo);
        user.IsActive = req.IsActive;
        user.SubscriptionTierId = user.Role == UserRole.Customer ? req.SubscriptionTierId ?? await BasicTierIdAsync(ct) : null;
        user.SubscriptionExpiresAt = user.Role == UserRole.Customer ? req.SubscriptionExpiresAt?.UtcDateTime : null;

        audit.Log("USER_UPDATED", nameof(User), user.Id, new { user.Email, Role = user.Role, user.IsActive });
        await db.SaveChangesAsync(ct);
        if (user.Role == UserRole.Customer) await wallets.GetOrCreateAsync(user.Id, ct);
        return await LoadAsync(id, ct);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct) ?? throw new NotFoundException("User not found.");
        if (id == CurrentUserId) throw new ConflictException("You cannot delete your own account.");
        if (user.Role == UserRole.Owner) throw new ConflictException("Delete owners from the Owners page.");
        if (await db.Reservations.AnyAsync(r => r.UserId == id, ct) || await db.Payments.AnyAsync(p => p.UserId == id, ct))
            throw new ConflictException("This user has reservations or payments, which must be kept. Deactivate the account instead.");

        db.Users.Remove(user); // wallet, wallet history and reward entries are removed with the user
        audit.Log("USER_DELETED", nameof(User), user.Id, new { user.Email });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ------------------------------------------------------------------ helpers

    private static readonly System.Linq.Expressions.Expression<Func<User, UserListItemDto>> Projection = u => new UserListItemDto
    {
        Id = u.Id,
        Role = u.Role,
        FirstName = u.FirstName,
        MiddleName = u.MiddleName,
        LastName = u.LastName,
        FullName = u.MiddleName == null || u.MiddleName == ""
            ? u.FirstName + " " + u.LastName
            : u.FirstName + " " + u.MiddleName.Substring(0, 1) + ". " + u.LastName,
        Email = u.Email,
        Birthday = u.Birthday,
        Address = u.Address,
        PhoneNo = u.PhoneNo,
        IsActive = u.IsActive,
        IsLinked = u.AuthUserId != null,
        SubscriptionTierId = u.SubscriptionTierId,
        TierName = u.SubscriptionTier != null ? u.SubscriptionTier.Name : null,
        SubscriptionExpiresAt = u.SubscriptionExpiresAt,
        WalletBalance = u.Wallet != null ? u.Wallet.Balance : null,
        ReservationCount = u.Reservations.Count,
        CreatedAt = u.CreatedAt,
        LastLoginAt = u.LastLoginAt,
    };

    private async Task EnsureTierAsync(UserUpsertRequest req, CancellationToken ct)
    {
        if (req.SubscriptionTierId is { } tierId && !await db.SubscriptionTiers.AnyAsync(t => t.Id == tierId, ct))
            throw new FieldValidationException("subscriptionTierId", "Choose a valid membership tier.");
    }

    private Task<Guid?> BasicTierIdAsync(CancellationToken ct) =>
        db.SubscriptionTiers.Where(t => t.IsActive && t.MonthlyFee == 0).OrderBy(t => t.SortOrder)
            .Select(t => (Guid?)t.Id).FirstOrDefaultAsync(ct);

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
