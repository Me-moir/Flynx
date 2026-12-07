using System.Security.Cryptography;

namespace Flynx.Api.Common;

/// <summary>Generates airline-style 6-character booking references without look-alike characters (0/O, 1/I).</summary>
public static class BookingRef
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public static string New(int length = 6) =>
        string.Create(length, 0, (span, _) =>
        {
            for (var i = 0; i < span.Length; i++) span[i] = Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];
        });

    public static string NewGatewayRef(string prefix = "FXP") =>
        $"{prefix}-{DateTime.UtcNow:yyMMdd}-{New(8)}";
}
