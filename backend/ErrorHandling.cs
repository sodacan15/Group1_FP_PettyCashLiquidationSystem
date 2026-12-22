using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

/// <summary>Central error handler, mirroring src/middleware.js errorHandler.</summary>
public static class ErrorHandling
{
    public static void UseErrorHandling(this WebApplication app)
    {
        app.Use(async (ctx, next) =>
        {
            try
            {
                await next();
            }
            catch (AppError err)
            {
                await Write(ctx, err);
            }
            catch (BadHttpRequestException)
            {
                await Write(ctx, new AppError(400, "Malformed JSON body.", "BAD_JSON"));
            }
            catch (SqliteException sq)
            {
                await Write(ctx, TranslateSqlite(sq));
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex);
                await Write(ctx, new AppError(500, "Unexpected server error.", "INTERNAL"));
            }
        });
    }

    private static AppError TranslateSqlite(SqliteException ex)
    {
        var unique = Regex.Match(ex.Message, @"UNIQUE constraint failed: (\w+)\.(\w+)");
        if (unique.Success)
            return new AppError(409, $"Duplicate value: {unique.Groups[2].Value.Replace('_', ' ')} already exists.", "DUPLICATE");
        if (ex.Message.Contains("FOREIGN KEY", StringComparison.Ordinal))
            return new AppError(409, "Operation blocked: record is referenced by other records.", "IN_USE");
        return new AppError(400, "Data violates a database constraint.", "CONSTRAINT");
    }

    private static async Task Write(HttpContext ctx, AppError err)
    {
        if (ctx.Response.HasStarted) return;
        ctx.Response.StatusCode = err.Status;
        ctx.Response.ContentType = "application/json";
        await ctx.Response.WriteAsJsonAsync(new
        {
            error = new { code = err.Code, message = err.Message, fields = err.Fields }
        });
    }
}
