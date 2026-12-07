using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// WALLET_TRANSACTIONS — ledger of every wallet balance change (top-up, payment, refund,
/// subscription, reward conversion, admin adjustment). Fills the "no wallet history" gap.
/// </summary>
public class WalletTransaction
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid WalletId { get; set; }
    public TopupWallet Wallet { get; set; } = null!;

    [Required]
    public WalletTransactionType Type { get; set; }

    /// <summary>Positive = money in, negative = money out.</summary>
    [Precision(12, 2)]
    public decimal Amount { get; set; }

    [Precision(12, 2)]
    public decimal BalanceAfter { get; set; }

    public Guid? PaymentId { get; set; }
    public Payment? Payment { get; set; }

    public Guid? ReservationId { get; set; }
    public Reservation? Reservation { get; set; }

    [Required, MaxLength(255)]
    public string Description { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}
