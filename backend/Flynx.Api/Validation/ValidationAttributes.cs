using System.ComponentModel.DataAnnotations;

namespace Flynx.Api.Validation;

/// <summary>Rejects birthdays in the future and people younger than the given age.</summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Parameter)]
public class MinimumAgeAttribute(int years) : ValidationAttribute
{
    public int Years { get; } = years;

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null) return ValidationResult.Success; // [Required] reports missing values

        var date = value switch
        {
            DateOnly d => d,
            DateTime dt => DateOnly.FromDateTime(dt),
            _ => (DateOnly?)null,
        };
        if (date is null) return new ValidationResult("Enter a valid date.");

        var today = Clock.TodayPh;
        if (date > today) return new ValidationResult("Birthday cannot be in the future.");

        var age = today.Year - date.Value.Year;
        if (date.Value > today.AddYears(-age)) age--;
        if (age > 120) return new ValidationResult("Enter a valid birthday.");
        if (age < Years) return new ValidationResult(ErrorMessage ?? $"You must be at least {Years} years old.");
        return ValidationResult.Success;
    }
}

/// <summary>Flexible phone format check, e.g. +63 917 123 4567 or 09171234567.</summary>
public class PhoneNumberAttribute : RegularExpressionAttribute
{
    public PhoneNumberAttribute() : base(@"^\+?[0-9][0-9\s\-()]{6,18}$")
    {
        ErrorMessage = "Enter a valid phone number, e.g. +63 917 123 4567.";
    }
}

/// <summary>Philippine mobile number used for QR Ph payments, e.g. 09171234567 or +639171234567.</summary>
public class PhMobileAttribute : RegularExpressionAttribute
{
    public PhMobileAttribute() : base(@"^(09|\+639)\d{9}$")
    {
        ErrorMessage = "Enter a valid PH mobile number, e.g. 09171234567.";
    }
}

/// <summary>Rejects dates before today (Philippine time).</summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Parameter)]
public class NotPastDateAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is DateOnly d && d < Clock.TodayPh)
            return new ValidationResult(ErrorMessage ?? "Date cannot be in the past.");
        return ValidationResult.Success;
    }
}

/// <summary>Philippine time helpers (UTC+8, no daylight saving).</summary>
public static class Clock
{
    public static readonly TimeSpan PhOffset = TimeSpan.FromHours(8);
    public static DateOnly TodayPh => DateOnly.FromDateTime(DateTime.UtcNow + PhOffset);
    private static readonly System.Globalization.CultureInfo English = System.Globalization.CultureInfo.InvariantCulture;

    /// <summary>Same style as the website, in Philippine time: "Wed, Dec 16, 2026, 09:00".</summary>
    public static string FormatPh(DateTime utc) => (utc + PhOffset).ToString("ddd, MMM d, yyyy, HH:mm", English);

    /// <summary>The Philippine date of a UTC instant: "Dec 16, 2026".</summary>
    public static string FormatPhDate(DateTime utc) => (utc + PhOffset).ToString("MMM d, yyyy", English);

    public static string FormatDate(DateOnly date) => date.ToString("MMM d, yyyy", English);
}
