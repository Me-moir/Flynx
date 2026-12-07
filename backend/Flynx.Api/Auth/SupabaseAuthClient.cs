using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Auth;

/// <summary>Small HTTP client for the Supabase Auth (GoTrue) REST API.</summary>
public class SupabaseAuthClient(HttpClient http, IOptions<SupabaseOptions> options, ILogger<SupabaseAuthClient> logger)
{
    private readonly SupabaseOptions _opt = options.Value;

    public bool CanUseAdminApi => _opt.IsConfigured && !string.IsNullOrWhiteSpace(_opt.SecretKey);

    /// <summary>
    /// Returns the Supabase account behind an access token (GET /auth/v1/user).
    /// Used to confirm an email address is verified before linking a pre-created FLYNX account.
    /// </summary>
    public async Task<SupabaseUser?> GetUserAsync(string accessToken, CancellationToken ct = default)
    {
        if (!_opt.IsConfigured) return null;
        using var request = new HttpRequestMessage(HttpMethod.Get, $"{_opt.AuthBaseUrl}/user");
        request.Headers.Add("apikey", _opt.PublishableKey);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        try
        {
            using var response = await http.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode) return null;
            return await response.Content.ReadFromJsonAsync<SupabaseUser>(cancellationToken: ct);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            logger.LogWarning(ex, "Could not reach Supabase Auth to read the current user");
            return null;
        }
    }

    /// <summary>
    /// Creates (or finds) a confirmed email/password account via the Auth admin API.
    /// Requires Supabase:SecretKey. Used only to provision the demo accounts.
    /// </summary>
    public async Task<Guid?> EnsureUserAsync(string email, string password, CancellationToken ct = default)
    {
        if (!CanUseAdminApi) return null;

        using (var create = AdminRequest(HttpMethod.Post, "admin/users"))
        {
            create.Content = JsonContent.Create(new { email, password, email_confirm = true });
            using var response = await http.SendAsync(create, ct);
            if (response.IsSuccessStatusCode)
            {
                var created = await response.Content.ReadFromJsonAsync<SupabaseUser>(cancellationToken: ct);
                return created?.Id;
            }
            if (response.StatusCode is not (HttpStatusCode.UnprocessableEntity or HttpStatusCode.Conflict or HttpStatusCode.BadRequest))
            {
                logger.LogWarning("Supabase admin create user for {Email} failed: {Status} {Body}",
                    email, (int)response.StatusCode, await response.Content.ReadAsStringAsync(ct));
                return null;
            }
        }

        // Already exists: page through the user list to find the id.
        for (var page = 1; page <= 20; page++)
        {
            using var list = AdminRequest(HttpMethod.Get, $"admin/users?page={page}&per_page=200");
            using var response = await http.SendAsync(list, ct);
            if (!response.IsSuccessStatusCode) return null;
            var body = await response.Content.ReadFromJsonAsync<SupabaseUserList>(cancellationToken: ct);
            var match = body?.Users?.FirstOrDefault(u => string.Equals(u.Email, email, StringComparison.OrdinalIgnoreCase));
            if (match is not null) return match.Id;
            if (body?.Users is null || body.Users.Count < 200) break;
        }
        return null;
    }

    private HttpRequestMessage AdminRequest(HttpMethod method, string path)
    {
        var request = new HttpRequestMessage(method, $"{_opt.AuthBaseUrl}/{path}");
        request.Headers.Add("apikey", _opt.SecretKey);
        // New sb_secret_ keys must only be sent in the apikey header; legacy service_role JWTs also go in Authorization.
        if (_opt.SecretKey!.StartsWith("eyJ", StringComparison.Ordinal))
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _opt.SecretKey);
        return request;
    }
}

public class SupabaseUser
{
    [JsonPropertyName("id")] public Guid Id { get; set; }
    [JsonPropertyName("email")] public string? Email { get; set; }
    [JsonPropertyName("email_confirmed_at")] public DateTime? EmailConfirmedAt { get; set; }
    [JsonPropertyName("confirmed_at")] public DateTime? ConfirmedAt { get; set; }
    [JsonPropertyName("confirmation_sent_at")] public DateTime? ConfirmationSentAt { get; set; }
    [JsonPropertyName("user_metadata")] public Dictionary<string, JsonElement>? UserMetadata { get; set; }
    [JsonPropertyName("identities")] public List<SupabaseIdentity>? Identities { get; set; }

    public bool EmailVerified => EmailConfirmedAt is not null || ConfirmedAt is not null;

    /// <summary>
    /// True only when the person has shown they control the email address: Google vouched for it, or
    /// they opened the confirmation link Supabase emailed them. With "Confirm email" turned off, Supabase
    /// marks every email sign-up as confirmed without sending anything, so EmailVerified alone is no proof:
    /// anyone could sign up with an invited teammate's address and take over the profile waiting for it.
    /// </summary>
    public bool ProvedEmailOwnership
    {
        get
        {
            if (!EmailVerified || Identities is not { Count: > 0 } identities) return false;
            var hasEmailSignUp = identities.Any(i => string.Equals(i.Provider, "email", StringComparison.OrdinalIgnoreCase));
            return !hasEmailSignUp || ConfirmationSentAt is not null;
        }
    }
}

public class SupabaseIdentity
{
    [JsonPropertyName("provider")] public string? Provider { get; set; }
}

public class SupabaseUserList
{
    [JsonPropertyName("users")] public List<SupabaseUser>? Users { get; set; }
}
