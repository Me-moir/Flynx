using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Services;

/// <summary>
/// Reward points ledger (FR-29..FR-31, BR-06). The balance is always the SUM of the ledger;
/// expired points are written as EXPIRED entries so the history stays complete.
/// </summary>
public class RewardService(AppDbContext db)
{
    public Task<RewardRule?> GetActiveRuleAsync(CancellationToken ct = default) =>
        db.RewardRules.AsNoTracking().FirstOrDefaultAsync(r => r.IsActive, ct);

    public async Task<int> GetBalanceAsync(Guid userId, CancellationToken ct = default)
    {
        await ExpirePointsAsync(userId, ct);
        return await db.Rewards.Where(r => r.UserId == userId).SumAsync(r => r.Points, ct);
    }

    /// <summary>
    /// Oldest points are used first. Points that passed their expiry date and were not used
    /// by redemptions are written off with one EXPIRED entry.
    /// </summary>
    public async Task ExpirePointsAsync(Guid userId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var rows = await db.Rewards.AsNoTracking().Where(r => r.UserId == userId)
            .Select(r => new { r.Points, r.Type, r.ExpiresAt }).ToListAsync(ct);

        var expiredEarned = rows
            .Where(r => r.Type is RewardType.Earned or RewardType.Bonus && r.ExpiresAt is not null && r.ExpiresAt <= now)
            .Sum(r => r.Points);
        if (expiredEarned <= 0) return;

        var used = Math.Max(0, -rows.Where(r => r.Type is RewardType.Redeemed or RewardType.Adjustment).Sum(r => r.Points));
        var alreadyExpired = -rows.Where(r => r.Type == RewardType.Expired).Sum(r => r.Points);
        var balance = rows.Sum(r => r.Points);

        var toExpire = Math.Min(Math.Max(0, expiredEarned - used) - alreadyExpired, balance);
        if (toExpire <= 0) return;

        db.Rewards.Add(new Reward
        {
            UserId = userId,
            Points = -toExpire,
            Type = RewardType.Expired,
            Description = "Points reached their expiry date",
        });
        await db.SaveChangesAsync(ct);
    }

    /// <summary>FR-29: award points for a completed reservation, scaled by the tier multiplier.</summary>
    public async Task<int> AwardForCompletionAsync(Reservation reservation, SubscriptionTier? tier, CancellationToken ct = default)
    {
        var rule = await GetActiveRuleAsync(ct);
        if (rule is null) return 0;
        if (await db.Rewards.AnyAsync(r => r.ReservationId == reservation.Id && r.Type == RewardType.Earned, ct)) return 0;

        var multiplier = tier?.PointsMultiplier ?? 1m;
        var points = (int)Math.Floor(reservation.TotalAmount / 100m * rule.PointsPer100Php * multiplier);
        if (points <= 0) return 0;

        db.Rewards.Add(new Reward
        {
            UserId = reservation.UserId,
            ReservationId = reservation.Id,
            Points = points,
            Type = RewardType.Earned,
            Description = $"Completed flight {reservation.BookingRef} ({multiplier:0.#}× {tier?.Name ?? "Basic"})",
            ExpiresAt = rule.ExpiryMonths > 0 ? DateTime.UtcNow.AddMonths(rule.ExpiryMonths) : null,
        });
        return points;
    }

    /// <summary>FR-30: convert points into wallet credit. Must run inside a transaction.</summary>
    public async Task<(int Points, decimal Value)> RedeemToWalletAsync(Guid userId, int points, WalletService wallets, CancellationToken ct = default)
    {
        var rule = await GetActiveRuleAsync(ct) ?? throw new AppException("Rewards are not available right now.");
        var balance = await GetBalanceAsync(userId, ct);
        if (points < rule.MinRedeemPoints)
            throw new FieldValidationException("points", $"Redeem at least {rule.MinRedeemPoints:N0} points at a time.");
        if (points > balance)
            throw new FieldValidationException("points", $"You only have {balance:N0} points.");

        var value = Math.Round(points * rule.PesoValuePerPoint, 2);
        db.Rewards.Add(new Reward
        {
            UserId = userId,
            Points = -points,
            Type = RewardType.Redeemed,
            Description = $"Converted to ₱{value:N2} wallet credit",
        });
        await wallets.ApplyAsync(userId, value, WalletTransactionType.Reward,
            $"{points:N0} reward points converted to wallet credit", ct: ct);
        return (points, value);
    }
}
