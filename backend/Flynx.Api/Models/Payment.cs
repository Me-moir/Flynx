using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Models;

/// <summary>
/// PAYMENTS — every payment attempt through the payment gateway or the FLYNX wallet (FR-20).
/// A reservation can have several attempts, e.g. a retry after a failed card (BR-04).
/// Also records wallet top-ups and subscription fees, so ReservationId is optional
/// (required only when Purpose = RESERVATION). Card numbers are never stored — only a masked label.
/// </summary>
public class Payment
{
    [Key]
    public Guid Id { get; set; }

    /// <summary>Customer who paid.</summary>
    [Required]
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid? ReservationId { get; set; }
    public Reservation? Reservation { get; set; }

    [Required]
    public PaymentPurpose Purpose { get; set; } = PaymentPurpose.Reservation;

    [Required]
    public PaymentMethod Method { get; set; }

    /// <summary>Masked description, e.g. "VISA •••• 4242" or "GCash 0917•••4567".</summary>
    [MaxLength(60)]
    public string? MethodDetail { get; set; }

    [Range(0.01, 100_000_000), Precision(12, 2)]
    public decimal Amount { get; set; }

    [Required, MaxLength(3)]
    public string Currency { get; set; } = "PHP";

    [Required]
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;

    /// <summary>Transaction id returned by the gateway.</summary>
    [MaxLength(40)]
    public string? GatewayRef { get; set; }

    [MaxLength(255)]
    public string? FailureReason { get; set; }

    [Precision(12, 2)]
    public decimal? RefundAmount { get; set; }

    public DateTime? RefundedAt { get; set; }

    [MaxLength(255)]
    public string? Description { get; set; }

    public DateTime CreatedAt { get; set; }

    /// <summary>Time the payment succeeded; empty until paid.</summary>
    public DateTime? PaidAt { get; set; }
}
