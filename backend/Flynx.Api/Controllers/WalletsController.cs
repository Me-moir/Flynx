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

/// <summary>TOPUP_WALLETS module (FR-24..FR-26). Top-ups themselves go through POST /api/payments/checkout.</summary>
[Route("api/wallets")]
[Authorize]
public class WalletsController(AppDbContext db, WalletService wallets, AuditService audit) : ApiControllerBase
{
    [HttpGet("mine")]
    [Authorize(Roles = Roles.Customer)]
    public async Task<ActionResult<WalletDto>> Mine([FromQuery] int take = 50, CancellationToken ct = default)
    {
        var wallet = await wallets.GetOrCreateAsync(CurrentUserId, ct);
        return await LoadAsync(wallet.Id, take, ct);
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<PagedResult<AdminWalletDto>>> List(
        [FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        var query = db.TopupWallets.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            query = query.Where(w => EF.Functions.ILike(w.User.FirstName + " " + w.User.LastName, term) ||
                                     EF.Functions.ILike(w.User.Email, term));
        }
        return await query.OrderByDescending(w => w.Balance)
            .Select(w => new AdminWalletDto
            {
                Id = w.Id,
                UserId = w.UserId,
                CustomerName = w.User.FirstName + " " + w.User.LastName,
                Email = w.User.Email,
                Balance = w.Balance,
                Currency = w.Currency,
                TransactionCount = w.Transactions.Count,
                UpdatedAt = w.UpdatedAt,
            })
            .ToPagedAsync(page, pageSize, ct);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public Task<WalletDto> Get(Guid id, [FromQuery] int take = 100, CancellationToken ct = default) => LoadAsync(id, take, ct);

    /// <summary>Manual correction by an admin (e.g. goodwill credit). Writes an ADJUSTMENT transaction.</summary>
    [HttpPost("{id:guid}/adjust")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<WalletDto> Adjust(Guid id, WalletAdjustRequest req, CancellationToken ct)
    {
        var wallet = await db.TopupWallets.AsNoTracking().FirstOrDefaultAsync(w => w.Id == id, ct)
                     ?? throw new NotFoundException("Wallet not found.");
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await wallets.ApplyAsync(wallet.UserId, Math.Round(req.Amount!.Value, 2), WalletTransactionType.Adjustment,
            $"Adjustment by FLYNX: {req.Reason!.Trim()}", ct: ct);
        audit.Log("WALLET_ADJUSTED", nameof(TopupWallet), id, new { req.Amount, req.Reason });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await LoadAsync(id, 100, ct);
    }

    private async Task<WalletDto> LoadAsync(Guid walletId, int take, CancellationToken ct)
    {
        var wallet = await db.TopupWallets.AsNoTracking().FirstOrDefaultAsync(w => w.Id == walletId, ct)
                     ?? throw new NotFoundException("Wallet not found.");
        var transactions = await db.WalletTransactions.AsNoTracking()
            .Where(t => t.WalletId == walletId)
            .OrderByDescending(t => t.CreatedAt)
            .Take(Math.Clamp(take, 1, 500))
            .Select(t => new WalletTransactionDto
            {
                Id = t.Id,
                Type = t.Type,
                Amount = t.Amount,
                BalanceAfter = t.BalanceAfter,
                Description = t.Description,
                PaymentId = t.PaymentId,
                ReservationId = t.ReservationId,
                BookingRef = t.Reservation != null ? t.Reservation.BookingRef : null,
                CreatedAt = t.CreatedAt,
            })
            .ToListAsync(ct);
        return new WalletDto
        {
            Id = wallet.Id,
            UserId = wallet.UserId,
            Balance = wallet.Balance,
            Currency = wallet.Currency,
            UpdatedAt = wallet.UpdatedAt,
            Transactions = transactions,
        };
    }
}
