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

/// <summary>SUBSCRIPTION_TIERS module: membership levels with booking discounts and point multipliers (FR-18, FR-27, FR-28).</summary>
[Route("api/subscription-tiers")]
public class SubscriptionTiersController(AppDbContext db, MembershipService membership, AuditService audit) : ApiControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<SubscriptionTierDto>>> List([FromQuery] bool includeInactive = false, CancellationToken ct = default)
    {
        var query = db.SubscriptionTiers.AsNoTracking().AsQueryable();
        if (!(includeInactive && IsAdmin)) query = query.Where(t => t.IsActive);
        var now = DateTime.UtcNow;
        return await query.OrderBy(t => t.SortOrder).ThenBy(t => t.MonthlyFee)
            .Select(t => new SubscriptionTierDto
            {
                Id = t.Id,
                Name = t.Name,
                MonthlyFee = t.MonthlyFee,
                DiscountPercent = t.DiscountPercent,
                PointsMultiplier = t.PointsMultiplier,
                Description = t.Description,
                IsActive = t.IsActive,
                SortOrder = t.SortOrder,
                MemberCount = t.Users.Count(u => u.SubscriptionExpiresAt == null || u.SubscriptionExpiresAt > now),
            })
            .ToListAsync(ct);
    }

    [HttpGet("mine")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<MySubscriptionDto>> Mine(CancellationToken ct)
    {
        var user = await db.Users.Include(u => u.SubscriptionTier).FirstAsync(u => u.Id == CurrentUserId, ct);
        var tier = await membership.GetEffectiveTierAsync(user, ct);
        var tiers = (await List(false, ct)).Value ?? [];
        return new MySubscriptionDto
        {
            CurrentTier = tier is null ? null : Map.Tier(tier),
            ExpiresAt = tier?.MonthlyFee > 0 ? user.SubscriptionExpiresAt : null,
            IsPaidTierActive = tier?.MonthlyFee > 0,
            AvailableTiers = tiers,
        };
    }

    /// <summary>Switch to a free tier. Paid tiers are bought through checkout (purpose SUBSCRIPTION).</summary>
    [HttpPost("{id:guid}/subscribe")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<MySubscriptionDto>> Subscribe(Guid id, CancellationToken ct)
    {
        var tier = await db.SubscriptionTiers.FirstOrDefaultAsync(t => t.Id == id && t.IsActive, ct)
                   ?? throw new NotFoundException("Membership tier not found.");
        if (tier.MonthlyFee > 0)
            throw new AppException($"{tier.Name} costs ₱{tier.MonthlyFee:N2} a month. Pay for it at checkout.");
        var user = await db.Users.FirstAsync(u => u.Id == CurrentUserId, ct);
        membership.Activate(user, tier);
        audit.Log("SUBSCRIPTION_CHANGED", nameof(User), user.Id, new { Tier = tier.Name });
        await db.SaveChangesAsync(ct);
        return await Mine(ct);
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<SubscriptionTierDto>> Get(Guid id, CancellationToken ct)
    {
        var all = (await List(true, ct)).Value ?? [];
        return all.FirstOrDefault(t => t.Id == id) ?? throw new NotFoundException("Membership tier not found.");
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<SubscriptionTierDto>> Create(TierUpsertRequest req, CancellationToken ct)
    {
        var name = req.Name!.Trim();
        if (await db.SubscriptionTiers.AnyAsync(t => t.Name.ToLower() == name.ToLower(), ct))
            throw new FieldValidationException("name", "A tier with this name already exists.");
        var tier = new SubscriptionTier { Id = Guid.NewGuid() };
        Apply(tier, req);
        db.SubscriptionTiers.Add(tier);
        audit.Log("TIER_CREATED", nameof(SubscriptionTier), tier.Id, new { tier.Name, tier.MonthlyFee });
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = tier.Id }, (await Get(tier.Id, ct)).Value);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<SubscriptionTierDto>> Update(Guid id, TierUpsertRequest req, CancellationToken ct)
    {
        var tier = await db.SubscriptionTiers.FirstOrDefaultAsync(t => t.Id == id, ct)
                   ?? throw new NotFoundException("Membership tier not found.");
        var name = req.Name!.Trim();
        if (await db.SubscriptionTiers.AnyAsync(t => t.Id != id && t.Name.ToLower() == name.ToLower(), ct))
            throw new FieldValidationException("name", "A tier with this name already exists.");
        var losesFreeTier = tier.MonthlyFee == 0 && tier.IsActive && (req.MonthlyFee > 0 || !req.IsActive);
        if (losesFreeTier && !await db.SubscriptionTiers.AnyAsync(t => t.Id != id && t.IsActive && t.MonthlyFee == 0, ct))
            throw new FieldValidationException(req.MonthlyFee > 0 ? "monthlyFee" : "isActive", "Keep at least one free tier for new customers.");
        Apply(tier, req);
        audit.Log("TIER_UPDATED", nameof(SubscriptionTier), tier.Id, new { tier.Name, tier.MonthlyFee, tier.IsActive });
        await db.SaveChangesAsync(ct);
        return (await Get(id, ct)).Value!;
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var tier = await db.SubscriptionTiers.FirstOrDefaultAsync(t => t.Id == id, ct)
                   ?? throw new NotFoundException("Membership tier not found.");
        if (await db.Users.AnyAsync(u => u.SubscriptionTierId == id, ct))
            throw new ConflictException("Customers are on this tier. Mark it inactive instead.");
        if (tier.MonthlyFee == 0 && !await db.SubscriptionTiers.AnyAsync(t => t.Id != id && t.IsActive && t.MonthlyFee == 0, ct))
            throw new ConflictException("Keep at least one free tier for new customers.");
        db.SubscriptionTiers.Remove(tier);
        audit.Log("TIER_DELETED", nameof(SubscriptionTier), tier.Id, new { tier.Name });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static void Apply(SubscriptionTier tier, TierUpsertRequest req)
    {
        tier.Name = req.Name!.Trim();
        tier.MonthlyFee = Math.Round(req.MonthlyFee!.Value, 2);
        tier.DiscountPercent = Math.Round(req.DiscountPercent!.Value, 2);
        tier.PointsMultiplier = Math.Round(req.PointsMultiplier!.Value, 1);
        tier.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        tier.IsActive = req.IsActive;
        tier.SortOrder = req.SortOrder;
    }
}
