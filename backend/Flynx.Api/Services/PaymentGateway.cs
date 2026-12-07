using Flynx.Api.Common;
using Flynx.Api.Dtos;
using Flynx.Api.Models;

namespace Flynx.Api.Services;

public record GatewayResult(bool Success, string GatewayRef, string MethodDetail, string? FailureReason);

/// <summary>
/// Payment gateway abstraction. FLYNX ships with a sandbox gateway; a real provider
/// (e.g. PayMongo, Xendit) can be plugged in by implementing this interface.
/// Card numbers and CVCs are never stored — only a masked description is kept.
/// </summary>
public interface IPaymentGateway
{
    GatewayResult Charge(CheckoutRequest request, decimal amount);
    string Refund(Payment payment, decimal amount);
    IReadOnlyList<SandboxCardDto> TestCards { get; }
}

public class SandboxPaymentGateway : IPaymentGateway
{
    public IReadOnlyList<SandboxCardDto> TestCards { get; } =
    [
        new() { Number = "4242 4242 4242 4242", Brand = "VISA", Behaviour = "Payment succeeds" },
        new() { Number = "5555 5555 5555 4444", Brand = "MASTERCARD", Behaviour = "Payment succeeds" },
        new() { Number = "4000 0000 0000 0002", Brand = "VISA", Behaviour = "Declined by the bank" },
        new() { Number = "4000 0000 0000 9995", Brand = "VISA", Behaviour = "Insufficient funds" },
    ];

    public GatewayResult Charge(CheckoutRequest request, decimal amount)
    {
        var reference = BookingRef.NewGatewayRef();
        switch (request.Method)
        {
            case PaymentMethod.Card when request.Card is { } card:
            {
                var digits = new string((card.Number ?? "").Where(char.IsDigit).ToArray());
                var detail = $"{CardBrand(digits)} •••• {Last(digits, 4)}";
                if (digits.EndsWith("0002")) return new(false, reference, detail, "Your card was declined by the issuing bank.");
                if (digits.EndsWith("9995")) return new(false, reference, detail, "Insufficient funds on this card.");
                return new(true, reference, detail, null);
            }
            case PaymentMethod.Ewallet when request.Ewallet is { } wallet:
            {
                var detail = $"{wallet.Provider} •••• {Last(wallet.MobileNo ?? "", 4)}";
                if ((wallet.MobileNo ?? "").EndsWith("0000"))
                    return new(false, reference, detail, "The e-wallet payment was not authorised.");
                return new(true, reference, detail, null);
            }
            case PaymentMethod.BankTransfer when request.Bank is { } bank:
                return new(true, reference, $"{Truncate(bank.BankName, 30)} •••• {Last(bank.AccountNumber ?? "", 4)}", null);
            case PaymentMethod.Crypto when request.Crypto is { } crypto:
            {
                var address = crypto.WalletAddress ?? "";
                return new(true, reference, $"{crypto.Network} {address[..Math.Min(6, address.Length)]}…{Last(address, 4)}", null);
            }
            default:
                return new(false, reference, "Unknown", "Unsupported payment method.");
        }
    }

    public string Refund(Payment payment, decimal amount) => BookingRef.NewGatewayRef("FXR");

    private static string Last(string value, int count) => value.Length <= count ? value : value[^count..];

    private static string Truncate(string? value, int max) =>
        string.IsNullOrEmpty(value) ? "" : value.Length <= max ? value : value[..max];

    private static string CardBrand(string digits) => digits switch
    {
        _ when digits.StartsWith('4') => "VISA",
        _ when digits.Length >= 2 && int.TryParse(digits[..2], out var two) && two is >= 51 and <= 55 => "MASTERCARD",
        _ when digits.Length >= 4 && int.TryParse(digits[..4], out var four) && four is >= 2221 and <= 2720 => "MASTERCARD",
        _ when digits.StartsWith("34") || digits.StartsWith("37") => "AMEX",
        _ when digits.StartsWith("35") => "JCB",
        _ => "CARD",
    };
}
