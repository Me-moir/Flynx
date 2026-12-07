namespace Flynx.Api.Common;

/// <summary>A business rule was broken; returned to the client as a ProblemDetails response.</summary>
public class AppException(string message, int statusCode = StatusCodes.Status400BadRequest, string? title = null)
    : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string? Title { get; } = title;
}

public class NotFoundException(string message) : AppException(message, StatusCodes.Status404NotFound, "Not found");

public class ForbiddenException(string message) : AppException(message, StatusCodes.Status403Forbidden, "Not allowed");

public class ConflictException(string message) : AppException(message, StatusCodes.Status409Conflict, "Conflict");

/// <summary>
/// A business rule failed for a specific form field (e.g. passenger count above seat capacity).
/// Returned as a 400 ValidationProblemDetails so the UI can show the message next to the field.
/// </summary>
public class FieldValidationException : Exception
{
    public Dictionary<string, string[]> Errors { get; }

    public FieldValidationException(string field, string message) : base(message)
    {
        Errors = new Dictionary<string, string[]> { [field] = [message] };
    }

    public FieldValidationException(Dictionary<string, string[]> errors)
        : base(errors.Values.SelectMany(v => v).FirstOrDefault() ?? "Validation failed")
    {
        Errors = errors;
    }
}
