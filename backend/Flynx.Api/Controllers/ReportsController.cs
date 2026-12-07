using Flynx.Api.Auth;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Flynx.Api.Controllers;

/// <summary>Dashboard and reports (FR-17, FR-34, FR-40). Add ?format=csv to download a report as a spreadsheet.</summary>
[Route("api/reports")]
[Authorize(Roles = Roles.Admin)]
public class ReportsController(ReportService reports) : ApiControllerBase
{
    [HttpGet("dashboard")]
    public Task<AdminDashboardDto> Dashboard(CancellationToken ct) => reports.AdminDashboardAsync(ct);

    [HttpGet("public-stats")]
    [AllowAnonymous]
    public Task<PublicStatsDto> PublicStats(CancellationToken ct) => reports.PublicStatsAsync(ct);

    [HttpGet("sales")]
    public async Task<IActionResult> Sales([FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        [FromQuery] PaymentPurpose? purpose, [FromQuery] PaymentStatus? status, [FromQuery] string? format, CancellationToken ct)
    {
        var (fromUtc, toUtc) = Range(from, to);
        var report = await reports.SalesAsync(fromUtc, toUtc, purpose, status, ct);
        return Output(report, format, "flynx-sales");
    }

    [HttpGet("routes")]
    public async Task<IActionResult> Routes([FromQuery] DateOnly? from, [FromQuery] DateOnly? to, [FromQuery] string? format,
        CancellationToken ct)
    {
        var (fromUtc, toUtc) = Range(from, to, 90);
        var report = await reports.RoutesAsync(fromUtc, toUtc, ct);
        return Output(report, format, "flynx-routes");
    }

    [HttpGet("utilization")]
    public async Task<IActionResult> Utilization([FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        [FromQuery] Guid? ownerId, [FromQuery] string? format, CancellationToken ct)
    {
        var (fromUtc, toUtc) = Range(from, to);
        var report = await reports.UtilizationAsync(fromUtc, toUtc, ownerId, ct);
        return Output(report, format, "flynx-utilization");
    }

    private IActionResult Output<T>(ReportEnvelope<T> report, string? format, string name)
    {
        if (!string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase)) return Ok(report);
        var from = (report.From + Validation.Clock.PhOffset).ToString("yyyyMMdd");
        var to = (report.To.AddDays(-1) + Validation.Clock.PhOffset).ToString("yyyyMMdd");
        return File(ReportService.ToCsv(report.Rows), "text/csv; charset=utf-8", $"{name}-{from}-{to}.csv");
    }
}
