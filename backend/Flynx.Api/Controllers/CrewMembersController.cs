using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Flynx.Api.Validation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Controllers;

/// <summary>CREW_MEMBERS module: pilots and cabin crew assigned to each aircraft (FR-13).</summary>
[Route("api/crew-members")]
[Authorize(Roles = Roles.OwnerOrAdmin)]
public class CrewMembersController(AppDbContext db, AuditService audit) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<CrewMemberDto>>> List(
        [FromQuery] Guid? aircraftId, [FromQuery] CrewRole? role, [FromQuery] string? search,
        [FromQuery] bool? isActive, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
    {
        var query = Scope(db.CrewMembers.AsNoTracking());
        if (aircraftId is not null) query = query.Where(c => c.AircraftId == aircraftId);
        if (role is not null) query = query.Where(c => c.Role == role);
        if (isActive is not null) query = query.Where(c => c.IsActive == isActive);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(c => EF.Functions.ILike(c.Name, term) ||
                                     (c.LicenseNo != null && EF.Functions.ILike(c.LicenseNo, term)) ||
                                     EF.Functions.ILike(c.Aircraft.RegistrationNo, term));
        }
        var today = Clock.TodayPh;
        var paged = await query.Include(c => c.Aircraft)
            .OrderBy(c => c.Aircraft.RegistrationNo).ThenBy(c => c.Name)
            .ToPagedAsync(page, pageSize, ct);
        return paged.Map(c => ToDto(c, today));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CrewMemberDto>> Get(Guid id, CancellationToken ct)
    {
        var crew = await Scope(db.CrewMembers.AsNoTracking()).Include(c => c.Aircraft).FirstOrDefaultAsync(c => c.Id == id, ct)
                   ?? throw new NotFoundException("Crew member not found.");
        return ToDto(crew, Clock.TodayPh);
    }

    [HttpPost]
    public async Task<ActionResult<CrewMemberDto>> Create(CrewMemberUpsertRequest req, CancellationToken ct)
    {
        await EnsureAircraftAsync(req.AircraftId!.Value, ct);
        var crew = new CrewMember { Id = Guid.NewGuid() };
        Apply(crew, req);
        db.CrewMembers.Add(crew);
        audit.Log("CREW_CREATED", nameof(CrewMember), crew.Id, new { crew.Name, Role = crew.Role, crew.AircraftId });
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = crew.Id }, (await Get(crew.Id, ct)).Value);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<CrewMemberDto>> Update(Guid id, CrewMemberUpsertRequest req, CancellationToken ct)
    {
        var crew = await Scope(db.CrewMembers).FirstOrDefaultAsync(c => c.Id == id, ct)
                   ?? throw new NotFoundException("Crew member not found.");
        await EnsureAircraftAsync(req.AircraftId!.Value, ct);
        Apply(crew, req);
        audit.Log("CREW_UPDATED", nameof(CrewMember), crew.Id, new { crew.Name, Role = crew.Role, crew.IsActive });
        await db.SaveChangesAsync(ct);
        return (await Get(id, ct)).Value!;
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var crew = await Scope(db.CrewMembers).FirstOrDefaultAsync(c => c.Id == id, ct)
                   ?? throw new NotFoundException("Crew member not found.");
        db.CrewMembers.Remove(crew);
        audit.Log("CREW_DELETED", nameof(CrewMember), crew.Id, new { crew.Name });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ------------------------------------------------------------------ helpers

    private IQueryable<CrewMember> Scope(IQueryable<CrewMember> query)
    {
        if (IsAdmin) return query;
        var ownerId = RequireOwnerId();
        return query.Where(c => c.Aircraft.OwnerId == ownerId);
    }

    private async Task EnsureAircraftAsync(Guid aircraftId, CancellationToken ct)
    {
        var ownerId = IsAdmin ? (Guid?)null : RequireOwnerId();
        var ok = await db.Aircraft.AnyAsync(a => a.Id == aircraftId && (ownerId == null || a.OwnerId == ownerId), ct);
        if (!ok) throw new FieldValidationException("aircraftId", "Choose one of your aircraft.");
    }

    private static void Apply(CrewMember c, CrewMemberUpsertRequest req)
    {
        c.AircraftId = req.AircraftId!.Value;
        c.Name = req.Name!.Trim();
        c.Role = req.Role!.Value;
        c.LicenseNo = string.IsNullOrWhiteSpace(req.LicenseNo) ? null : req.LicenseNo.Trim().ToUpperInvariant();
        c.LicenseExpiry = req.LicenseExpiry;
        c.PhoneNo = string.IsNullOrWhiteSpace(req.PhoneNo) ? null : req.PhoneNo.Trim();
        c.IsActive = req.IsActive;
    }

    private static CrewMemberDto ToDto(CrewMember c, DateOnly today) => new()
    {
        Id = c.Id,
        AircraftId = c.AircraftId,
        AircraftModel = c.Aircraft?.Model ?? "",
        AircraftRegistration = c.Aircraft?.RegistrationNo ?? "",
        Name = c.Name,
        Role = c.Role,
        LicenseNo = c.LicenseNo,
        LicenseExpiry = c.LicenseExpiry,
        LicenseValid = AircraftRules.LicenseValid(c, today),
        PhoneNo = c.PhoneNo,
        IsActive = c.IsActive,
        CreatedAt = c.CreatedAt,
    };
}
