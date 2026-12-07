using Flynx.Api.Common;
using Flynx.Api.Dtos;
using Flynx.Api.Models;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Services;

public record RouteEstimate(double DistanceKm, int FlightMinutes, decimal BillableHours, bool WithinRange, double RangeKm);

/// <summary>
/// Charter pricing. Fare = billable hours × legs × hourly rate
///   + insurance (per passenger per leg, FR-09)
///   − membership discount (FR-28)
///   − reward points redeemed (FR-30).
/// Flight time comes from the great-circle distance and the aircraft's cruise speed.
/// </summary>
public class PricingService(IOptions<BookingOptions> options)
{
    private readonly BookingOptions _opt = options.Value;

    public BookingOptions Settings => _opt;

    public RouteEstimate EstimateRoute(Airport origin, Airport destination, Aircraft aircraft)
    {
        var km = Geo.DistanceKm((double)origin.Latitude, (double)origin.Longitude,
                                (double)destination.Latitude, (double)destination.Longitude);
        var speedKmh = aircraft.CruiseSpeedKts * Geo.KmPerNauticalMile;
        var minutes = (int)Math.Ceiling(km / speedKmh * 60) + _opt.TaxiAllowanceMinutes;
        var hours = Math.Max(_opt.MinBillableHours, Math.Ceiling(minutes / 60m * 10m) / 10m);
        var rangeKm = aircraft.RangeNm * Geo.KmPerNauticalMile;
        return new RouteEstimate(Math.Round(km, 1), minutes, hours, km <= rangeKm, Math.Round(rangeKm, 0));
    }

    /// <summary>The time the aircraft is unavailable to others: prep before departure to turnaround after the last arrival.</summary>
    public (DateTime Start, DateTime End) BlockWindow(DateTime departUtc, DateTime? returnUtc, int flightMinutes)
    {
        var start = departUtc.AddMinutes(-_opt.PrepMinutes);
        var lastDeparture = returnUtc ?? departUtc;
        var end = lastDeparture.AddMinutes(flightMinutes + _opt.TurnaroundMinutes);
        return (start, end);
    }

    public FareQuoteDto Quote(Aircraft aircraft, Airport origin, Airport destination, TripType tripType, int pax,
        bool insured, SubscriptionTier? tier, int pointsRequested, int pointsBalance, RewardRule? rule)
    {
        var route = EstimateRoute(origin, destination, aircraft);
        var legs = tripType == TripType.RoundTrip ? 2 : 1;

        var baseFare = Math.Round(route.BillableHours * legs * aircraft.HourlyRate, 2);
        var insurance = insured ? _opt.InsurancePerPassengerPerLeg * pax * legs : 0m;
        var discountPercent = tier?.DiscountPercent ?? 0m;
        var discount = Math.Round(baseFare * discountPercent / 100m, 2);
        var subtotal = baseFare + insurance - discount;

        var maxRedeemable = 0;
        var pointsUsed = 0;
        var pointsValue = 0m;
        if (rule is not null && rule.PesoValuePerPoint > 0 && pointsBalance >= rule.MinRedeemPoints)
        {
            var cap = subtotal * rule.MaxRedeemPercent / 100m;
            maxRedeemable = Math.Min((int)Math.Floor(cap / rule.PesoValuePerPoint), pointsBalance);
            pointsUsed = Math.Clamp(pointsRequested, 0, maxRedeemable);
            if (pointsUsed > 0 && pointsUsed < rule.MinRedeemPoints) pointsUsed = 0;
            pointsValue = Math.Round(pointsUsed * rule.PesoValuePerPoint, 2);
        }

        var total = Math.Max(0, subtotal - pointsValue);
        var estimatedPoints = rule is null ? 0
            : (int)Math.Floor(total / 100m * rule.PointsPer100Php * (tier?.PointsMultiplier ?? 1m));

        return new FareQuoteDto
        {
            AircraftId = aircraft.Id,
            DistanceKm = route.DistanceKm,
            FlightMinutes = route.FlightMinutes,
            BillableHoursPerLeg = route.BillableHours,
            Legs = legs,
            HourlyRate = aircraft.HourlyRate,
            BaseFare = baseFare,
            InsurancePerPassenger = _opt.InsurancePerPassengerPerLeg,
            InsuranceFee = insurance,
            DiscountPercent = discountPercent,
            DiscountAmount = discount,
            TierName = tier?.Name,
            PointsRedeemed = pointsUsed,
            PointsDiscount = pointsValue,
            Total = total,
            PointsBalance = pointsBalance,
            MaxRedeemablePoints = maxRedeemable,
            PesoValuePerPoint = rule?.PesoValuePerPoint ?? 0,
            EstimatedPointsEarned = estimatedPoints,
            Available = route.WithinRange,
            UnavailableReason = route.WithinRange ? null
                : $"This route is {route.DistanceKm:N0} km but the aircraft's range is {route.RangeKm:N0} km.",
        };
    }
}
