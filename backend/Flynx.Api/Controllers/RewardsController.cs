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

/// <summary>REWARDS module: the points ledger (FR-29..FR-31).</summary>
[Route("api/rewards")]
[Authorize]
public class RewardsController(
    AppDbContext db,
    RewardService rewards,
    WalletService wallets,
    MembershipService membership,
    AuditService audit) : ApiControllerBase
{
    [HttpGet("mine")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<RewardSummaryDto>> Mine(CancellationToken ct)
    {
        var userId = CurrentUserId;
        var balance = await rewards.GetBalanceAsync(userId, ct); // also writes off expired points
        var rule = await rewards.GetActiveRuleAsync(ct);
        var user = await db.Users.Include(u => u.SubscriptionTier).FirstAsync(u => u.Id == userId, ct);
        var tier = await membership.GetEffectiveTierAsync(user, ct);
        var entries = await db.Rewards.AsNoTracking().Include(r => r.Reservation)
            .Where(r => r.UserId == userId).OrderByDescending(r => r.CreatedAt).Take(200).ToListAsync(ct);

        var now = DateTime.UtcNow;
        var expiringSoon = entries.Where(r => r.Type is RewardType.Earned or RewardType.Bonus &&
                                              r.ExpiresAt > now && r.ExpiresAt <= now.AddDays(30)).Sum(r => r.Points);
        return new RewardSummaryDto
        {
            Balance = balance,
            PesoValue = rule is null ? 0 : Math.Round(balance * rule.PesoValuePerPoint, 2),
            ExpiringIn30Days = Math.Min(expiringSoon, balance),
            LifetimeEarned = entries.Where(r => r.Type is RewardType.Earned or RewardType.Bonus).Sum(r => r.Points),
            Rule = rule is null ? null : RewardRulesController.ToDto(rule),
            Tier = tier is null ? null : Map.Tier(tier),
            Entries = entries.Select(r => ToDto(r, user.FullName)).ToList(),
        };
    }

    /// <summary>FR-30: turn points into wallet credit (1 point = ₱1 under the standard rule).</summary>
    [HttpPost("redeem")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<RewardSummaryDto>> Redeem(RedeemPointsRequest req, CancellationToken ct)
    {
        var userId = CurrentUserId;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.LockRowAsync(LockableTable.Users, userId, ct);
        var (points, value) = await rewards.RedeemToWalletAsync(userId, req.Points!.Value, wallets, ct);
        audit.Log("POINTS_REDEEMED", nameof(Reward), userId, new { points, value });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await Mine(ct);
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PagedResult<RewardDto>>> List(
        [FromQuery] Guid? userId, [FromQuery] RewardType? type, [FromQuery] string? search,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 30, CancellationToken ct = default)
    {
        var query = db.Rewards.AsNoTracking().Include(r => r.User).Include(r => r.Reservation).AsQueryable();
        if (userId is not null) query = query.Where(r => r.UserId == userId);
        if (type is not null) query = query.Where(r => r.Type == type);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(r => EF.Functions.ILike(r.User.FirstName + " " + r.User.LastName, term) ||
                                     EF.Functions.ILike(r.User.Email, term) ||
                                     (r.Description != null && EF.Functions.ILike(r.Description, term)) ||
                                     (r.Reservation != null && EF.Functions.ILike(r.Reservation.BookingRef, term)));
        }
        return (await query.OrderByDescending(r => r.CreatedAt).ToPagedAsync(page, pageSize, ct)).Map(r => ToDto(r));
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<RewardDto>> Get(Guid id, CancellationToken ct)
    {
        var reward = await db.Rewards.AsNoTracking().Include(r => r.User).Include(r => r.Reservation)
                         .FirstOrDefaultAsync(r => r.Id == id, ct)
                     ?? throw new NotFoundException("Reward entry not found.");
        return ToDto(reward);
    }

    /// <summary>Admin bonus (e.g. promo) or manual adjustment of a customer's points.</summary>
    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<RewardDto>> Create(AdminRewardCreateRequest req, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == req.UserId && u.Role == UserRole.Customer, ct)
                   ?? throw new FieldValidationException("userId", "Choose a customer.");
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.LockRowAsync(LockableTable.Users, user.Id, ct);
        if (req.Points < 0)
        {
            var balance = await rewards.GetBalanceAsync(user.Id, ct);
            if (balance + req.Points < 0)
                throw new FieldValidationException("points", $"The customer only has {balance:N0} points.");
        }
        if (req.ExpiresAt is { } exp && exp <= DateTimeOffset.UtcNow)
            throw new FieldValidationException("expiresAt", "Expiry must be in the future.");
        var rule = await rewards.GetActiveRuleAsync(ct);
        var reward = new Reward
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            Points = req.Points!.Value,
            Type = req.Type!.Value,
            Description = req.Description!.Trim(),
            ExpiresAt = req.ExpiresAt?.UtcDateTime ??
                        (req.Type == RewardType.Bonus && rule is { ExpiryMonths: > 0 } ? DateTime.UtcNow.AddMonths(rule.ExpiryMonths) : null),
        };
        db.Rewards.Add(reward);
        audit.Log("REWARD_CREATED", nameof(Reward), reward.Id, new { reward.UserId, reward.Points, Type = reward.Type });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = reward.Id }, (await Get(reward.Id, ct)).Value);
    }

    /// <summary>Only admin-made BONUS/ADJUSTMENT entries can be removed; earned/redeemed history is permanent.</summary>
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var reward = await db.Rewards.FirstOrDefaultAsync(r => r.Id == id, ct) ?? throw new NotFoundException("Reward entry not found.");
        if (reward.Type is not (RewardType.Bonus or RewardType.Adjustment) || reward.ReservationId is not null)
            throw new ConflictException("Only manual bonus or adjustment entries can be deleted.");
        if (reward.Points > 0 && await rewards.GetBalanceAsync(reward.UserId, ct) < reward.Points)
            throw new ConflictException("The customer has already used these points.");
        db.Rewards.Remove(reward);
        audit.Log("REWARD_DELETED", nameof(Reward), reward.Id, new { reward.UserId, reward.Points });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static RewardDto ToDto(Reward r, string? customerName = null) => new()
    {
        Id = r.Id,
        UserId = r.UserId,
        CustomerName = r.User?.FullName ?? customerName ?? "",
        ReservationId = r.ReservationId,
        BookingRef = r.Reservation?.BookingRef,
        Points = r.Points,
        Type = r.Type,
        Description = r.Description,
        CreatedAt = r.CreatedAt,
        ExpiresAt = r.ExpiresAt,
    };
}
