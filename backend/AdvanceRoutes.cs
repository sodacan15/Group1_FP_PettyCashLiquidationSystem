using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

public static class AdvanceRoutes
{
    private static readonly Dictionary<string, Rule> Rules = new()
    {
        ["voucher_no"] = new() { Label = "Voucher number", Required = true, Max = 30, Pattern = new Regex("^[A-Za-z0-9-]+$"), PatternMsg = "Voucher number may contain letters, numbers and - only." },
        ["department_id"] = new() { Label = "Department", Required = true, Type = "id" },
        ["custodian"] = new() { Label = "Custodian", Required = true, Max = 100 },
        ["purpose"] = new() { Label = "Purpose", Required = true, Max = 200 },
        ["amount"] = new() { Label = "Amount", Required = true, Type = "money" },
        ["date_issued"] = new() { Label = "Date issued", Required = true, Type = "date" },
        ["remarks"] = new() { Label = "Remarks", Max = 200 }
    };

    public static void Map(RouteGroupBuilder api)
    {
        var g = api.MapGroup("/advances");

        g.MapGet("/", (HttpContext ctx) =>
        {
            using var conn = Db.Open();
            var q = ctx.Request.Query;
            return Results.Json(AdvanceService.ListAdvances(conn, q["q"].ToString(), q["status"].ToString(), q["department_id"].ToString()));
        });

        g.MapGet("/{id}", (string id) =>
        {
            using var conn = Db.Open();
            return Results.Json(AdvanceService.GetAdvance(conn, Validation.ParseId(id)));
        });

        g.MapPost("/", async (HttpContext ctx) =>
        {
            var d = Validation.Clean(await Json.ReadBody(ctx), Rules);
            using var conn = Db.Open();
            EnsureDepartment(conn, (long)d["department_id"]!);
            var newId = Db.Insert(conn, @"INSERT INTO cash_advances
                (voucher_no, department_id, custodian, purpose, amount, date_issued, remarks)
                VALUES (@voucher_no, @department_id, @custodian, @purpose, @amount, @date_issued, @remarks)", null, Params(d));
            return Results.Json(AdvanceService.GetAdvance(conn, newId), statusCode: 201);
        });

        g.MapPut("/{id}", async (HttpContext ctx, string id) =>
        {
            var advId = Validation.ParseId(id);
            using var conn = Db.Open();
            var current = AdvanceService.GetAdvance(conn, advId);
            if ((string)current["status"]! == "Reconciled")
                throw new AppError(409, "Reconciled advances are locked and cannot be edited.", "LOCKED");

            var d = Validation.Clean(await Json.ReadBody(ctx), Rules);
            EnsureDepartment(conn, (long)d["department_id"]!);

            var liquidated = Convert.ToDouble(current["liquidated_total"]);
            if (Convert.ToDouble(d["amount"]) < liquidated)
                throw new AppError(409, $"Amount cannot be lower than the already liquidated total ({liquidated:0.00}).", "AMOUNT_BELOW_LIQUIDATED");

            var earlier = Db.QueryOne(conn,
                "SELECT 1 FROM liquidations WHERE advance_id = @id AND expense_date < @d LIMIT 1",
                ("id", advId), ("d", d["date_issued"]));
            if (earlier is not null)
                throw new AppError(409, "Date issued cannot be after an existing expense date.", "DATE_BEFORE_LIQUIDATION",
                    new Dictionary<string, string> { ["date_issued"] = "This advance has an expense dated before the selected issue date." });

            Db.Exec(conn, @"UPDATE cash_advances SET voucher_no = @voucher_no, department_id = @department_id,
                custodian = @custodian, purpose = @purpose, amount = @amount, date_issued = @date_issued,
                remarks = @remarks, updated_at = datetime('now') WHERE id = @id", null,
                Params(d).Append(("id", advId)).ToArray());
            AdvanceService.SyncStatus(conn, advId);
            return Results.Json(AdvanceService.GetAdvance(conn, advId));
        });

        g.MapPatch("/{id}/status", async (HttpContext ctx, string id) =>
        {
            var d = Validation.Clean(await Json.ReadBody(ctx), new Dictionary<string, Rule>
            {
                ["status"] = new() { Label = "Status", Required = true, Max = 30 }
            });
            using var conn = Db.Open();
            return Results.Json(AdvanceService.ChangeStatus(conn, Validation.ParseId(id), (string)d["status"]!));
        });

        g.MapDelete("/{id}", (string id) =>
        {
            var advId = Validation.ParseId(id);
            using var conn = Db.Open();
            var a = AdvanceService.GetAdvance(conn, advId);
            if ((string)a["status"]! == "Reconciled")
                throw new AppError(409, "Reconciled advances cannot be deleted.", "LOCKED");

            var n = Convert.ToInt64(Db.QueryOne(conn, "SELECT COUNT(*) c FROM liquidations WHERE advance_id = @id", ("id", advId))!["c"]);
            if (n > 0)
                throw new AppError(409, $"Cannot delete: {n} liquidation entr{(n == 1 ? "y exists" : "ies exist")}. Delete them first.", "HAS_LIQUIDATIONS");

            Db.Exec(conn, "DELETE FROM cash_advances WHERE id = @id", null, ("id", advId));
            return Results.Json(new { deleted = advId });
        });
    }

    private static void EnsureDepartment(SqliteConnection conn, long departmentId)
    {
        if (Db.QueryOne(conn, "SELECT 1 FROM departments WHERE id = @id", ("id", departmentId)) is null)
            throw new AppError(400, "Validation failed.", "VALIDATION",
                new Dictionary<string, string> { ["department_id"] = "Selected department does not exist." });
    }

    private static (string, object?)[] Params(Dictionary<string, object?> d) =>
        d.Select(kv => (kv.Key, kv.Value)).ToArray();
}
