using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Services;

/// <summary>Top-up wallet (FR-24..FR-26, FR-39, BR-05). Every balance change writes a WALLET_TRANSACTIONS row.</summary>
public class WalletService(AppDbContext db)
{
    public async Task<TopupWallet> GetOrCreateAsync(Guid userId, CancellationToken ct = default)
    {
        var wallet = await db.TopupWallets.FirstOrDefaultAsync(w => w.UserId == userId, ct);
        if (wallet is not null) return wallet;

        wallet = new TopupWallet { Id = Guid.NewGuid(), UserId = userId, Balance = 0, Currency = "PHP" };
        db.TopupWallets.Add(wallet);
        await db.SaveChangesAsync(ct);
        return wallet;
    }

    /// <summary>
    /// Adds (positive) or deducts (negative) money. Must run inside a database transaction:
    /// the wallet row is locked first so two payments can never spend the same peso twice,
    /// and the balance can never go below zero.
    /// </summary>
    public async Task<WalletTransaction> ApplyAsync(Guid userId, decimal amount, WalletTransactionType type,
        string description, Guid? paymentId = null, Guid? reservationId = null, CancellationToken ct = default)
    {
        if (db.Database.CurrentTransaction is null)
            throw new InvalidOperationException("Wallet changes must run inside a transaction.");

        var wallet = await GetOrCreateAsync(userId, ct);
        await db.LockRowAsync(LockableTable.TopupWallets, wallet.Id, ct);
        await db.Entry(wallet).ReloadAsync(ct);

        var newBalance = wallet.Balance + amount;
        if (newBalance < 0)
            throw new AppException($"Insufficient wallet balance. Available: ₱{wallet.Balance:N2}, needed: ₱{-amount:N2}.",
                StatusCodes.Status400BadRequest, "Insufficient balance");

        wallet.Balance = newBalance;
        var transaction = new WalletTransaction
        {
            Id = Guid.NewGuid(),
            WalletId = wallet.Id,
            Type = type,
            Amount = amount,
            BalanceAfter = newBalance,
            PaymentId = paymentId,
            ReservationId = reservationId,
            Description = description.Length > 255 ? description[..255] : description,
        };
        db.WalletTransactions.Add(transaction);
        await db.SaveChangesAsync(ct);
        return transaction;
    }
}
