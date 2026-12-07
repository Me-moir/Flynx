using System.ComponentModel.DataAnnotations;
using Flynx.Api.Models;
using Flynx.Api.Validation;

namespace Flynx.Api.Dtos;

/// <summary>Price check before booking (also the base of a booking request).</summary>
public class QuoteRequest : IValidatableObject
{
    [Required(ErrorMessage = "Choose an aircraft.")]
    public Guid? AircraftId { get; set; }

    [Required(ErrorMessage = "Choose the departure airport.")]
    public Guid? OriginAirportId { get; set; }

    [Required(ErrorMessage = "Choose the destination airport.")]
    public Guid? DestAirportId { get; set; }

    [Required(ErrorMessage = "Choose one-way or round trip.")]
    public TripType? TripType { get; set; } = Models.TripType.OneWay;

    [Required(ErrorMessage = "Departure date and time are required.")]
    public DateTimeOffset? DepartAt { get; set; }

    public DateTimeOffset? ReturnAt { get; set; }

    [Required(ErrorMessage = "Number of passengers is required.")]
    [Range(1, 50, ErrorMessage = "Passengers must be between 1 and 50.")]
    public int? PaxCount { get; set; }

    /// <summary>FR-09: optional trip insurance.</summary>
    public bool Insured { get; set; }

    [Range(0, 10_000_000, ErrorMessage = "Points to redeem cannot be negative.")]
    public int PointsToRedeem { get; set; }

    public virtual IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        // BR-02: origin and destination must differ
        if (OriginAirportId is not null && OriginAirportId == DestAirportId)
            yield return new ValidationResult("Origin and destination must be different airports.", ["destAirportId"]);

        if (TripType == Models.TripType.RoundTrip)
        {
            if (ReturnAt is null)
                yield return new ValidationResult("Return date and time are required for a round trip.", ["returnAt"]);
            else if (DepartAt is not null && ReturnAt <= DepartAt)
                yield return new ValidationResult("Return must be after the outbound departure.", ["returnAt"]);
        }
    }
}

/// <summary>Create a reservation (FR-07) with the passenger manifest.</summary>
public class CreateReservationRequest : QuoteRequest
{
    /// <summary>Admins only: book on behalf of this customer. Customers always book for themselves.</summary>
    public Guid? CustomerId { get; set; }

    [StringLength(500, ErrorMessage = "Special requests must be at most 500 characters.")]
    public string? SpecialRequests { get; set; }

    [Required(ErrorMessage = "Add the passenger list.")]
    public List<PassengerRequest>? Passengers { get; set; }

    public override IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        foreach (var result in base.Validate(validationContext)) yield return result;

        if (Passengers is not null && PaxCount is not null && Passengers.Count != PaxCount)
            yield return new ValidationResult(
                PaxCount == 1 ? "Enter the passenger's details." : $"Enter the details of all {PaxCount} passengers.", ["passengers"]);
    }
}

public class PassengerRequest : IValidatableObject
{
    [Required(ErrorMessage = "Passenger name is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Passenger name must be 2–100 characters.")]
    public string? FullName { get; set; }

    public DateOnly? BirthDate { get; set; }

    [StringLength(60, ErrorMessage = "Must be at most {1} characters.")]
    public string? Nationality { get; set; }

    [StringLength(30, ErrorMessage = "Must be at most {1} characters.")]
    public string? IdDocumentNo { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (BirthDate is { } d && d > Clock.TodayPh)
            yield return new ValidationResult("Birth date cannot be in the future.", ["birthDate"]);
    }
}

public class FareQuoteDto
{
    public Guid AircraftId { get; set; }
    public double DistanceKm { get; set; }
    public int FlightMinutes { get; set; }
    public decimal BillableHoursPerLeg { get; set; }
    public int Legs { get; set; }
    public decimal HourlyRate { get; set; }
    public decimal BaseFare { get; set; }
    public decimal InsurancePerPassenger { get; set; }
    public decimal InsuranceFee { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public string? TierName { get; set; }
    public int PointsRedeemed { get; set; }
    public decimal PointsDiscount { get; set; }
    public decimal Total { get; set; }
    public string Currency { get; set; } = "PHP";
    public DateTime? DepartAt { get; set; }
    public DateTime? ArrivalAt { get; set; }
    public DateTime? ReturnAt { get; set; }
    public DateTime? ReturnArrivalAt { get; set; }
    public int PointsBalance { get; set; }
    public int MaxRedeemablePoints { get; set; }
    public decimal PesoValuePerPoint { get; set; }
    public int EstimatedPointsEarned { get; set; }
    public bool Available { get; set; } = true;
    public string? UnavailableReason { get; set; }
}

public class PassengerDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = "";
    public DateOnly? BirthDate { get; set; }
    public string? Nationality { get; set; }
    public string? IdDocumentNo { get; set; }
    public bool IsLead { get; set; }
}

