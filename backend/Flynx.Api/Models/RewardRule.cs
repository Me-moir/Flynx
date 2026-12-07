using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// REWARD_RULES — how points are earned and redeemed (FR-18). Exactly one rule is active at a time.
/// Earned points = floor(total / 100 × PointsPer100Php × tier multiplier).
/// </summary>
public class RewardRule
{
    [Key]
    public Guid Id { get; set; }

    [Required, MaxLength(60)]
    public string Name { get; set; } = string.Empty;

    [Range(0, 100), Precision(6, 2)]
    public decimal PointsPer100Php { get; set; } = 1;

    /// <summary>Peso value of one point when redeemed.</summary>
    [Range(0.01, 100), Precision(6, 2)]
    public decimal PesoValuePerPoint { get; set; } = 1;

    [Range(0, 1_000_000)]
    public int MinRedeemPoints { get; set; }

    /// <summary>Maximum share of a fare that can be paid with points.</summary>
    [Range(0, 100), Precision(5, 2)]
    public decimal MaxRedeemPercent { get; set; } = 50;

    /// <summary>Months until earned points expire; 0 = never.</summary>
    [Range(0, 120)]
    public int ExpiryMonths { get; set; } = 12;

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
