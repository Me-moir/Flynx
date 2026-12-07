using System.Text.Json;
using System.Text.Json.Serialization;
using Flynx.Api.Auth;
using Flynx.Api.Data;
using Flynx.Api.Models;

namespace Flynx.Api.Services;

/// <summary>
/// Records important actions in AUDIT_LOGS. The entry is added to the current unit of work,
/// so it is saved in the same transaction as the change it describes.
/// </summary>
public class AuditService(AppDbContext db, IHttpContextAccessor httpContextAccessor)
{
    /// <summary>Enums are written the same way the API returns them (CABIN_CREW, not CabinCrew).</summary>
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseUpper) },
    };

    public void Log(string action, string entityType, object? entityId = null, object? details = null)
    {
        var http = httpContextAccessor.HttpContext;
        db.AuditLogs.Add(new AuditLog
        {
            UserId = http?.User.AppUserId(),
            Action = action,
            EntityType = entityType,
            EntityId = entityId?.ToString(),
            Details = details switch
            {
                null => null,
                string s => s,
                _ => JsonSerializer.Serialize(details, JsonOptions),
            },
            IpAddress = http?.Connection.RemoteIpAddress?.ToString(),
        });
    }
}
