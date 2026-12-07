namespace Flynx.Api.Services;

/// <summary>Booking, pricing and cancellation rules (appsettings "Booking" section).</summary>
public class BookingOptions
{
    public const string Section = "Booking";

    /// <summary>Earliest departure a customer can book, in hours from now.</summary>
    public int MinLeadHours { get; set; } = 2;
    public int MaxAdvanceDays { get; set; } = 365;
    /// <summary>How long an unpaid (PENDING) reservation holds the aircraft.</summary>
    public int HoldMinutes { get; set; } = 30;
    /// <summary>Aircraft preparation time blocked before departure.</summary>
    public int PrepMinutes { get; set; } = 60;
    /// <summary>Turnaround time blocked after each arrival.</summary>
    public int TurnaroundMinutes { get; set; } = 60;
    /// <summary>Taxi, climb and descent allowance added to each leg.</summary>
    public int TaxiAllowanceMinutes { get; set; } = 15;
    /// <summary>Charter operators bill at least this many hours per leg.</summary>
    public decimal MinBillableHours { get; set; } = 1.0m;
    public decimal InsurancePerPassengerPerLeg { get; set; } = 1500m;
    /// <summary>Full refund when cancelled at least this many hours before departure.</summary>
    public int FullRefundHours { get; set; } = 48;
    /// <summary>Partial refund window; online cancellation closes after this.</summary>
    public int PartialRefundHours { get; set; } = 24;
    public int PartialRefundPercent { get; set; } = 50;
    /// <summary>Confirmed flights are completed automatically this long after the aircraft is released.</summary>
    public int AutoCompleteAfterHours { get; set; } = 2;
    /// <summary>FLYNX's share of the charter fare (owners receive the rest).</summary>
    public decimal CommissionPercent { get; set; } = 10m;
}

public class LiveFlightOptions
{
    public const string Section = "LiveFlight";
    public bool SimulatorEnabled { get; set; } = true;
    public int TickSeconds { get; set; } = 30;
    /// <summary>A MANUAL update overrides the simulator for this many minutes.</summary>
    public int ManualOverrideMinutes { get; set; } = 15;
}

public class EmailOptions
{
    public const string Section = "Email";
    public string? SmtpHost { get; set; }
    public int SmtpPort { get; set; } = 587;
    public bool UseSsl { get; set; } = true;
    public string? Username { get; set; }
    public string? Password { get; set; }
    public string FromAddress { get; set; } = "no-reply@flynx.test";
    public string FromName { get; set; } = "FLYNX Charters";
    /// <summary>Public URL of the Next.js frontend, used in email links.</summary>
    public string FrontendUrl { get; set; } = "http://localhost:3000";
}
