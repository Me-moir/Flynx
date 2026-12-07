using System.Net;
using System.Net.Mail;
using System.Threading.Channels;
using Flynx.Api.Models;
using Flynx.Api.Validation;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Services;

public record EmailMessage(string To, string Subject, string HtmlBody);

/// <summary>In-memory queue so requests never wait for the mail server.</summary>
public class EmailQueue
{
    private readonly Channel<EmailMessage> _channel = Channel.CreateBounded<EmailMessage>(
        new BoundedChannelOptions(500) { FullMode = BoundedChannelFullMode.DropOldest });

    public void Enqueue(EmailMessage message) => _channel.Writer.TryWrite(message);
    public ChannelReader<EmailMessage> Reader => _channel.Reader;
}

/// <summary>
/// Sends queued emails through SMTP when "Email:SmtpHost" is configured.
/// Otherwise each email is written to the log, which is enough for a demo.
/// </summary>
public class EmailSenderService(EmailQueue queue, IOptions<EmailOptions> options, ILogger<EmailSenderService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var opt = options.Value;
        await foreach (var message in queue.Reader.ReadAllAsync(stoppingToken))
        {
            if (string.IsNullOrWhiteSpace(opt.SmtpHost))
            {
                logger.LogInformation("Email (not sent — SMTP not configured) to {To}: {Subject}", message.To, message.Subject);
                continue;
            }
            try
            {
                using var client = new SmtpClient(opt.SmtpHost, opt.SmtpPort) { EnableSsl = opt.UseSsl };
                if (!string.IsNullOrWhiteSpace(opt.Username))
                    client.Credentials = new NetworkCredential(opt.Username, opt.Password);
                using var mail = new MailMessage
                {
                    From = new MailAddress(opt.FromAddress, opt.FromName),
                    Subject = message.Subject,
                    Body = message.HtmlBody,
                    IsBodyHtml = true,
                };
                mail.To.Add(message.To);
                await client.SendMailAsync(mail, stoppingToken);
                logger.LogInformation("Email sent to {To}: {Subject}", message.To, message.Subject);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Could not send email to {To}", message.To);
            }
        }
    }
}

/// <summary>Booking and account notifications (FR-38: confirmation by email).</summary>
public class NotificationService(EmailQueue queue, IOptions<EmailOptions> options)
{
    private string Link(string path) => options.Value.FrontendUrl.TrimEnd('/') + path;

    private static string Layout(string title, string body) => $"""
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;color:#14213d">
          <h2 style="margin:0 0 4px;letter-spacing:.08em">FLYNX</h2>
          <p style="margin:0 0 20px;color:#6b7280">Private jet &amp; helicopter charters</p>
          <h3>{WebUtility.HtmlEncode(title)}</h3>
          {body}
          <p style="color:#9ca3af;font-size:12px;margin-top:28px">All times are Philippine Time (UTC+8). This is an automated message.</p>
        </div>
        """;

    private static string Trip(Reservation r) =>
        $"""
        <table style="border-collapse:collapse;width:100%">
          <tr><td style="padding:4px 0;color:#6b7280">Booking reference</td><td><b>{r.BookingRef}</b></td></tr>
          <tr><td style="padding:4px 0;color:#6b7280">Route</td><td>{r.OriginAirport?.Code} → {r.DestAirport?.Code}{(r.TripType == TripType.RoundTrip ? " (round trip)" : "")}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280">Departure</td><td>{Clock.FormatPh(r.DepartAt)}</td></tr>
          {(r.ReturnAt is { } ret ? $"<tr><td style=\"padding:4px 0;color:#6b7280\">Return</td><td>{Clock.FormatPh(ret)}</td></tr>" : "")}
          <tr><td style="padding:4px 0;color:#6b7280">Aircraft</td><td>{WebUtility.HtmlEncode(r.Aircraft?.Model)} ({r.Aircraft?.RegistrationNo})</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280">Passengers</td><td>{r.PaxCount}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280">Total</td><td>₱{r.TotalAmount:N2}</td></tr>
        </table>
        """;

    private void Send(User? user, string subject, string body)
    {
        if (user is null || string.IsNullOrWhiteSpace(user.Email)) return;
        queue.Enqueue(new EmailMessage(user.Email, subject, Layout(subject, body)));
    }

    public void ReservationCreated(Reservation r) => Send(r.User,
        $"Complete your payment for booking {r.BookingRef}",
        $"<p>Hi {WebUtility.HtmlEncode(r.User?.FirstName)}, your aircraft is on hold until " +
        $"<b>{(r.HoldExpiresAt is { } h ? Clock.FormatPh(h) : "-")}</b>. Pay before then to confirm.</p>{Trip(r)}" +
        $"<p><a href=\"{Link($"/trips/{r.Id}/pay")}\">Pay now</a></p>");

    public void ReservationConfirmed(Reservation r) => Send(r.User,
        $"Booking {r.BookingRef} is confirmed",
        $"<p>Your charter is confirmed. Your e-ticket is ready.</p>{Trip(r)}" +
        $"<p><a href=\"{Link($"/trips/{r.Id}/ticket")}\">View e-ticket</a></p>");

    public void ReservationCancelled(Reservation r, decimal refund) => Send(r.User,
        $"Booking {r.BookingRef} is cancelled",
        $"<p>Your booking was cancelled{(string.IsNullOrWhiteSpace(r.CancellationReason) ? "" : $": {WebUtility.HtmlEncode(r.CancellationReason)}")}.</p>" +
        (refund > 0 ? $"<p>A refund of <b>₱{refund:N2}</b> has been sent to your original payment method.</p>" : "") + Trip(r));

    public void ReservationCompleted(Reservation r, int points) => Send(r.User,
        $"Thanks for flying with FLYNX ({r.BookingRef})",
        $"<p>We hope you enjoyed your flight.{(points > 0 ? $" You earned <b>{points:N0} reward points</b>." : "")}</p>{Trip(r)}");

    public void OwnerVerificationChanged(Owner owner) => Send(owner.User,
        $"Operator verification: {owner.VerificationStatus.ToString().ToLowerInvariant()}",
        $"<p>Your operator account is now <b>{owner.VerificationStatus.ToString().ToLowerInvariant()}</b>.</p>" +
        (string.IsNullOrWhiteSpace(owner.VerificationNotes) ? "" : $"<p>Notes: {WebUtility.HtmlEncode(owner.VerificationNotes)}</p>") +
        $"<p><a href=\"{Link("/owner")}\">Open the owner portal</a></p>");

    public void PaymentReceipt(User user, Payment p) => Send(user,
        $"Payment receipt {p.GatewayRef}",
        $"<p>We received <b>₱{p.Amount:N2}</b> via {WebUtility.HtmlEncode(p.MethodDetail)}.</p>" +
        $"<p>{WebUtility.HtmlEncode(p.Description)}</p>");
}
