using Flynx.Api.Services;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Background;

/// <summary>
/// Every minute: cancels unpaid reservations whose hold expired (releasing the aircraft)
/// and completes flights that have finished (awarding reward points).
/// </summary>
public class ReservationMaintenanceService(IServiceScopeFactory scopes, ILogger<ReservationMaintenanceService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(60));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var service = scope.ServiceProvider.GetRequiredService<ReservationService>();
                var expired = await service.ExpireHoldsAsync(null, stoppingToken);
                var completed = await service.AutoCompleteAsync(stoppingToken);
                if (expired + completed > 0)
                    logger.LogInformation("Maintenance: {Expired} hold(s) expired, {Completed} flight(s) completed", expired, completed);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Reservation maintenance failed; will retry");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}

/// <summary>Writes simulated positions of flights in the air to LIVE_FLIGHT_DATA.</summary>
public class FlightSimulatorService(IServiceScopeFactory scopes, IOptions<LiveFlightOptions> options,
    ILogger<FlightSimulatorService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Value.SimulatorEnabled) return;
        await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(Math.Max(10, options.Value.TickSeconds)));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<LiveFlightService>().TickAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Flight simulator tick failed; will retry");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
