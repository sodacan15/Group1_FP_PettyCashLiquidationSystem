using System.Text.Json;

namespace PettyCash.Api;

public static class Json
{
    /// <summary>Reads the request body as a JSON element; an empty body counts as {} and malformed JSON is 400 BAD_JSON.</summary>
    public static async Task<JsonElement> ReadBody(HttpContext ctx)
    {
        if (ctx.Request.ContentLength is 0 or null) return default;
        try
        {
            using var doc = await JsonDocument.ParseAsync(ctx.Request.Body);
            return doc.RootElement.Clone();
        }
        catch (JsonException)
        {
            throw new AppError(400, "Malformed JSON body.", "BAD_JSON");
        }
    }
}
