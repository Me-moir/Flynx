namespace Flynx.Api.Auth;

/// <summary>Settings from the "Supabase" section of appsettings / user secrets.</summary>
public class SupabaseOptions
{
    public const string Section = "Supabase";

    /// <summary>Project URL, e.g. https://abcd1234.supabase.co</summary>
    public string Url { get; set; } = string.Empty;

    /// <summary>Publishable (sb_publishable_...) or legacy anon key. Safe to expose.</summary>
    public string PublishableKey { get; set; } = string.Empty;

    /// <summary>
    /// Secret (sb_secret_...) or legacy service_role key. Optional; only used to auto-create the
    /// demo sign-in accounts. Never put this in the frontend.
    /// </summary>
    public string? SecretKey { get; set; }

    /// <summary>
    /// Legacy JWT secret. Only needed if the project still signs tokens with HS256
    /// (new projects use asymmetric keys, verified through the public JWKS endpoint).
    /// </summary>
    public string? JwtSecret { get; set; }

    /// <summary>Overrides the expected token issuer (defaults to {Url}/auth/v1).</summary>
    public string? Issuer { get; set; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Url) && !Url.Contains("YOUR-", StringComparison.OrdinalIgnoreCase);

    public string AuthBaseUrl => $"{Url.TrimEnd('/')}/auth/v1";

    public string ExpectedIssuer => string.IsNullOrWhiteSpace(Issuer) ? AuthBaseUrl : Issuer!;
}
