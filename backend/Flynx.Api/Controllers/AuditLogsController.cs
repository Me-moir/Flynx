using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Controllers;

/// <summary>AUDIT_LOGS (NFR security): read-only history of important actions.</summary>
[Route("api/audit-logs")]
[Authorize(Roles = Roles.Admin)]
public class AuditLogsController(AppDbContext db) : ApiControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> List(
        [FromQuery] string? search, [FromQuery] string? entityType, [FromQuery] string? action,
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
    {
        var query = db.AuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(entityType)) query = query.Where(a => a.EntityType == entityType);
        if (!string.IsNullOrWhiteSpace(action)) query = query.Where(a => a.Action == action);
        var (fromUtc, toUtc) = OpenRange(from, to);
        if (fromUtc is not null) query = query.Where(a => a.CreatedAt >= fromUtc);
        if (toUtc is not null) query = query.Where(a => a.CreatedAt < toUtc);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(a => EF.Functions.ILike(a.Action, term) ||
                                     (a.Details != null && EF.Functions.ILike(a.Details, term)) ||
                                     (a.EntityId != null && EF.Functions.ILike(a.EntityId, term)) ||
                                     (a.User != null && EF.Functions.ILike(a.User.Email, term)));
        }
        return await query.OrderByDescending(a => a.CreatedAt)
            .Select(a => new AuditLogDto
            {
                Id = a.Id,
                UserId = a.UserId,
                UserName = a.User != null ? a.User.FirstName + " " + a.User.LastName : "System",
                Action = a.Action,
                EntityType = a.EntityType,
                EntityId = a.EntityId,
                Details = a.Details,
                IpAddress = a.IpAddress,
                CreatedAt = a.CreatedAt,
            })
            .ToPagedAsync(page, pageSize, ct);
    }

    [HttpGet("entity-types")]
    public Task<List<string>> EntityTypes(CancellationToken ct) =>
        db.AuditLogs.Select(a => a.EntityType).Distinct().OrderBy(x => x).ToListAsync(ct);
}
