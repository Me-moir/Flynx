using Microsoft.AspNetCore.Mvc;

namespace Flynx.Api.Common;

/// <summary>
/// Shapes the automatic 400 response that [ApiController] sends when Data Annotations fail,
/// so the frontend can show each message under the right input.
/// </summary>
public static class ValidationResponses
{
    public static IActionResult Create(ActionContext context)
    {
        var parameterNames = context.ActionDescriptor.Parameters.Select(p => p.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var errors = new Dictionary<string, List<string>>(StringComparer.Ordinal);

        foreach (var (key, entry) in context.ModelState)
        {
            if (entry.Errors.Count == 0) continue;
            var field = NormalizeKey(key, parameterNames);
            foreach (var error in entry.Errors)
            {
                var message = Friendly(error.ErrorMessage, error.Exception, field);
                if (!errors.TryGetValue(field, out var list)) errors[field] = list = [];
                if (!list.Contains(message)) list.Add(message);
            }
        }

        // "The body is required" is noise when there are field errors as well.
        if (errors.Count > 1) errors.Remove("");

        var problem = new ValidationProblemDetails(errors.ToDictionary(e => e.Key, e => e.Value.ToArray()))
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Please correct the highlighted fields.",
            Type = "https://tools.ietf.org/html/rfc9110#section-15.5.1",
            Instance = context.HttpContext.Request.Path,
        };
        return new BadRequestObjectResult(problem) { ContentTypes = { "application/problem+json" } };
    }

    private static string NormalizeKey(string key, HashSet<string> parameterNames)
    {
        if (key.StartsWith("$.")) key = key[2..];
        else if (key == "$") key = "";
        if (parameterNames.Contains(key)) return "";
        foreach (var name in parameterNames)
        {
            if (key.StartsWith(name + ".", StringComparison.OrdinalIgnoreCase)) key = key[(name.Length + 1)..];
        }
        return key.Length > 0 ? char.ToLowerInvariant(key[0]) + key[1..] : key;
    }

    private static string Friendly(string message, Exception? exception, string field)
    {
        if (string.IsNullOrWhiteSpace(message) && exception is not null) return "This value is not valid.";
        if (message.StartsWith("The JSON value could not be converted", StringComparison.Ordinal) ||
            message.StartsWith("The JSON object contains", StringComparison.Ordinal))
            return "This value is not valid.";
        if (field == "" && message.Contains("field is required", StringComparison.Ordinal))
            return "The request is missing or not valid JSON.";
        return message;
    }
}
