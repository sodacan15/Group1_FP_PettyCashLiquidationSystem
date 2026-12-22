using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.Extensions.FileProviders;
using PettyCash.Api;

if (args.Contains("--init-db"))
{
    DbInit.Run(args.Contains("--reset"));
    return;
}

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://localhost:{Config.Port}");

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "pettycash.sid";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = false;
        options.Events.OnRedirectToLogin = ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return ctx.Response.WriteAsJsonAsync(new
            {
                error = new { code = "UNAUTHENTICATED", message = "Please log in to continue.", fields = (object?)null }
            });
        };
        options.Events.OnRedirectToAccessDenied = ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
            return ctx.Response.WriteAsJsonAsync(new
            {
                error = new { code = "FORBIDDEN", message = "Access denied.", fields = (object?)null }
            });
        };
    });
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseErrorHandling();

var publicDir = Path.Combine(Config.Root, "public");
var provider = new PhysicalFileProvider(publicDir);
app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = provider });
app.UseStaticFiles(new StaticFileOptions { FileProvider = provider });

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", () =>
{
    using var conn = Db.Open();
    return Results.Json(new { status = "ok" });
});
AuthRoutes.Map(app);

var api = app.MapGroup("/api").RequireAuthorization();
DashboardRoutes.Map(api);
AdvanceRoutes.Map(api);
LiquidationRoutes.Map(api);
LookupRoutes.Map(api);

app.Run();

// Exposed so the integration tests can boot the app with WebApplicationFactory.
public partial class Program { }
