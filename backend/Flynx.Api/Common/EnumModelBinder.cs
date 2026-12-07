using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace Flynx.Api.Common;

/// <summary>
/// Lets query-string enums use the same UPPER_SNAKE_CASE text as JSON (e.g. ?tripType=ROUND_TRIP).
/// JSON bodies are handled by the System.Text.Json enum converter instead.
/// </summary>
public class UpperSnakeEnumModelBinderProvider : IModelBinderProvider
{
    public IModelBinder? GetBinder(ModelBinderProviderContext context)
    {
        var type = Nullable.GetUnderlyingType(context.Metadata.ModelType) ?? context.Metadata.ModelType;
        if (!type.IsEnum || context.BindingInfo.BindingSource == BindingSource.Body) return null;
        return new UpperSnakeEnumModelBinder(type);
    }
}

public class UpperSnakeEnumModelBinder(Type enumType) : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext bindingContext)
    {
        var value = bindingContext.ValueProvider.GetValue(bindingContext.ModelName);
        if (value == ValueProviderResult.None) return Task.CompletedTask;

        bindingContext.ModelState.SetModelValue(bindingContext.ModelName, value);
        var text = value.FirstValue?.Trim();
        if (string.IsNullOrEmpty(text)) return Task.CompletedTask; // stays null / default

        var normalized = text.Replace("_", "").Replace("-", "");
        if (!normalized.Any(char.IsDigit) && Enum.TryParse(enumType, normalized, ignoreCase: true, out var result))
            bindingContext.Result = ModelBindingResult.Success(result);
        else
            bindingContext.ModelState.TryAddModelError(bindingContext.ModelName, $"'{text}' is not a valid value.");
        return Task.CompletedTask;
    }
}
