using System.ComponentModel.DataAnnotations;

namespace Flynx.Api.Models;

/// <summary>AUDIT_LOGS — who did what and when (non-functional requirement: auditability).</summary>
public class AuditLog
{
    [Key]
    public Guid Id { get; set; }

    public Guid? UserId { get; set; }
    public User? User { get; set; }

    [Required, MaxLength(60)]
    public string Action { get; set; } = string.Empty;

    [Required, MaxLength(40)]
    public string EntityType { get; set; } = string.Empty;

    [MaxLength(64)]
    public string? EntityId { get; set; }

    public string? Details { get; set; }

    [MaxLength(45)]
    public string? IpAddress { get; set; }

    public DateTime CreatedAt { get; set; }
}
