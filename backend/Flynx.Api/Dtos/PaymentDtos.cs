using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;
using Flynx.Api.Validation;

namespace Flynx.Api.Dtos;

/// <summary>
/// Pay through the (sandbox) payment gateway or the FLYNX wallet (FR-19, FR-25, FR-26).
/// Only the details object for the chosen method should be sent.
/// </summary>
public class CheckoutRequest : IValidatableObject
{
    [Required(ErrorMessage = "Payment purpose is required.")]
    public PaymentPurpose? Purpose { get; set; }

    public Guid? ReservationId { get; set; }

    public Guid? SubscriptionTierId { get; set; }

    /// <summary>Top-up amount (wallet top-ups only).</summary>
    [Range(100, 1_000_000, ErrorMessage = "Top-up amount must be between ₱100 and ₱1,000,000.")]
    public decimal? Amount { get; set; }

    [Required(ErrorMessage = "Choose a payment method.")]
    public PaymentMethod? Method { get; set; }

    public CardDetails? Card { get; set; }
    public EwalletDetails? Ewallet { get; set; }
    public BankTransferDetails? Bank { get; set; }
    public CryptoDetails? Crypto { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        switch (Purpose)
        {
            case PaymentPurpose.Reservation when ReservationId is null:
                yield return new ValidationResult("Reservation is required.", ["reservationId"]);
                break;
            case PaymentPurpose.Subscription when SubscriptionTierId is null:
                yield return new ValidationResult("Choose a membership tier.", ["subscriptionTierId"]);
                break;
            case PaymentPurpose.WalletTopup:
                if (Amount is null) yield return new ValidationResult("Enter the top-up amount.", ["amount"]);
                if (Method == PaymentMethod.Wallet)
                    yield return new ValidationResult("Top up using a card, e-wallet, bank transfer or crypto.", ["method"]);
                break;
        }

        switch (Method)
        {
            case PaymentMethod.Card when Card is null:
                yield return new ValidationResult("Enter your card details.", ["card"]);
                break;
            case PaymentMethod.Ewallet when Ewallet is null:
                yield return new ValidationResult("Enter your e-wallet details.", ["ewallet"]);
                break;
            case PaymentMethod.BankTransfer when Bank is null:
                yield return new ValidationResult("Enter your bank details.", ["bank"]);
                break;
            case PaymentMethod.Crypto when Crypto is null:
                yield return new ValidationResult("Enter your crypto wallet details.", ["crypto"]);
                break;
        }
    }
}

public class CardDetails : IValidatableObject
{
    [Required(ErrorMessage = "Name on card is required.")]
    [StringLength(100, ErrorMessage = "Must be at most {1} characters.")]
    public string? HolderName { get; set; }

    [Required(ErrorMessage = "Card number is required.")]
    [CreditCard(ErrorMessage = "Enter a valid card number.")]
    public string? Number { get; set; }

    [Required(ErrorMessage = "Expiry month is required.")]
    [Range(1, 12, ErrorMessage = "Month must be 1–12.")]
    public int? ExpMonth { get; set; }

    [Required(ErrorMessage = "Expiry year is required.")]
    [Range(2000, 2100, ErrorMessage = "Enter a valid year.")]
    public int? ExpYear { get; set; }

    [Required(ErrorMessage = "CVC is required.")]
    [RegularExpression(@"^\d{3,4}$", ErrorMessage = "CVC must be 3 or 4 digits.")]
    public string? Cvc { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ExpMonth is >= 1 and <= 12 && ExpYear is not null)
        {
            var today = Clock.TodayPh;
            if (ExpYear < today.Year || (ExpYear == today.Year && ExpMonth < today.Month))
                yield return new ValidationResult("This card has expired.", ["expMonth"]);
        }
    }
}

public class EwalletDetails
{
    [Required(ErrorMessage = "Choose an e-wallet.")]
    [RegularExpression("^(GCASH|MAYA|GRABPAY)$", ErrorMessage = "Choose GCash, Maya or GrabPay.")]
    public string? Provider { get; set; }

    [Required(ErrorMessage = "Mobile number is required.")]
    [PhMobile]
    public string? MobileNo { get; set; }

    [Required(ErrorMessage = "Account name is required.")]
    [StringLength(100, ErrorMessage = "Must be at most {1} characters.")]
    public string? AccountName { get; set; }
}

public class BankTransferDetails
{
    [Required(ErrorMessage = "Bank is required.")]
    [StringLength(60, ErrorMessage = "Must be at most {1} characters.")]
    public string? BankName { get; set; }

    [Required(ErrorMessage = "Account name is required.")]
    [StringLength(100, ErrorMessage = "Must be at most {1} characters.")]
    public string? AccountName { get; set; }

    [Required(ErrorMessage = "Account number is required.")]
    [RegularExpression(@"^\d{6,16}$", ErrorMessage = "Account number must be 6–16 digits.")]
    public string? AccountNumber { get; set; }
}

public class CryptoDetails
{
    [Required(ErrorMessage = "Choose a network.")]
    [RegularExpression("^(BTC|ETH|USDT_TRC20|USDC_ERC20)$", ErrorMessage = "Choose BTC, ETH, USDT (TRC-20) or USDC (ERC-20).")]
    public string? Network { get; set; }

    [Required(ErrorMessage = "Wallet address is required.")]
    [StringLength(100, MinimumLength = 20, ErrorMessage = "Enter a valid wallet address.")]
    [RegularExpression("^[A-Za-z0-9]+$", ErrorMessage = "Wallet address can only contain letters and numbers.")]
    public string? WalletAddress { get; set; }
}

public class PaymentDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string CustomerName { get; set; } = "";
    public Guid? ReservationId { get; set; }
    public string? BookingRef { get; set; }
    public PaymentPurpose Purpose { get; set; }
    public PaymentMethod Method { get; set; }
    public string? MethodDetail { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "PHP";
    public PaymentStatus Status { get; set; }
    public string? GatewayRef { get; set; }
    public string? FailureReason { get; set; }
    public decimal? RefundAmount { get; set; }
    public DateTime? RefundedAt { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }
}

public class CheckoutResultDto
{
    public bool Success { get; set; }
    public string Message { get; set; } = "";
    public PaymentDto Payment { get; set; } = new();
    public ReservationStatus? ReservationStatus { get; set; }
    public decimal? WalletBalance { get; set; }
    public string? SubscriptionTierName { get; set; }
    public DateTime? SubscriptionExpiresAt { get; set; }
}

/// <summary>Admin resolution of a payment stuck in PENDING.</summary>
public class UpdatePaymentStatusRequest : IValidatableObject
{
    [Required(ErrorMessage = "Choose the new status.")]
    public PaymentStatus? Status { get; set; }

    [StringLength(255, ErrorMessage = "Must be at most {1} characters.")]
    public string? Note { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Status is not (PaymentStatus.Paid or PaymentStatus.Failed))
            yield return new ValidationResult("A pending payment can only be marked PAID or FAILED.", ["status"]);
    }
}

public class RefundPaymentRequest
{
    [Required(ErrorMessage = "A refund reason is required.")]
    [StringLength(255, MinimumLength = 3, ErrorMessage = "Reason must be 3–255 characters.")]
    public string? Reason { get; set; }
}

public class SandboxCardDto
{
    public string Number { get; set; } = "";
    public string Brand { get; set; } = "";
    public string Behaviour { get; set; } = "";
}
