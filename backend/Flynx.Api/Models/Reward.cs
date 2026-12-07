using System.ComponentModel.DataAnnotations;

namespace Flynx.Api.Models;

/// <summary>
/// REWARDS — points ledger. A customer's balance is the sum of Points (BR-06):
/// EARNED/BONUS are positive, REDEEMED/EXPIRED are negative, ADJUSTMENT can be either.
/// </summary>
public class Reward
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid? ReservationId { get; set; }
    public Reservation? Reservation { get; set; }

    public int Points { get; set; }

    [Required]
    public RewardType Type { get; set; }

    [MaxLength(255)]
    public string? Description { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? ExpiresAt { get; set; }
}
