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

/// <summary>OWNERS module: aircraft operators, their verification (FR-15, FR-35) and the owner dashboard.</summary>
[Route("api/owners")]
[Authorize]
public class OwnersController(
    AppDbContext db,
    ReportService reports,
    AuditService audit,
    NotificationService notifications) : ApiControllerBase
{
    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PagedResult<OwnerDto>>> List(
        [FromQuery] string? search, [FromQuery] VerificationStatus? status,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var query = db.Owners.AsNoTracking().AsQueryable();
        if (status is not null) query = query.Where(o => o.VerificationStatus == status);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(o => EF.Functions.ILike(o.User.FirstName + " " + o.User.LastName, term) ||
                                     EF.Functions.ILike(o.User.Email, term) ||
                                     (o.CompanyName != null && EF.Functions.ILike(o.CompanyName, term)) ||
                                     EF.Functions.ILike(o.LicenseCert, term));
        }
        return await query.OrderBy(o => o.VerificationStatus == VerificationStatus.Pending ? 0 : 1)
            .ThenBy(o => o.CompanyName ?? o.User.LastName)
            .Select(Projection).ToPagedAsync(page, pageSize, ct);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = Roles.OwnerOrAdmin)]
    public async Task<ActionResult<OwnerDto>> Get(Guid id, CancellationToken ct)
    {
        if (!IsAdmin && CurrentOwnerId != id) throw new NotFoundException("Owner not found.");
        return await LoadAsync(id, ct);
    }

    [HttpGet("me/dashboard")]
    [Authorize(Roles = Roles.Owner)]
    public Task<OwnerDashboardDto> Dashboard(CancellationToken ct) => reports.OwnerDashboardAsync(RequireOwnerId(), ct);

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OwnerDto>> Create(OwnerUpsertRequest req, CancellationToken ct)
    {
        var email = req.Email!.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == email, ct))
            throw new FieldValidationException("email", "Another account already uses this email.");

        var owner = new Owner
        {
            Id = Guid.NewGuid(),
            LicenseCert = req.LicenseCert!.Trim(),
            CompanyName = Clean(req.CompanyName),
            VerificationStatus = req.VerificationStatus!.Value,
            VerificationNotes = Clean(req.VerificationNotes),
            VerifiedAt = req.VerificationStatus == VerificationStatus.Verified ? DateTime.UtcNow : null,
            User = new User
            {
                Id = Guid.NewGuid(),
                Role = UserRole.Owner,
                FirstName = req.FirstName!.Trim(),
                MiddleName = Clean(req.MiddleName),
                LastName = req.LastName!.Trim(),
                Email = email,
                Birthday = req.Birthday,
                Address = Clean(req.Address),
                PhoneNo = Clean(req.PhoneNo),
                IsActive = req.IsActive,
            },
        };
        db.Owners.Add(owner);
        audit.Log("OWNER_CREATED", nameof(Owner), owner.Id, new { email, owner.CompanyName });
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = owner.Id }, await LoadAsync(owner.Id, ct));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OwnerDto>> Update(Guid id, OwnerUpsertRequest req, CancellationToken ct)
    {
        var owner = await db.Owners.Include(o => o.User).FirstOrDefaultAsync(o => o.Id == id, ct)
                    ?? throw new NotFoundException("Owner not found.");
        var email = req.Email!.Trim().ToLowerInvariant();
        if (!string.Equals(owner.User.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            if (owner.User.AuthUserId is not null)
                throw new FieldValidationException("email", "This owner already signs in with this email, so it cannot be changed here.");
            if (await db.Users.AnyAsync(u => u.Id != owner.UserId && u.Email.ToLower() == email, ct))
                throw new FieldValidationException("email", "Another account already uses this email.");
        }

        var statusChanged = owner.VerificationStatus != req.VerificationStatus;
        owner.User.FirstName = req.FirstName!.Trim();
        owner.User.MiddleName = Clean(req.MiddleName);
        owner.User.LastName = req.LastName!.Trim();
        owner.User.Email = email;
        owner.User.Birthday = req.Birthday;
        owner.User.Address = Clean(req.Address);
        owner.User.PhoneNo = Clean(req.PhoneNo);
        owner.User.IsActive = req.IsActive;
        owner.LicenseCert = req.LicenseCert!.Trim();
        owner.CompanyName = Clean(req.CompanyName);
        owner.VerificationStatus = req.VerificationStatus!.Value;
        owner.VerificationNotes = Clean(req.VerificationNotes);
        if (statusChanged && owner.VerificationStatus == VerificationStatus.Verified) owner.VerifiedAt = DateTime.UtcNow;

        audit.Log("OWNER_UPDATED", nameof(Owner), owner.Id, new { email, Status = owner.VerificationStatus });
        await db.SaveChangesAsync(ct);
        if (statusChanged) notifications.OwnerVerificationChanged(owner);
        return await LoadAsync(id, ct);
    }

    /// <summary>FR-35: approve, reject or suspend an operator. Only VERIFIED operators' aircraft can be booked.</summary>
    [HttpPost("{id:guid}/verify")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OwnerDto>> Verify(Guid id, VerifyOwnerRequest req, CancellationToken ct)
    {
        var owner = await db.Owners.Include(o => o.User).FirstOrDefaultAsync(o => o.Id == id, ct)
                    ?? throw new NotFoundException("Owner not found.");
        if (req.Status is VerificationStatus.Rejected or VerificationStatus.Suspended && string.IsNullOrWhiteSpace(req.Notes))
            throw new FieldValidationException("notes", "Tell the operator why (this note is sent to them).");

        owner.VerificationStatus = req.Status!.Value;
        owner.VerificationNotes = Clean(req.Notes);
        owner.VerifiedAt = req.Status == VerificationStatus.Verified ? DateTime.UtcNow : owner.VerifiedAt;
        audit.Log("OWNER_VERIFICATION", nameof(Owner), owner.Id, new { Status = owner.VerificationStatus, req.Notes });
        await db.SaveChangesAsync(ct);
        notifications.OwnerVerificationChanged(owner);
        return await LoadAsync(id, ct);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var owner = await db.Owners.Include(o => o.User).FirstOrDefaultAsync(o => o.Id == id, ct)
                    ?? throw new NotFoundException("Owner not found.");
        if (await db.Aircraft.AnyAsync(a => a.OwnerId == id, ct))
            throw new ConflictException("This owner still has aircraft. Remove or reassign them first, or suspend the owner instead.");
        db.Users.Remove(owner.User); // removes the owner profile too
        audit.Log("OWNER_DELETED", nameof(Owner), owner.Id, new { owner.User.Email });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ------------------------------------------------------------------ helpers

    private async Task<OwnerDto> LoadAsync(Guid id, CancellationToken ct) =>
        await db.Owners.AsNoTracking().Where(o => o.Id == id).Select(Projection).FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("Owner not found.");

    private static readonly System.Linq.Expressions.Expression<Func<Owner, OwnerDto>> Projection = o => new OwnerDto
    {
        Id = o.Id,
        UserId = o.UserId,
        FirstName = o.User.FirstName,
        MiddleName = o.User.MiddleName,
        LastName = o.User.LastName,
        FullName = o.User.FirstName + " " + o.User.LastName,
        Email = o.User.Email,
        Birthday = o.User.Birthday,
        Address = o.User.Address,
        PhoneNo = o.User.PhoneNo,
        LicenseCert = o.LicenseCert,
        CompanyName = o.CompanyName,
        VerificationStatus = o.VerificationStatus,
        VerifiedAt = o.VerifiedAt,
        VerificationNotes = o.VerificationNotes,
        IsActive = o.User.IsActive,
        IsLinked = o.User.AuthUserId != null,
        AircraftCount = o.Aircraft.Count,
        CreatedAt = o.CreatedAt,
    };

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
