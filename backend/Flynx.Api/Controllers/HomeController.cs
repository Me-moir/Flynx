using Flynx.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Controllers;

public record TableCount(string Table, string Module, int Rows);

public class StatusViewModel
{
    public bool DatabaseOnline { get; set; }
    public string? DatabaseError { get; set; }
    public string DatabaseHost { get; set; } = "";
    public List<TableCount> Tables { get; set; } = [];
    public List<string> AppliedMigrations { get; set; } = [];
    public List<string> PendingMigrations { get; set; } = [];
    public string Environment { get; set; } = "";
    public string FrontendUrl { get; set; } = "";
    public bool SupabaseAuthConfigured { get; set; }
}

/// <summary>
/// Classic MVC controller + Razor view: a status page proving the
/// UI → Controller → DbContext → database flow (shows live row counts from every table).
/// </summary>
public class HomeController(
    AppDbContext db,
    IOptions<Auth.SupabaseOptions> supabase,
    IOptions<Services.EmailOptions> email,
    IWebHostEnvironment env) : Controller
{
    [HttpGet("/")]
    public async Task<IActionResult> Index(CancellationToken ct)
    {
        var model = new StatusViewModel
        {
            Environment = env.EnvironmentName,
            FrontendUrl = email.Value.FrontendUrl,
            SupabaseAuthConfigured = supabase.Value.IsConfigured || !string.IsNullOrWhiteSpace(supabase.Value.JwtSecret),
        };
        try
        {
            var connection = db.Database.GetDbConnection();
            model.DatabaseHost = $"{connection.DataSource} / {connection.Database}";
            model.AppliedMigrations = (await db.Database.GetAppliedMigrationsAsync(ct)).ToList();
            model.PendingMigrations = (await db.Database.GetPendingMigrationsAsync(ct)).ToList();
            model.Tables =
            [
                new("USERS", "Users (Jekk)", await db.Users.CountAsync(ct)),
                new("OWNERS", "Owners (Min)", await db.Owners.CountAsync(ct)),
                new("AIRPORTS", "Airports (Lynx)", await db.Airports.CountAsync(ct)),
                new("AIRCRAFT", "Aircraft (Luis)", await db.Aircraft.CountAsync(ct)),
                new("CREW_MEMBERS", "Crew members (Rence)", await db.CrewMembers.CountAsync(ct)),
                new("RESERVATIONS", "Reservations (Luis)", await db.Reservations.CountAsync(ct)),
                new("RESERVATION_PASSENGERS", "Reservations (Luis)", await db.ReservationPassengers.CountAsync(ct)),
                new("PAYMENTS", "Payments (Jared)", await db.Payments.CountAsync(ct)),
                new("LIVE_FLIGHT_DATA", "Live flight (Shawn)", await db.LiveFlightData.CountAsync(ct)),
                new("SUBSCRIPTION_TIERS", "Payments (Jared)", await db.SubscriptionTiers.CountAsync(ct)),
                new("TOPUP_WALLETS", "Payments (Jared)", await db.TopupWallets.CountAsync(ct)),
                new("WALLET_TRANSACTIONS", "Payments (Jared)", await db.WalletTransactions.CountAsync(ct)),
                new("REWARDS", "Payments (Jared)", await db.Rewards.CountAsync(ct)),
                new("REWARD_RULES", "Payments (Jared)", await db.RewardRules.CountAsync(ct)),
                new("AUDIT_LOGS", "Users (Jekk)", await db.AuditLogs.CountAsync(ct)),
            ];
            model.DatabaseOnline = true;
        }
        catch (Exception ex)
        {
            model.DatabaseOnline = false;
            model.DatabaseError = env.IsDevelopment() ? ex.GetBaseException().Message : "The database is not reachable.";
        }
        return View(model);
    }

    [HttpGet("/health")]
    public async Task<IActionResult> Health(CancellationToken ct)
    {
        var ok = await db.Database.CanConnectAsync(ct);
        return ok ? Ok(new { status = "ok" }) : StatusCode(503, new { status = "database unavailable" });
    }
}
