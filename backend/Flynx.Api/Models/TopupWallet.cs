using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// TOPUP_WALLETS — one stored-value wallet per customer (BR-05: at most one, never negative).
/// The history of every change is kept in WALLET_TRANSACTIONS.
/// </summary>
public class TopupWallet
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    [Range(0, 100_000_000), Precision(12, 2)]
    public decimal Balance { get; set; }

    [Required, MaxLength(3)]
    public string Currency { get; set; } = "PHP";

    public DateTime UpdatedAt { get; set; }

    public ICollection<WalletTransaction> Transactions { get; set; } = new List<WalletTransaction>();
}
