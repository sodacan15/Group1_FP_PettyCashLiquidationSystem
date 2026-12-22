using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace PettyCash.Api.Tests;

public class ApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public ApiTests(ApiFactory factory) => _factory = factory;

    private HttpClient NewClient() => _factory.CreateClient(new WebApplicationFactoryClientOptions
    {
        AllowAutoRedirect = false,
        HandleCookies = true
    });

    private static async Task Login(HttpClient client) =>
        (await client.PostAsJsonAsync("/api/auth/login", new { username = "admin", password = "Admin@123" }))
        .EnsureSuccessStatusCode();

    private static async Task<(HttpStatusCode Status, JsonElement Body)> Send(HttpClient client, HttpMethod method, string url, object? body = null)
    {
        using var req = new HttpRequestMessage(method, url);
        if (body is not null) req.Content = JsonContent.Create(body);
        var res = await client.SendAsync(req);
        var text = await res.Content.ReadAsStringAsync();
        var doc = string.IsNullOrWhiteSpace(text) ? default : JsonDocument.Parse(text).RootElement.Clone();
        return (res.StatusCode, doc);
    }

    private static string Str(JsonElement el, string prop) => el.GetProperty(prop).GetString()!;
    private static double Num(JsonElement el, string prop) => el.GetProperty(prop).GetDouble();

    [Fact]
    public async Task Unauthenticated_requests_are_rejected_and_login_works()
    {
        var client = NewClient();
        var r = await Send(client, HttpMethod.Get, "/api/advances");
        Assert.Equal(HttpStatusCode.Unauthorized, r.Status);
        Assert.Equal("UNAUTHENTICATED", Str(r.Body.GetProperty("error"), "code"));

        r = await Send(client, HttpMethod.Post, "/api/auth/login", new { username = "admin", password = "wrong" });
        Assert.Equal(HttpStatusCode.Unauthorized, r.Status);
        Assert.Equal("BAD_CREDENTIALS", Str(r.Body.GetProperty("error"), "code"));

        await Login(client);
        r = await Send(client, HttpMethod.Get, "/api/auth/me");
        Assert.Equal("System Administrator", Str(r.Body, "full_name"));
    }

    [Fact]
    public async Task Advance_validation_reports_field_errors()
    {
        var client = NewClient();
        await Login(client);

        var r = await Send(client, HttpMethod.Post, "/api/advances", new { });
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);
        Assert.True(r.Body.GetProperty("error").GetProperty("fields").TryGetProperty("voucher_no", out _));

        r = await Send(client, HttpMethod.Post, "/api/advances",
            new { voucher_no = "X-1", department_id = 1, custodian = "A", purpose = "p", amount = 2_000_000, date_issued = "2026-12-10" });
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);
        Assert.True(r.Body.GetProperty("error").GetProperty("fields").TryGetProperty("amount", out _));

        r = await Send(client, HttpMethod.Get, "/api/advances/abc");
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);
        Assert.Equal("INVALID_ID", Str(r.Body.GetProperty("error"), "code"));

        r = await Send(client, HttpMethod.Get, "/api/advances/9999");
        Assert.Equal(HttpStatusCode.NotFound, r.Status);
    }

    [Fact]
    public async Task Full_advance_lifecycle_with_liquidations()
    {
        var client = NewClient();
        await Login(client);

        var r = await Send(client, HttpMethod.Post, "/api/advances",
            new { voucher_no = "X-100", department_id = 1, custodian = "Tester", purpose = "Lifecycle", amount = 1000, date_issued = "2026-12-10" });
        Assert.Equal(HttpStatusCode.Created, r.Status);
        var id = r.Body.GetProperty("id").GetInt64();
        Assert.Equal("Pending", Str(r.Body, "status"));

        r = await Send(client, HttpMethod.Post, "/api/liquidations",
            new { advance_id = id, category_id = 1, or_number = "R1", description = "x", amount = 100, expense_date = "2026-12-11" });
        Assert.Equal(HttpStatusCode.Conflict, r.Status);
        Assert.Equal("NOT_APPROVED", Str(r.Body.GetProperty("error"), "code"));

        await Send(client, HttpMethod.Patch, $"/api/advances/{id}/status", new { status = "Approved" });

        r = await Send(client, HttpMethod.Post, "/api/liquidations",
            new { advance_id = id, category_id = 1, or_number = "R1", description = "x", amount = 400, expense_date = "2026-12-11" });
        Assert.Equal(HttpStatusCode.Created, r.Status);
        Assert.Equal("Partially Liquidated", Str(r.Body.GetProperty("advance"), "status"));
        Assert.Equal(600, Num(r.Body.GetProperty("advance"), "remaining_balance"));

        r = await Send(client, HttpMethod.Post, "/api/liquidations",
            new { advance_id = id, category_id = 1, or_number = "R2", description = "too much", amount = 700, expense_date = "2026-12-11" });
        Assert.Equal("EXCEEDS_ADVANCE", Str(r.Body.GetProperty("error"), "code"));

        r = await Send(client, HttpMethod.Post, "/api/liquidations",
            new { advance_id = id, category_id = 1, or_number = "R3", description = "early", amount = 10, expense_date = "2026-12-01" });
        Assert.Equal(HttpStatusCode.BadRequest, r.Status);

        r = await Send(client, HttpMethod.Put, $"/api/advances/{id}",
            new { voucher_no = "X-100", department_id = 1, custodian = "Tester", purpose = "Lifecycle", amount = 300, date_issued = "2026-12-10" });
        Assert.Equal("AMOUNT_BELOW_LIQUIDATED", Str(r.Body.GetProperty("error"), "code"));

        r = await Send(client, HttpMethod.Post, "/api/liquidations",
            new { advance_id = id, category_id = 2, or_number = "R2", description = "rest", amount = 600, expense_date = "2026-12-12" });
        Assert.Equal("Liquidated", Str(r.Body.GetProperty("advance"), "status"));
        Assert.Equal(0, Num(r.Body.GetProperty("advance"), "remaining_balance"));

        r = await Send(client, HttpMethod.Delete, $"/api/advances/{id}");
        Assert.Equal("HAS_LIQUIDATIONS", Str(r.Body.GetProperty("error"), "code"));

        r = await Send(client, HttpMethod.Patch, $"/api/advances/{id}/status", new { status = "Reconciled" });
        Assert.Equal(HttpStatusCode.OK, r.Status);
        r = await Send(client, HttpMethod.Patch, $"/api/advances/{id}/status", new { status = "Approved" });
        Assert.Equal("BAD_TRANSITION", Str(r.Body.GetProperty("error"), "code"));
    }

    [Fact]
    public async Task Lookups_block_duplicates_and_in_use_deletion()
    {
        var client = NewClient();
        await Login(client);

        var r = await Send(client, HttpMethod.Post, "/api/departments", new { code = "XT", name = "X Office" });
        Assert.Equal(HttpStatusCode.Created, r.Status);
        var id = r.Body.GetProperty("id").GetInt64();

        r = await Send(client, HttpMethod.Post, "/api/departments", new { code = "XT", name = "Other" });
        Assert.Equal(HttpStatusCode.Conflict, r.Status);

        r = await Send(client, HttpMethod.Delete, $"/api/departments/{id}");
        Assert.Equal(HttpStatusCode.OK, r.Status);

        r = await Send(client, HttpMethod.Delete, "/api/departments/1");
        Assert.Equal("IN_USE", Str(r.Body.GetProperty("error"), "code"));
    }

    [Fact]
    public async Task Dashboard_totals_reconcile()
    {
        var client = NewClient();
        await Login(client);
        var r = await Send(client, HttpMethod.Get, "/api/dashboard");
        Assert.Equal(HttpStatusCode.OK, r.Status);
        var issued = Num(r.Body, "total_issued");
        var liquidated = Num(r.Body, "total_liquidated");
        var outstanding = Num(r.Body, "outstanding_balance");
        Assert.Equal(Math.Round((issued - liquidated) * 100), Math.Round(outstanding * 100));
    }
}
