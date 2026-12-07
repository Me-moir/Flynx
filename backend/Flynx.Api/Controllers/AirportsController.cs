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

/// <summary>AIRPORTS module: airports and heliports used as departure and arrival points (FR-15).</summary>
[Route("api/airports")]
public class AirportsController(AppDbContext db, AuditService audit) : ApiControllerBase
{
    /// <summary>Public list for search forms. Admins can include inactive airports.</summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<AirportDto>>> List(
        [FromQuery] string? search, [FromQuery] AirportType? type, [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var query = db.Airports.AsNoTracking().AsQueryable();
        if (!(includeInactive && IsAdmin)) query = query.Where(a => a.IsActive);
        if (type is not null) query = query.Where(a => a.Type == type);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(a => EF.Functions.ILike(a.Code, term) || EF.Functions.ILike(a.Name, term) ||
                                     EF.Functions.ILike(a.City, term));
        }
        return await query.OrderBy(a => a.Country == "Philippines" ? 0 : 1).ThenBy(a => a.City).ThenBy(a => a.Name)
            .Select(Projection).ToListAsync(ct);
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<AirportDto>> Get(Guid id, CancellationToken ct) => await LoadAsync(id, ct);

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AirportDto>> Create(AirportUpsertRequest req, CancellationToken ct)
    {
        var code = req.Code!.Trim().ToUpperInvariant();
        if (await db.Airports.AnyAsync(a => a.Code == code, ct))
            throw new FieldValidationException("code", $"An airport with code {code} already exists.");
        var airport = new Airport { Id = Guid.NewGuid() };
        Apply(airport, req, code);
        db.Airports.Add(airport);
        audit.Log("AIRPORT_CREATED", nameof(Airport), airport.Id, new { airport.Code, airport.Name });
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = airport.Id }, await LoadAsync(airport.Id, ct));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AirportDto>> Update(Guid id, AirportUpsertRequest req, CancellationToken ct)
    {
        var airport = await db.Airports.FirstOrDefaultAsync(a => a.Id == id, ct) ?? throw new NotFoundException("Airport not found.");
        var code = req.Code!.Trim().ToUpperInvariant();
        if (await db.Airports.AnyAsync(a => a.Id != id && a.Code == code, ct))
            throw new FieldValidationException("code", $"An airport with code {code} already exists.");
        if (airport.Type == AirportType.Airport && req.Type == AirportType.Heliport &&
            await db.Aircraft.AnyAsync(a => a.HomeAirportId == id && a.Category != AircraftCategory.Helicopter, ct))
            throw new FieldValidationException("type", "Fixed-wing aircraft are based here, so it cannot become a heliport.");
        Apply(airport, req, code);
        audit.Log("AIRPORT_UPDATED", nameof(Airport), airport.Id, new { airport.Code, airport.IsActive });
        await db.SaveChangesAsync(ct);
        return await LoadAsync(id, ct);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var airport = await db.Airports.FirstOrDefaultAsync(a => a.Id == id, ct) ?? throw new NotFoundException("Airport not found.");
        if (await db.Aircraft.AnyAsync(a => a.HomeAirportId == id, ct) ||
            await db.Reservations.AnyAsync(r => r.OriginAirportId == id || r.DestAirportId == id, ct))
            throw new ConflictException("This airport is used by aircraft or reservations. Mark it inactive instead.");
        db.Airports.Remove(airport);
        audit.Log("AIRPORT_DELETED", nameof(Airport), airport.Id, new { airport.Code });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static void Apply(Airport airport, AirportUpsertRequest req, string code)
    {
        airport.Code = code;
        airport.Name = req.Name!.Trim();
        airport.City = req.City!.Trim();
        airport.Country = req.Country!.Trim();
        airport.Type = req.Type!.Value;
        airport.Latitude = Math.Round(req.Latitude!.Value, 6);
        airport.Longitude = Math.Round(req.Longitude!.Value, 6);
        airport.IsActive = req.IsActive;
    }

    private async Task<AirportDto> LoadAsync(Guid id, CancellationToken ct) =>
        await db.Airports.AsNoTracking().Where(a => a.Id == id).Select(Projection).FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("Airport not found.");

    private static readonly System.Linq.Expressions.Expression<Func<Airport, AirportDto>> Projection = a => new AirportDto
    {
        Id = a.Id,
        Code = a.Code,
        Name = a.Name,
        City = a.City,
        Country = a.Country,
        Type = a.Type,
        Latitude = a.Latitude,
        Longitude = a.Longitude,
        IsActive = a.IsActive,
        BasedAircraftCount = a.BasedAircraft.Count,
        CreatedAt = a.CreatedAt,
    };
}
