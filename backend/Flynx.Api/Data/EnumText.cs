using System.Text.Json;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Flynx.Api.Data;

/// <summary>
/// Converts C# enum values to the UPPER_SNAKE_CASE text used in the database and the API
/// (e.g. <c>PaymentMethod.BankTransfer</c> ⇄ <c>"BANK_TRANSFER"</c>).
/// </summary>
public static class EnumText<TEnum> where TEnum : struct, Enum
{
    private static readonly Dictionary<TEnum, string> ToText =
        Enum.GetValues<TEnum>().ToDictionary(v => v, v => JsonNamingPolicy.SnakeCaseUpper.ConvertName(v.ToString()));

    private static readonly Dictionary<string, TEnum> FromText =
        ToText.ToDictionary(kv => kv.Value, kv => kv.Key, StringComparer.OrdinalIgnoreCase);

    public static IReadOnlyCollection<string> All => ToText.Values;

    public static string ToDb(TEnum value) => ToText[value];

    public static TEnum FromDb(string value) => FromText[value];

    /// <summary>SQL fragment such as <c>status IN ('PENDING', 'PAID')</c> for CHECK constraints.</summary>
    public static string InClause(string column) =>
        $"{column} IN ({string.Join(", ", All.Select(v => $"'{v}'"))})";
}

/// <summary>EF Core value converter that stores an enum as UPPER_SNAKE_CASE text.</summary>
public class UpperSnakeEnumConverter<TEnum>() : ValueConverter<TEnum, string>(
    v => EnumText<TEnum>.ToDb(v),
    s => EnumText<TEnum>.FromDb(s))
    where TEnum : struct, Enum;
