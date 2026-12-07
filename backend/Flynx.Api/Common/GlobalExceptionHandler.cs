using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Flynx.Api.Common;

/// <summary>
/// Turns every exception into a clean JSON ProblemDetails response, so the app never shows a
/// crash page. Database constraint violations become friendly 400/409 messages.
/// </summary>
public class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, IHostEnvironment env) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        ProblemDetails problem = exception switch
        {
            FieldValidationException fv => new ValidationProblemDetails(fv.Errors)
            {
                Title = "Please correct the highlighted fields.",
                Status = StatusCodes.Status400BadRequest,
            },
            AppException app => new ProblemDetails
            {
                Title = app.Title ?? "The request could not be completed.",
                Detail = app.Message,
                Status = app.StatusCode,
            },
            DbUpdateConcurrencyException => new ProblemDetails
            {
                Title = "Record changed",
                Detail = "This record was changed or removed by someone else. Refresh and try again.",
                Status = StatusCodes.Status409Conflict,
            },
            DbUpdateException { InnerException: PostgresException pg } => FromPostgres(pg),
            PostgresException pg => FromPostgres(pg),
            NpgsqlException or TimeoutException => new ProblemDetails
            {
                Title = "Database unavailable",
                Detail = "FLYNX could not reach the database. Check the Supabase connection and try again.",
                Status = StatusCodes.Status503ServiceUnavailable,
            },
            BadHttpRequestException bad => new ProblemDetails
            {
                Title = "Bad request",
                Detail = bad.Message,
                Status = StatusCodes.Status400BadRequest,
            },
            _ => new ProblemDetails
            {
                Title = "Unexpected server error",
                Detail = env.IsDevelopment() ? exception.Message : "Something went wrong. Please try again.",
                Status = StatusCodes.Status500InternalServerError,
            },
        };

        if (problem.Status >= 500) logger.LogError(exception, "Unhandled error on {Path}", context.Request.Path);
        else logger.LogInformation("Request to {Path} rejected: {Message}", context.Request.Path, problem.Detail ?? problem.Title);

        context.Response.StatusCode = problem.Status ?? 500;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsJsonAsync<object>(problem, ct);
        return true;
    }

    private static ProblemDetails FromPostgres(PostgresException pg) => pg.SqlState switch
    {
        PostgresErrorCodes.ForeignKeyViolation => new ProblemDetails
        {
            Title = "Record in use",
            Detail = "This record is still linked to other records (for example reservations or payments), so it cannot be deleted. Deactivate it instead.",
            Status = StatusCodes.Status409Conflict,
        },
        PostgresErrorCodes.UniqueViolation => new ProblemDetails
        {
            Title = "Duplicate value",
            Detail = $"A record with the same {DescribeUnique(pg.ConstraintName)} already exists.",
            Status = StatusCodes.Status409Conflict,
        },
        PostgresErrorCodes.ExclusionViolation => new ProblemDetails
        {
            Title = "Aircraft unavailable",
            Detail = "This aircraft is already reserved for an overlapping time. Choose another time or aircraft.",
            Status = StatusCodes.Status409Conflict,
        },
        PostgresErrorCodes.CheckViolation => new ProblemDetails
        {
            Title = "Invalid data",
            Detail = $"The data breaks a database rule ({pg.ConstraintName}).",
            Status = StatusCodes.Status400BadRequest,
        },
        PostgresErrorCodes.NotNullViolation => new ProblemDetails
        {
            Title = "Missing value",
            Detail = $"'{pg.ColumnName}' is required.",
            Status = StatusCodes.Status400BadRequest,
        },
        _ => new ProblemDetails
        {
            Title = "Database error",
            Detail = pg.MessageText,
            Status = StatusCodes.Status500InternalServerError,
        },
    };

    private static string DescribeUnique(string? constraint) => constraint switch
    {
        { } c when c.Contains("email") => "email address",
        { } c when c.Contains("registration_no") => "registration (tail) number",
        { } c when c.Contains("code") => "airport code",
        { } c when c.Contains("name") => "name",
        { } c when c.Contains("auth_user_id") => "sign-in account",
        { } c when c.Contains("booking_ref") => "booking reference",
        { } c when c.Contains("is_active") => "active flag (only one rule can be active)",
        _ => "value",
    };
}
