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

/// <summary>REWARD_RULES module: how points are earned and redeemed. Exactly one rule is active at a time.</summary>
[Route("api/reward-rules")]
[Authorize(Roles = Roles.Admin)]
public class RewardRulesController(AppDbContext db, AuditService audit) : ApiControllerBase
{
    [HttpGet("active")]
    [AllowAnonymous]
    public async Task<ActionResult<RewardRuleDto?>> Active(CancellationToken ct)
    {
        var rule = await db.RewardRules.AsNoTracking().FirstOrDefaultAsync(r => r.IsActive, ct);
        return rule is null ? NoContent() : ToDto(rule);
    }

    [HttpGet]
    public async Task<ActionResult<List<RewardRuleDto>>> List(CancellationToken ct) =>
        (await db.RewardRules.AsNoTracking().OrderByDescending(r => r.IsActive).ThenBy(r => r.Name).ToListAsync(ct))
        .Select(ToDto).ToList();

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<RewardRuleDto>> Get(Guid id, CancellationToken ct) =>
        ToDto(await db.RewardRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct)
              ?? throw new NotFoundException("Reward rule not found."));

    [HttpPost]
    public async Task<ActionResult<RewardRuleDto>> Create(RewardRuleUpsertRequest req, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var rule = new RewardRule { Id = Guid.NewGuid() };
        await ApplyAsync(rule, req, ct);
        db.RewardRules.Add(rule);
        audit.Log("REWARD_RULE_CREATED", nameof(RewardRule), rule.Id, new { rule.Name, rule.IsActive });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = rule.Id }, ToDto(rule));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<RewardRuleDto>> Update(Guid id, RewardRuleUpsertRequest req, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var rule = await db.RewardRules.FirstOrDefaultAsync(r => r.Id == id, ct) ?? throw new NotFoundException("Reward rule not found.");
        if (rule.IsActive && !req.IsActive)
            throw new FieldValidationException("isActive", "Activate another rule instead of switching this one off.");
        await ApplyAsync(rule, req, ct);
        audit.Log("REWARD_RULE_UPDATED", nameof(RewardRule), rule.Id, new { rule.Name, rule.IsActive });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ToDto(rule);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var rule = await db.RewardRules.FirstOrDefaultAsync(r => r.Id == id, ct) ?? throw new NotFoundException("Reward rule not found.");
        if (rule.IsActive) throw new ConflictException("The active rule cannot be deleted. Activate another rule first.");
        db.RewardRules.Remove(rule);
        audit.Log("REWARD_RULE_DELETED", nameof(RewardRule), rule.Id, new { rule.Name });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task ApplyAsync(RewardRule rule, RewardRuleUpsertRequest req, CancellationToken ct)
    {
        if (req.IsActive && !rule.IsActive)
        {
            // Only one active rule (also enforced by a unique index): switch the others off first.
            await db.RewardRules.Where(r => r.IsActive && r.Id != rule.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(r => r.IsActive, false).SetProperty(r => r.UpdatedAt, DateTime.UtcNow), ct);
        }
        rule.Name = req.Name!.Trim();
        rule.PointsPer100Php = req.PointsPer100Php!.Value;
        rule.PesoValuePerPoint = req.PesoValuePerPoint!.Value;
        rule.MinRedeemPoints = req.MinRedeemPoints!.Value;
        rule.MaxRedeemPercent = req.MaxRedeemPercent!.Value;
        rule.ExpiryMonths = req.ExpiryMonths!.Value;
        rule.IsActive = req.IsActive;
    }

    public static RewardRuleDto ToDto(RewardRule r) => new()
    {
        Id = r.Id,
        Name = r.Name,
        PointsPer100Php = r.PointsPer100Php,
        PesoValuePerPoint = r.PesoValuePerPoint,
        MinRedeemPoints = r.MinRedeemPoints,
        MaxRedeemPercent = r.MaxRedeemPercent,
        ExpiryMonths = r.ExpiryMonths,
        IsActive = r.IsActive,
        UpdatedAt = r.UpdatedAt,
    };
}
