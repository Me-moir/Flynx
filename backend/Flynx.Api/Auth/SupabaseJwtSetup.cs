using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Flynx.Api.Auth;

/// <summary>
/// Configures ASP.NET Core to accept Supabase Auth access tokens (Authorization: Bearer &lt;jwt&gt;).
/// • Asymmetric signing keys (default for new projects): public keys are downloaded from
///   {url}/auth/v1/.well-known/jwks.json and refreshed every 10 minutes.
/// • Legacy HS256 projects: set Supabase:JwtSecret.
/// The token must be issued by this project's Auth server, for the "authenticated" audience, and not expired.
/// </summary>
public static class SupabaseJwtSetup
{
    public static AuthenticationBuilder AddSupabaseJwt(this IServiceCollection services, SupabaseOptions supabase)
    {
        return services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false; // keep "sub", "email", "role" exactly as Supabase sends them
                options.RequireHttpsMetadata = supabase.AuthBaseUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase);
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = supabase.ExpectedIssuer,
                    ValidateAudience = true,
                    ValidAudience = "authenticated",
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    NameClaimType = "email",
                    RoleClaimType = FlynxClaims.Role,
                };

                if (!string.IsNullOrWhiteSpace(supabase.JwtSecret))
                {
                    options.TokenValidationParameters.IssuerSigningKey =
                        new SymmetricSecurityKey(Encoding.UTF8.GetBytes(supabase.JwtSecret));
                }

                if (supabase.IsConfigured)
                {
                    var jwksUrl = $"{supabase.AuthBaseUrl}/.well-known/jwks.json";
                    options.ConfigurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(
                        jwksUrl,
                        new JwksConfigurationRetriever(supabase.ExpectedIssuer),
                        new HttpDocumentRetriever { RequireHttps = options.RequireHttpsMetadata })
                    {
                        AutomaticRefreshInterval = TimeSpan.FromMinutes(10),
                        RefreshInterval = TimeSpan.FromSeconds(30),
                    };
                }
            });
    }

    /// <summary>Turns a plain JWKS document into the configuration object the JWT handler expects.</summary>
    private sealed class JwksConfigurationRetriever(string issuer) : IConfigurationRetriever<OpenIdConnectConfiguration>
    {
        public async Task<OpenIdConnectConfiguration> GetConfigurationAsync(
            string address, IDocumentRetriever retriever, CancellationToken cancel)
        {
            var json = await retriever.GetDocumentAsync(address, cancel);
            var keySet = new JsonWebKeySet(json);
            var config = new OpenIdConnectConfiguration { Issuer = issuer, JwksUri = address };
            foreach (var key in keySet.GetSigningKeys()) config.SigningKeys.Add(key);
            return config;
        }
    }
}
