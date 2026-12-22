using System.Text.Json;

namespace PettyCash.Api;

public static class Json
{
    /// <summary>Reads the request body as a JSON element; an empty body counts as {} and malformed JSON is 400 BAD_JSON.</summary>
    public static async Task<JsonElement> ReadBody(HttpContext ctx)
    {
        using var buffer = new MemoryStream();
        await ctx.Request.Body.CopyToAsync(buffer);
        if (buffer.Length == 0) return default;
        buffer.Position = 0;
        try
        {
            using var doc = await JsonDocument.ParseAsync(buffer);
            return doc.RootElement.Clone();
        }
        catch (JsonException)
        {
            throw new AppError(400, "Malformed JSON body.", "BAD_JSON");
        }
    }
}
