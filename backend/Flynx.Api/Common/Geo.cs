namespace Flynx.Api.Common;

/// <summary>Great-circle helpers for route distance, flight time and simulated positions.</summary>
public static class Geo
{
    private const double EarthRadiusKm = 6371.0;
    public const double KmPerNauticalMile = 1.852;

    public static double ToRad(double deg) => deg * Math.PI / 180.0;
    public static double ToDeg(double rad) => rad * 180.0 / Math.PI;

    /// <summary>Haversine distance in kilometres.</summary>
    public static double DistanceKm(double lat1, double lon1, double lat2, double lon2)
    {
        var dLat = ToRad(lat2 - lat1);
        var dLon = ToRad(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return 2 * EarthRadiusKm * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }

    /// <summary>Point at <paramref name="fraction"/> (0..1) of the great-circle path between two points.</summary>
    public static (double Lat, double Lon) Interpolate(double lat1, double lon1, double lat2, double lon2, double fraction)
    {
        fraction = Math.Clamp(fraction, 0, 1);
        double φ1 = ToRad(lat1), λ1 = ToRad(lon1), φ2 = ToRad(lat2), λ2 = ToRad(lon2);
        var d = DistanceKm(lat1, lon1, lat2, lon2) / EarthRadiusKm;
        if (d < 1e-9) return (lat1, lon1);

        var a = Math.Sin((1 - fraction) * d) / Math.Sin(d);
        var b = Math.Sin(fraction * d) / Math.Sin(d);
        var x = a * Math.Cos(φ1) * Math.Cos(λ1) + b * Math.Cos(φ2) * Math.Cos(λ2);
        var y = a * Math.Cos(φ1) * Math.Sin(λ1) + b * Math.Cos(φ2) * Math.Sin(λ2);
        var z = a * Math.Sin(φ1) + b * Math.Sin(φ2);
        return (ToDeg(Math.Atan2(z, Math.Sqrt(x * x + y * y))), ToDeg(Math.Atan2(y, x)));
    }

    /// <summary>Initial bearing in degrees (0..359) from point 1 to point 2.</summary>
    public static int Bearing(double lat1, double lon1, double lat2, double lon2)
    {
        double φ1 = ToRad(lat1), φ2 = ToRad(lat2), Δλ = ToRad(lon2 - lon1);
        var y = Math.Sin(Δλ) * Math.Cos(φ2);
        var x = Math.Cos(φ1) * Math.Sin(φ2) - Math.Sin(φ1) * Math.Cos(φ2) * Math.Cos(Δλ);
        return (int)Math.Round((ToDeg(Math.Atan2(y, x)) + 360) % 360) % 360;
    }
}
