using System.Globalization;
using System.Reflection;
using System.Text;
using Flynx.Api.Data;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Flynx.Api.Validation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Services;

/// <summary>Dashboards and reports (FR-17, FR-34, FR-40). Money figures are in PHP; months follow Philippine time.</summary>
public class ReportService(
    AppDbContext db,
    ReservationService reservations,
    LiveFlightService liveFlights,
    IOptions<BookingOptions> options)
{
    private readonly BookingOptions _opt = options.Value;

    private static string MonthKey(DateTime utc) => (utc + Clock.PhOffset).ToString("yyyy-MM", CultureInfo.InvariantCulture);

    private static List<string> LastMonths(int count)
    {
        var nowPh = DateTime.UtcNow + Clock.PhOffset;
        var first = new DateTime(nowPh.Year, nowPh.Month, 1);
        return Enumerable.Range(0, count).Select(i => first.AddMonths(i - count + 1).ToString("yyyy-MM", CultureInfo.InvariantCulture)).ToList();
    }

    private static int Legs(Reservation r) => r.TripType == TripType.RoundTrip ? 2 : 1;

    private static double ClippedHours(DateTime start, DateTime end, DateTime from, DateTime to)
    {
        var s = start < from ? from : start;
        var e = end > to ? to : end;
        return e > s ? (e - s).TotalHours : 0;
    }

    // ------------------------------------------------------------------ admin dashboard

    public async Task<AdminDashboardDto> AdminDashboardAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var since30 = now.AddDays(-30);

        var statusCounts = await db.Reservations.GroupBy(r => r.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync(ct);
        int Count(ReservationStatus s) => statusCounts.FirstOrDefault(x => x.Status == s)?.Count ?? 0;

        var payments = await db.Payments.AsNoTracking()
            .Where(p => p.Status == PaymentStatus.Paid || p.Status == PaymentStatus.Refunded)
            .Select(p => new
            {
                p.Purpose, p.Amount, Refund = p.RefundAmount ?? 0, p.PaidAt, p.CreatedAt,
                Category = p.Reservation != null ? (AircraftCategory?)p.Reservation.Aircraft.Category : null,
            })
            .ToListAsync(ct);
        var reservationPayments = payments.Where(p => p.Purpose == PaymentPurpose.Reservation).ToList();
        var gross = reservationPayments.Sum(p => p.Amount);
        var refunds = reservationPayments.Sum(p => p.Refund);

        var confirmedNow = await db.Reservations
            .Include(r => r.Aircraft).Include(r => r.OriginAirport).Include(r => r.DestAirport)
            .Where(r => r.Status == ReservationStatus.Confirmed && r.DepartAt <= now && r.BlockEndAt >= now)
            .ToListAsync(ct);

        // Utilisation = share of the last 30 days that aircraft were committed to charters
        // (block time: preparation + flights + time at the destination + turnaround).
        var recentBlocks = await db.Reservations.AsNoTracking()
            .Where(r => (r.Status == ReservationStatus.Confirmed || r.Status == ReservationStatus.Completed) &&
                        r.BlockStartAt < now && r.BlockEndAt > since30)
            .Select(r => new { r.BlockStartAt, r.BlockEndAt })
            .ToListAsync(ct);
        var activeAircraft = await db.Aircraft.CountAsync(a => a.Status == AircraftStatus.Active, ct);
        var committedHours = recentBlocks.Sum(r => ClippedHours(r.BlockStartAt, r.BlockEndAt, since30, now));
        var capacityHours = Math.Max(1, activeAircraft) * 30 * 24.0;

        var months = LastMonths(6);
        var routes = await RoutesAsync(now.AddDays(-365), now.AddDays(365), ct);

        var upcoming = await reservations.Query()
            .Where(r => r.Status == ReservationStatus.Confirmed && r.DepartAt > now)
            .OrderBy(r => r.DepartAt).Take(6).ToListAsync(ct);
        var recentPayments = await db.Payments.AsNoTracking().Include(p => p.User).Include(p => p.Reservation)
            .OrderByDescending(p => p.CreatedAt).Take(8).ToListAsync(ct);

        return new AdminDashboardDto
        {
            TotalBookings = statusCounts.Sum(x => x.Count),
            PendingBookings = Count(ReservationStatus.Pending),
            UpcomingFlights = await db.Reservations.CountAsync(r => r.Status == ReservationStatus.Confirmed && r.DepartAt > now, ct),
            CompletedFlights = Count(ReservationStatus.Completed),
            CancelledBookings = Count(ReservationStatus.Cancelled),
            FlightsInAir = confirmedNow.Count(r => liveFlights.Simulate(r, now).Status == FlightStatus.InFlight),
            GrossRevenue = gross,
            Refunds = refunds,
            NetRevenue = gross - refunds,
            WalletTopups = payments.Where(p => p.Purpose == PaymentPurpose.WalletTopup).Sum(p => p.Amount - p.Refund),
            SubscriptionRevenue = payments.Where(p => p.Purpose == PaymentPurpose.Subscription).Sum(p => p.Amount - p.Refund),
            PlatformCommission = Math.Round((gross - refunds) * _opt.CommissionPercent / 100m, 2),
            ActiveAircraft = activeAircraft,
            Customers = await db.Users.CountAsync(u => u.Role == UserRole.Customer, ct),
            Owners = await db.Owners.CountAsync(ct),
            PendingOwnerVerifications = await db.Owners.CountAsync(o => o.VerificationStatus == VerificationStatus.Pending, ct),
            FailedPayments30d = await db.Payments.CountAsync(p => p.Status == PaymentStatus.Failed && p.CreatedAt >= since30, ct),
            UtilizationPercent30d = Math.Round(committedHours / capacityHours * 100, 1),
            RevenueByMonth = months.Select(m =>
            {
                var inMonth = reservationPayments.Where(p => MonthKey(p.PaidAt ?? p.CreatedAt) == m).ToList();
                return new MonthValueDto { Month = m, Value = inMonth.Sum(p => p.Amount - p.Refund), Count = inMonth.Count };
            }).ToList(),
            BookingsByStatus = Enum.GetValues<ReservationStatus>()
                .Select(s => new LabelValueDto { Label = EnumText<ReservationStatus>.ToDb(s), Value = Count(s), Count = Count(s) })
                .ToList(),
            RevenueByCategory = reservationPayments.Where(p => p.Category is not null)
                .GroupBy(p => p.Category!.Value)
                .Select(g => new LabelValueDto
                {
                    Label = EnumText<AircraftCategory>.ToDb(g.Key), Value = g.Sum(p => p.Amount - p.Refund), Count = g.Count(),
                })
                .OrderByDescending(x => x.Value).ToList(),
            TopRoutes = routes.Rows.Take(5).ToList(),
            UpcomingDepartures = upcoming.Select(reservations.ToDto).ToList(),
            RecentPayments = recentPayments.Select(p => PaymentMapper.ToDto(p)).ToList(),
        };
    }

    // ------------------------------------------------------------------ owner dashboard

    public async Task<OwnerDashboardDto> OwnerDashboardAsync(Guid ownerId, CancellationToken ct = default)
    {
        var owner = await db.Owners.AsNoTracking().FirstOrDefaultAsync(o => o.Id == ownerId, ct)
                    ?? throw new Common.NotFoundException("Owner profile not found.");
        var now = DateTime.UtcNow;
        var today = Clock.TodayPh;

        var aircraft = await db.Aircraft.AsNoTracking().WithDetails().Where(a => a.OwnerId == ownerId).ToListAsync(ct);
        var payments = await db.Payments.AsNoTracking()
            .Where(p => p.Purpose == PaymentPurpose.Reservation && p.Reservation!.Aircraft.OwnerId == ownerId &&
                        (p.Status == PaymentStatus.Paid || p.Status == PaymentStatus.Refunded))
            .Select(p => new { p.Amount, Refund = p.RefundAmount ?? 0, p.PaidAt, p.CreatedAt })
            .ToListAsync(ct);
        var gross = payments.Sum(p => p.Amount - p.Refund);
        var commission = Math.Round(gross * _opt.CommissionPercent / 100m, 2);

        var upcoming = await reservations.Query()
            .Where(r => r.Aircraft.OwnerId == ownerId && r.Status == ReservationStatus.Confirmed && r.DepartAt > now)
            .OrderBy(r => r.DepartAt).Take(6).ToListAsync(ct);

        var alerts = new List<string>();
        if (owner.VerificationStatus == VerificationStatus.Pending)
            alerts.Add("Your operator account is waiting for FLYNX verification. Your aircraft will be listed once you are verified.");
        if (owner.VerificationStatus is VerificationStatus.Rejected or VerificationStatus.Suspended)
            alerts.Add($"Your operator account is {owner.VerificationStatus.ToString().ToLowerInvariant()}. {owner.VerificationNotes}".Trim());
        foreach (var a in aircraft)
        {
            if (a.Status == AircraftStatus.Active && AircraftRules.ValidPilotCount(a, today) == 0)
                alerts.Add($"{a.RegistrationNo} has no pilot with a valid licence, so customers cannot book it.");
            foreach (var c in a.CrewMembers.Where(c => c.IsActive && c.RequiresLicense && c.LicenseExpiry is { } exp &&
                                                       exp >= today && exp <= today.AddDays(30)))
                alerts.Add($"{c.Name}'s licence ({a.RegistrationNo}) expires on {Clock.FormatDate(c.LicenseExpiry!.Value)}.");
        }

        var months = LastMonths(6);
        return new OwnerDashboardDto
        {
            Owner = new OwnerProfileDto
            {
                Id = owner.Id, LicenseCert = owner.LicenseCert, CompanyName = owner.CompanyName,
                VerificationStatus = owner.VerificationStatus, VerifiedAt = owner.VerifiedAt, VerificationNotes = owner.VerificationNotes,
            },
            AircraftCount = aircraft.Count,
            BookableAircraft = aircraft.Count(a => AircraftRules.BookabilityIssues(a, today).Count == 0),
            UpcomingFlights = await db.Reservations.CountAsync(r => r.Aircraft.OwnerId == ownerId &&
                r.Status == ReservationStatus.Confirmed && r.DepartAt > now, ct),
            CompletedFlights = await db.Reservations.CountAsync(r => r.Aircraft.OwnerId == ownerId &&
                r.Status == ReservationStatus.Completed, ct),
            GrossEarnings = gross,
            PlatformCommission = commission,
            NetEarnings = gross - commission,
            CommissionPercent = _opt.CommissionPercent,
            EarningsByMonth = months.Select(m =>
            {
                var inMonth = payments.Where(p => MonthKey(p.PaidAt ?? p.CreatedAt) == m).ToList();
                var value = inMonth.Sum(p => p.Amount - p.Refund);
                return new MonthValueDto
                {
                    Month = m, Value = Math.Round(value * (100 - _opt.CommissionPercent) / 100m, 2), Count = inMonth.Count,
                };
            }).ToList(),
            Upcoming = upcoming.Select(reservations.ToDto).ToList(),
            Alerts = alerts,
        };
    }

    // ------------------------------------------------------------------ reports

    public async Task<ReportEnvelope<SalesReportRow>> SalesAsync(DateTime from, DateTime to, PaymentPurpose? purpose,
        PaymentStatus? status, CancellationToken ct = default)
    {
        var query = db.Payments.AsNoTracking().Include(p => p.User).Include(p => p.Reservation)
            .Where(p => p.CreatedAt >= from && p.CreatedAt < to);
        if (purpose is not null) query = query.Where(p => p.Purpose == purpose);
        if (status is not null) query = query.Where(p => p.Status == status);
        var list = await query.OrderBy(p => p.CreatedAt).ToListAsync(ct);

        var rows = list.Select(p =>
        {
            var collected = p.Status is PaymentStatus.Paid or PaymentStatus.Refunded ? p.Amount : 0;
            var refunded = p.RefundAmount ?? 0;
            return new SalesReportRow
            {
                Date = p.PaidAt ?? p.CreatedAt,
                GatewayRef = p.GatewayRef ?? "",
                Customer = p.User.FullName,
                Purpose = p.Purpose,
                Method = p.Method,
                Status = p.Status,
                BookingRef = p.Reservation?.BookingRef,
                Amount = p.Amount,
                Refunded = refunded,
                Net = collected - refunded,
            };
        }).ToList();

        return new ReportEnvelope<SalesReportRow>
        {
            From = from, To = to, Rows = rows,
            Totals = new()
            {
                ["payments"] = rows.Count,
                ["collected"] = rows.Where(r => r.Status is PaymentStatus.Paid or PaymentStatus.Refunded).Sum(r => r.Amount),
                ["refunded"] = rows.Sum(r => r.Refunded),
                ["net"] = rows.Sum(r => r.Net),
                ["failed"] = rows.Count(r => r.Status == PaymentStatus.Failed),
            },
        };
    }

    public async Task<ReportEnvelope<RouteReportRow>> RoutesAsync(DateTime from, DateTime to, CancellationToken ct = default)
    {
        var list = await db.Reservations.AsNoTracking()
            .Include(r => r.OriginAirport).Include(r => r.DestAirport).Include(r => r.Aircraft).Include(r => r.Payments)
            .Where(r => (r.Status == ReservationStatus.Confirmed || r.Status == ReservationStatus.Completed) &&
                        r.DepartAt >= from && r.DepartAt < to)
            .AsSplitQuery()
            .ToListAsync(ct);

        var rows = list.GroupBy(r => (r.OriginAirport.Code, r.DestAirport.Code))
            .Select(g => new RouteReportRow
            {
                Origin = g.Key.Item1,
                Destination = g.Key.Item2,
                Route = $"{g.Key.Item1} → {g.Key.Item2}",
                Bookings = g.Count(),
                Passengers = g.Sum(r => r.PaxCount),
                Revenue = g.Sum(r => r.Payments.Where(p => p.Status is PaymentStatus.Paid or PaymentStatus.Refunded)
                    .Sum(p => p.Amount - (p.RefundAmount ?? 0))),
                AvgLoadFactorPercent = Math.Round(g.Average(r => 100.0 * r.PaxCount / r.Aircraft.SeatCapacity), 1),
            })
            .OrderByDescending(r => r.Bookings).ThenByDescending(r => r.Revenue).ToList();

        return new ReportEnvelope<RouteReportRow>
        {
            From = from, To = to, Rows = rows,
            Totals = new()
            {
                ["routes"] = rows.Count,
                ["bookings"] = rows.Sum(r => r.Bookings),
                ["passengers"] = rows.Sum(r => r.Passengers),
                ["revenue"] = rows.Sum(r => r.Revenue),
            },
        };
    }

    public async Task<ReportEnvelope<UtilizationReportRow>> UtilizationAsync(DateTime from, DateTime to, Guid? ownerId,
        CancellationToken ct = default)
    {
        var aircraftQuery = db.Aircraft.AsNoTracking().Include(a => a.Owner).ThenInclude(o => o.User).AsQueryable();
        if (ownerId is not null) aircraftQuery = aircraftQuery.Where(a => a.OwnerId == ownerId);
        var aircraft = await aircraftQuery.OrderBy(a => a.Model).ToListAsync(ct);

        var flights = await db.Reservations.AsNoTracking().Include(r => r.Payments)
            .Where(r => (r.Status == ReservationStatus.Confirmed || r.Status == ReservationStatus.Completed) &&
                        r.BlockStartAt < to && r.BlockEndAt > from)
            .ToListAsync(ct);

        var days = Math.Max(1, (to - from).TotalDays);
        var rows = aircraft.Select(a =>
        {
            var own = flights.Where(r => r.AircraftId == a.Id).ToList();
            var departing = own.Where(r => r.DepartAt >= from && r.DepartAt < to).ToList();
            var hours = departing.Sum(r => r.EstFlightMinutes * Legs(r)) / 60.0;
            var committed = own.Sum(r => ClippedHours(r.BlockStartAt, r.BlockEndAt, from, to));
            return new UtilizationReportRow
            {
                AircraftId = a.Id,
                Aircraft = a.Model,
                RegistrationNo = a.RegistrationNo,
                Category = a.Category,
                Operator = Map.OperatorName(a.Owner),
                Flights = departing.Sum(Legs),
                FlightHours = Math.Round(hours, 1),
                UtilizationPercent = Math.Round(committed / (days * 24) * 100, 1),
                AvgLoadFactorPercent = departing.Count == 0 ? 0 : Math.Round(departing.Average(r => 100.0 * r.PaxCount / a.SeatCapacity), 1),
                Revenue = departing.Sum(r => r.Payments.Where(p => p.Status is PaymentStatus.Paid or PaymentStatus.Refunded)
                    .Sum(p => p.Amount - (p.RefundAmount ?? 0))),
            };
        }).OrderByDescending(r => r.FlightHours).ToList();

        return new ReportEnvelope<UtilizationReportRow>
        {
            From = from, To = to, Rows = rows,
            Totals = new()
            {
                ["aircraft"] = rows.Count,
                ["flights"] = rows.Sum(r => r.Flights),
                ["flightHours"] = (decimal)rows.Sum(r => r.FlightHours),
                ["revenue"] = rows.Sum(r => r.Revenue),
            },
        };
    }

    public async Task<PublicStatsDto> PublicStatsAsync(CancellationToken ct = default)
    {
        var today = Clock.TodayPh;
        var bookable = await db.Aircraft.Bookable(today).GroupBy(a => a.Category)
            .Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        int Category(AircraftCategory c) => bookable.FirstOrDefault(x => x.Key == c)?.Count ?? 0;
        return new PublicStatsDto
        {
            Aircraft = bookable.Sum(x => x.Count),
            Jets = Category(AircraftCategory.Jet),
            Helicopters = Category(AircraftCategory.Helicopter),
            Turboprops = Category(AircraftCategory.Turboprop) + Category(AircraftCategory.Piston),
            Airports = await db.Airports.CountAsync(a => a.IsActive && a.Type == AirportType.Airport, ct),
            Heliports = await db.Airports.CountAsync(a => a.IsActive && a.Type == AirportType.Heliport, ct),
            CompletedFlights = await db.Reservations.CountAsync(r => r.Status == ReservationStatus.Completed, ct),
            Operators = await db.Owners.CountAsync(o => o.VerificationStatus == VerificationStatus.Verified, ct),
        };
    }

    // ------------------------------------------------------------------ CSV export

    /// <summary>Turns report rows into CSV (Excel-friendly UTF-8 with BOM). Times are written in PHT.</summary>
    public static byte[] ToCsv<T>(IEnumerable<T> rows)
    {
        var props = typeof(T).GetProperties(BindingFlags.Public | BindingFlags.Instance);
        var sb = new StringBuilder();
        sb.AppendLine(string.Join(",", props.Select(p => Escape(p.Name))));
        foreach (var row in rows)
        {
            sb.AppendLine(string.Join(",", props.Select(p => Escape(Format(p.GetValue(row))))));
        }
        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();

        static string Format(object? value) => value switch
        {
            null => "",
            DateTime d => (d + Clock.PhOffset).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
            decimal m => m.ToString("0.00", CultureInfo.InvariantCulture),
            double x => x.ToString("0.##", CultureInfo.InvariantCulture),
            Enum e => JsonNamingPolicyText(e),
            _ => Convert.ToString(value, CultureInfo.InvariantCulture) ?? "",
        };

        static string Escape(string value)
        {
            // Neutralise spreadsheet formulas and quote when needed.
            if (value.Length > 0 && "=+-@".Contains(value[0]) && !decimal.TryParse(value, NumberStyles.Any, CultureInfo.InvariantCulture, out _))
                value = "'" + value;
            return value.IndexOfAny([',', '"', '\n', '\r']) >= 0 ? $"\"{value.Replace("\"", "\"\"")}\"" : value;
        }
    }

    private static string JsonNamingPolicyText(Enum e) =>
        System.Text.Json.JsonNamingPolicy.SnakeCaseUpper.ConvertName(e.ToString());
}
