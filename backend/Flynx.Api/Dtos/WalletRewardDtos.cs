using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;

namespace Flynx.Api.Dtos;

// ---------------- Wallet ----------------

public class WalletDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public decimal Balance { get; set; }
    public string Currency { get; set; } = "PHP";
    public DateTime UpdatedAt { get; set; }
    public List<WalletTransactionDto> Transactions { get; set; } = [];
}

public class WalletTransactionDto
{
    public Guid Id { get; set; }
    public WalletTransactionType Type { get; set; }
    public decimal Amount { get; set; }
    public decimal BalanceAfter { get; set; }
    public string Description { get; set; } = "";
    public Guid? PaymentId { get; set; }
    public Guid? ReservationId { get; set; }
    public string? BookingRef { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminWalletDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string CustomerName { get; set; } = "";
    public string Email { get; set; } = "";
    public decimal Balance { get; set; }
    public string Currency { get; set; } = "PHP";
    public int TransactionCount { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class WalletAdjustRequest : IValidatableObject
{
    [Required(ErrorMessage = "Amount is required.")]
    [Range(-1_000_000, 1_000_000, ErrorMessage = "Amount must be between -₱1,000,000 and ₱1,000,000.")]
    public decimal? Amount { get; set; }

    [Required(ErrorMessage = "Reason is required.")]
    [StringLength(255, MinimumLength = 3, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? Reason { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Amount == 0) yield return new ValidationResult("Amount cannot be zero.", ["amount"]);
    }
}

// ---------------- Subscription tiers ----------------

public class SubscriptionTierDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public decimal MonthlyFee { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal PointsMultiplier { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public int SortOrder { get; set; }
    public int MemberCount { get; set; }
}

public class TierUpsertRequest
{
    [Required(ErrorMessage = "Tier name is required.")]
    [StringLength(30, MinimumLength = 2, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? Name { get; set; }

    [Required(ErrorMessage = "Monthly fee is required (use 0 for a free tier).")]
    [Range(0, 100_000, ErrorMessage = "Monthly fee must be between ₱0 and ₱100,000.")]
    public decimal? MonthlyFee { get; set; }

    [Required(ErrorMessage = "Discount is required (use 0 for none).")]
    [Range(0, 50, ErrorMessage = "Discount must be between 0% and 50%.")]
    public decimal? DiscountPercent { get; set; }

    [Required(ErrorMessage = "Points multiplier is required.")]
    [Range(1, 5, ErrorMessage = "Points multiplier must be between 1.0× and 5.0×.")]
    public decimal? PointsMultiplier { get; set; }

    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    [Range(0, 100, ErrorMessage = "Sort order must be between 0 and 100.")]
    public int SortOrder { get; set; }
}

public class MySubscriptionDto
{
    public TierSummaryDto? CurrentTier { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool IsPaidTierActive { get; set; }
    public List<SubscriptionTierDto> AvailableTiers { get; set; } = [];
}

// ---------------- Rewards ----------------

public class RewardDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string CustomerName { get; set; } = "";
    public Guid? ReservationId { get; set; }
    public string? BookingRef { get; set; }
    public int Points { get; set; }
    public RewardType Type { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
}

public class RewardSummaryDto
{
    public int Balance { get; set; }
    public decimal PesoValue { get; set; }
    public int ExpiringIn30Days { get; set; }
    public int LifetimeEarned { get; set; }
    public RewardRuleDto? Rule { get; set; }
    public TierSummaryDto? Tier { get; set; }
    public List<RewardDto> Entries { get; set; } = [];
}

public class RedeemPointsRequest
{
    [Required(ErrorMessage = "Enter the number of points.")]
    [Range(1, 10_000_000, ErrorMessage = "Enter at least 1 point.")]
    public int? Points { get; set; }
}

public class AdminRewardCreateRequest : IValidatableObject
{
    [Required(ErrorMessage = "Choose a customer.")]
    public Guid? UserId { get; set; }

    [Required(ErrorMessage = "Points are required.")]
    [Range(-1_000_000, 1_000_000, ErrorMessage = "Points must be between -1,000,000 and 1,000,000.")]
    public int? Points { get; set; }

    [Required(ErrorMessage = "Choose bonus or adjustment.")]
    public RewardType? Type { get; set; }

    [Required(ErrorMessage = "Description is required.")]
    [StringLength(255, MinimumLength = 3, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? Description { get; set; }

    public DateTimeOffset? ExpiresAt { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Type is not (RewardType.Bonus or RewardType.Adjustment))
            yield return new ValidationResult("Admins can only add bonus or adjustment entries.", ["type"]);
        if (Points == 0)
            yield return new ValidationResult("Points cannot be zero.", ["points"]);
        if (Type == RewardType.Bonus && Points < 0)
            yield return new ValidationResult("A bonus must be positive. Use an adjustment to deduct points.", ["points"]);
    }
}

public class RewardRuleDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public decimal PointsPer100Php { get; set; }
    public decimal PesoValuePerPoint { get; set; }
    public int MinRedeemPoints { get; set; }
    public decimal MaxRedeemPercent { get; set; }
    public int ExpiryMonths { get; set; }
    public bool IsActive { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class RewardRuleUpsertRequest
{
    [Required(ErrorMessage = "Rule name is required.")]
    [StringLength(60, MinimumLength = 3, ErrorMessage = "Must be {2}–{1} characters.")]
    public string? Name { get; set; }

    [Required(ErrorMessage = "Points per ₱100 is required.")]
    [Range(0, 100, ErrorMessage = "Points per ₱100 must be between 0 and 100.")]
    public decimal? PointsPer100Php { get; set; }

    [Required(ErrorMessage = "Peso value per point is required.")]
    [Range(0.01, 100, ErrorMessage = "Peso value per point must be between ₱0.01 and ₱100.")]
    public decimal? PesoValuePerPoint { get; set; }

    [Required(ErrorMessage = "Minimum points to redeem is required.")]
    [Range(0, 1_000_000, ErrorMessage = "Minimum points must be between 0 and 1,000,000.")]
    public int? MinRedeemPoints { get; set; }

    [Required(ErrorMessage = "Maximum redeemable share is required.")]
    [Range(0, 100, ErrorMessage = "Must be between 0% and 100%.")]
    public decimal? MaxRedeemPercent { get; set; }

    [Required(ErrorMessage = "Expiry is required (0 = never).")]
    [Range(0, 120, ErrorMessage = "Expiry must be 0–120 months.")]
    public int? ExpiryMonths { get; set; }

    public bool IsActive { get; set; }
}
