using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

namespace PettyCash.Api;

public static class AuthRoutes
{
    public static void Map(WebApplication app)
    {
        var g = app.MapGroup("/api/auth");

        g.MapPost("/login", async (HttpContext ctx) =>
        {
            var body = await Json.ReadBody(ctx);
            var d = Validation.Clean(body, new Dictionary<string, Rule>
            {
                ["username"] = new() { Label = "Username", Required = true, Max = 50 },
                ["password"] = new() { Label = "Password", Required = true, Max = 100 }
            });
            using var conn = Db.Open();
            var user = Db.QueryOne(conn, "SELECT * FROM users WHERE username = @u", ("u", d["username"]));
            if (user is null || !BCrypt.Net.BCrypt.Verify((string)d["password"]!, (string)user["password_hash"]!))
                throw new AppError(401, "Invalid username or password.", "BAD_CREDENTIALS");

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, Convert.ToString(user["id"])!),
                new(ClaimTypes.Name, (string)user["username"]!),
                new("full_name", (string)user["full_name"]!),
                new(ClaimTypes.Role, (string)user["role"]!)
            };
            var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
            // SignInAsync issues a fresh cookie, which prevents session fixation like the Node version.
            await ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
            return Results.Json(new { id = user["id"], username = user["username"], full_name = user["full_name"], role = user["role"] });
        });

        g.MapPost("/logout", async (HttpContext ctx) =>
        {
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Json(new { ok = true });
        });

        g.MapGet("/me", (HttpContext ctx) =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true)
                throw new AppError(401, "Not logged in.", "UNAUTHENTICATED");
            return Results.Json(new
            {
                id = long.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0,
                username = ctx.User.FindFirstValue(ClaimTypes.Name),
                full_name = ctx.User.FindFirstValue("full_name"),
                role = ctx.User.FindFirstValue(ClaimTypes.Role)
            });
        });
    }
}
