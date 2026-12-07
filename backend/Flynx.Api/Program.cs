using System.Text.Json;
using System.Text.Json.Serialization;
using Flynx.Api.Auth;
using Flynx.Api.Background;
using Flynx.Api.Common;
using Flynx.Api.Data;
using Flynx.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// Real credentials live in appsettings.Local.json (git-ignored) or user secrets — never in appsettings.json.
builder.Configuration
    .AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true)
    .AddEnvironmentVariables()
    .AddCommandLine(args);

// ---------------------------------------------------------------- database (EF Core → Supabase Postgres)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString) || connectionString.Contains("YOUR-", StringComparison.OrdinalIgnoreCase))
{
    connectionString = "Host=localhost;Port=5432;Database=flynx;Username=postgres;Password=postgres";
    Console.WriteLine("⚠ ConnectionStrings:DefaultConnection is not set — using a local PostgreSQL. See README → Supabase setup.");
}
builder.Services.AddDbContext<AppDbContext>(options => options
    .UseNpgsql(connectionString)
    .UseSnakeCaseNamingConvention());

// ---------------------------------------------------------------- options
builder.Services.Configure<SupabaseOptions>(builder.Configuration.GetSection(SupabaseOptions.Section));
builder.Services.Configure<BookingOptions>(builder.Configuration.GetSection(BookingOptions.Section));
builder.Services.Configure<LiveFlightOptions>(builder.Configuration.GetSection(LiveFlightOptions.Section));
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection(EmailOptions.Section));
builder.Services.Configure<SeedOptions>(builder.Configuration.GetSection(SeedOptions.Section));

// ---------------------------------------------------------------- authentication (Supabase Auth JWT) & authorization
var supabase = builder.Configuration.GetSection(SupabaseOptions.Section).Get<SupabaseOptions>() ?? new SupabaseOptions();
builder.Services.AddSupabaseJwt(supabase);
builder.Services.AddScoped<IClaimsTransformation, AppUserClaimsTransformation>();
builder.Services.AddAuthorization();
builder.Services.AddHttpClient<SupabaseAuthClient>(client => client.Timeout = TimeSpan.FromSeconds(15));

// ---------------------------------------------------------------- MVC + JSON API
builder.Services
    .AddControllersWithViews(options =>
    {
        // Query-string enums use the same UPPER_SNAKE_CASE text as JSON.
        options.ModelBinderProviders.Insert(0, new UpperSnakeEnumModelBinderProvider());
        // Validation errors are keyed by the JSON (camelCase) property names the frontend uses.
        options.ModelMetadataDetailsProviders.Add(new SystemTextJsonValidationMetadataProvider());
        // Report property errors and cross-field (IValidatableObject) errors together.
        options.ValidateComplexTypesIfChildValidationFails = true;
    })
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseUpper, allowIntegerValues: false));
    });
builder.Services.Configure<ApiBehaviorOptions>(options =>
    options.InvalidModelStateResponseFactory = ValidationResponses.Create);

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddHttpContextAccessor();
builder.Services.AddOpenApi();

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() is { Length: > 0 } origins
    ? origins
    : ["http://localhost:3000"];
builder.Services.AddCors(options => options.AddPolicy("frontend", policy => policy
    .WithOrigins(allowedOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    .WithExposedHeaders("Content-Disposition")));

// ---------------------------------------------------------------- application services
builder.Services.AddScoped<AuditService>();
builder.Services.AddScoped<MembershipService>();
builder.Services.AddScoped<WalletService>();
builder.Services.AddScoped<RewardService>();
builder.Services.AddScoped<PricingService>();
builder.Services.AddScoped<ReservationService>();
builder.Services.AddScoped<PaymentService>();
builder.Services.AddScoped<LiveFlightService>();
builder.Services.AddScoped<ReportService>();
builder.Services.AddScoped<NotificationService>();
builder.Services.AddScoped<DbSeeder>();
builder.Services.AddSingleton<IPaymentGateway, SandboxPaymentGateway>();
builder.Services.AddSingleton<EmailQueue>();
builder.Services.AddHostedService<EmailSenderService>();
builder.Services.AddHostedService<ReservationMaintenanceService>();
builder.Services.AddHostedService<FlightSimulatorService>();

var app = builder.Build();

// ---------------------------------------------------------------- database migration + demo data
await DbSeeder.InitializeAsync(app.Services, app.Logger);

// ---------------------------------------------------------------- HTTP pipeline
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
});
app.UseExceptionHandler();
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}
app.UseStaticFiles();
app.UseRouting();
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();

app.MapOpenApi();
app.MapScalarApiReference(options => options.WithTitle("FLYNX API"));
app.MapControllers();

app.Run();

/// <summary>Exposed for integration tests.</summary>
public partial class Program;