public class ReservationDto
{
    public Guid Id { get; set; }
    public string BookingRef { get; set; } = "";
    public ReservationStatus Status { get; set; }
    public TripType TripType { get; set; }
    public DateTime DepartAt { get; set; }
    public DateTime ArrivalAt { get; set; }
    public DateTime? ReturnAt { get; set; }
    public DateTime? ReturnArrivalAt { get; set; }
    public int EstFlightMinutes { get; set; }
    public decimal DistanceKm { get; set; }
    public int PaxCount { get; set; }
    public bool Insured { get; set; }
    public decimal BaseFare { get; set; }
    public decimal InsuranceFee { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public int PointsRedeemed { get; set; }
    public decimal PointsDiscount { get; set; }
    public decimal TotalAmount { get; set; }
    public string Currency { get; set; } = "PHP";
    public string? SpecialRequests { get; set; }
    public DateTime? HoldExpiresAt { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public UserSummaryDto Customer { get; set; } = new();
    public AircraftSummaryDto Aircraft { get; set; } = new();
    public AirportSummaryDto Origin { get; set; } = new();
    public AirportSummaryDto Destination { get; set; } = new();
    public List<PassengerDto> Passengers { get; set; } = [];
    public List<PaymentDto> Payments { get; set; } = [];
    public decimal AmountPaid { get; set; }
    public decimal AmountRefunded { get; set; }
    public int PointsEarned { get; set; }
    public bool CanPay { get; set; }
    public bool CanCancel { get; set; }
    public bool CanComplete { get; set; }
    public bool CanEditDetails { get; set; }
}

/// <summary>Customer edit of a booking: special requests and passenger names (before departure).</summary>
public class UpdateReservationDetailsRequest
{
    [StringLength(500, ErrorMessage = "Special requests must be at most 500 characters.")]
    public string? SpecialRequests { get; set; }

    [Required(ErrorMessage = "Add the passenger list.")]
    public List<PassengerRequest>? Passengers { get; set; }
}

/// <summary>Admin reschedule / notes update of a reservation.</summary>
public class AdminUpdateReservationRequest : IValidatableObject
{
    [Required(ErrorMessage = "Departure date and time are required.")]
    public DateTimeOffset? DepartAt { get; set; }

    public DateTimeOffset? ReturnAt { get; set; }

    [StringLength(500, ErrorMessage = "Must be at most {1} characters.")]
    public string? SpecialRequests { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ReturnAt is not null && DepartAt is not null && ReturnAt <= DepartAt)
            yield return new ValidationResult("Return must be after the outbound departure.", ["returnAt"]);
    }
}

public class CancelReservationRequest
{
    [Required(ErrorMessage = "Tell us why you are cancelling.")]
    [StringLength(255, MinimumLength = 3, ErrorMessage = "Reason must be 3–255 characters.")]
    public string? Reason { get; set; }
}

public class CancellationPreviewDto
{
    public bool CanCancel { get; set; }
    public int RefundPercent { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal RefundAmount { get; set; }
    public int PointsRestored { get; set; }
    public string Message { get; set; } = "";
}

public class TicketDto
{
    public ReservationDto Reservation { get; set; } = new();
    public List<CrewPublicDto> Crew { get; set; } = [];
    public string OperatorName { get; set; } = "";
    public string? OperatorPhone { get; set; }
    public DateTime IssuedAt { get; set; }
}

/// <summary>Public result of scanning an e-ticket QR code — no personal data.</summary>
public class BookingVerificationDto
{
    public string BookingRef { get; set; } = "";
    public ReservationStatus Status { get; set; }
    public bool Valid { get; set; }
    public TripType TripType { get; set; }
    public string OriginCode { get; set; } = "";
    public string OriginCity { get; set; } = "";
    public string DestinationCode { get; set; } = "";
    public string DestinationCity { get; set; } = "";
    public DateTime DepartAt { get; set; }
    public DateTime? ReturnAt { get; set; }
    public string AircraftModel { get; set; } = "";
    public string RegistrationNo { get; set; } = "";
    public int PaxCount { get; set; }
}
