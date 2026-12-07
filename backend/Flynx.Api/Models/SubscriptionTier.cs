using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>SUBSCRIPTION_TIERS — membership plans with a monthly fee, a fare discount and a points multiplier.</summary>
public class SubscriptionTier
{
    [Key]
    public Guid Id { get; set; }

    [Required, MaxLength(30)]
    public string Name { get; set; } = string.Empty;

    /// <summary>0 for the free tier.</summary>
    [Range(0, 100_000), Precision(10, 2)]
    public decimal MonthlyFee { get; set; }

    [Range(0, 50), Precision(5, 2)]
    public decimal DiscountPercent { get; set; }

    [Range(1, 5), Precision(3, 1)]
    public decimal PointsMultiplier { get; set; } = 1;

    [MaxLength(255)]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; }

    public ICollection<User> Users { get; set; } = new List<User>();
}
