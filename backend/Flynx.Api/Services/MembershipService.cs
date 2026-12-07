using Flynx.Api.Data;
using Flynx.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Services;

/// <summary>Subscription tiers (FR-27, FR-28): which tier applies to a customer right now.</summary>
public class MembershipService(AppDbContext db)
{
    /// <summary>The free tier (monthly fee 0) everyone falls back to.</summary>
    public Task<SubscriptionTier?> GetFreeTierAsync(CancellationToken ct = default) =>
        db.SubscriptionTiers.Where(t => t.IsActive && t.MonthlyFee == 0)
            .OrderBy(t => t.SortOrder).FirstOrDefaultAsync(ct);

    /// <summary>The tier whose discount and points multiplier apply now (paid tiers stop at expiry).</summary>
    public async Task<SubscriptionTier?> GetEffectiveTierAsync(User user, CancellationToken ct = default)
    {
        if (user.SubscriptionTierId is { } tierId &&
            (user.SubscriptionExpiresAt is null || user.SubscriptionExpiresAt > DateTime.UtcNow))
        {
            var tier = user.SubscriptionTier ?? await db.SubscriptionTiers.FindAsync([tierId], ct);
            if (tier is not null && (tier.IsActive || tier.MonthlyFee > 0)) return tier;
        }
        return await GetFreeTierAsync(ct);
    }

    /// <summary>Starts or extends a paid membership for one month after its fee is paid.</summary>
    public void Activate(User user, SubscriptionTier tier)
    {
        var now = DateTime.UtcNow;
        var start = user.SubscriptionTierId == tier.Id && user.SubscriptionExpiresAt > now
            ? user.SubscriptionExpiresAt.Value   // renewing the same tier: extend
            : now;                               // new or different tier: starts now
        user.SubscriptionTierId = tier.Id;
        user.SubscriptionTier = tier;
        user.SubscriptionExpiresAt = tier.MonthlyFee > 0 ? start.AddMonths(1) : null;
    }
}
