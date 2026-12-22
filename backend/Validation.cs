using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PettyCash.Api;

public sealed class Rule
{
    public string Label { get; init; } = "";
    public bool Required { get; init; }
    public int? Max { get; init; }
    public Regex? Pattern { get; init; }
    public string? PatternMsg { get; init; }
    /// <summary>"money", "date" or "id".</summary>
    public string? Type { get; init; }
}

/// <summary>Input validation, mirroring src/validate.js: returns cleaned values or throws 400 VALIDATION.</summary>
public static class Validation
{
    public static bool IsDate(string? s)
    {
        if (string.IsNullOrEmpty(s) || !Regex.IsMatch(s, @"^\d{4}-\d{2}-\d{2}$")) return false;
        return DateTime.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);
    }

    public static Dictionary<string, object?> Clean(JsonElement body, Dictionary<string, Rule> rules)
    {
        var errors = new Dictionary<string, string>();
        var output = new Dictionary<string, object?>();

        foreach (var (field, rule) in rules)
        {
            JsonElement? element = null;
            if (body.ValueKind == JsonValueKind.Object && body.TryGetProperty(field, out var found)) element = found;
            var raw = element is null ? null : ElementToString(element.Value);
            if (raw is not null) raw = raw.Trim();
            var empty = raw is null or "";

            if (empty)
            {
                if (rule.Required) errors[field] = $"{rule.Label} is required.";
                else output[field] = "";
                continue;
            }

            switch (rule.Type)
            {
                case "money":
                {
                    if (!double.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out var n) || !double.IsFinite(n) || n <= 0)
                        errors[field] = $"{rule.Label} must be a positive number.";
                    else if (n > 1_000_000)
                        errors[field] = $"{rule.Label} must not exceed 1,000,000.00.";
                    else
                        output[field] = Math.Round(n, 2);
                    break;
                }
                case "date":
                    if (!IsDate(raw)) errors[field] = $"{rule.Label} must be a valid date (YYYY-MM-DD).";
                    else output[field] = raw;
                    break;
                case "id":
                    if (!long.TryParse(raw, out var id) || id <= 0) errors[field] = $"{rule.Label} is invalid.";
                    else output[field] = id;
                    break;
                default:
                    var text = raw!;
                    if (rule.Max is { } max && text.Length > max) errors[field] = $"{rule.Label} must be at most {max} characters.";
                    else if (rule.Pattern is not null && !rule.Pattern.IsMatch(text)) errors[field] = rule.PatternMsg ?? $"{rule.Label} is invalid.";
                    else output[field] = text;
                    break;
            }
        }

        if (errors.Count > 0) throw new AppError(400, "Validation failed.", "VALIDATION", errors);
        return output;
    }

    public static long ParseId(string? raw)
    {
        if (!long.TryParse(raw, out var id) || id <= 0)
            throw new AppError(400, "Invalid ID supplied.", "INVALID_ID");
        return id;
    }

    private static string? ElementToString(JsonElement element) => element.ValueKind switch
    {
        JsonValueKind.String => element.GetString(),
        JsonValueKind.Number => element.GetRawText(),
        JsonValueKind.True => "true",
        JsonValueKind.False => "false",
        JsonValueKind.Null => null,
        _ => element.GetRawText()
    };
}
