using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

public static class LiquidationRoutes
{
    private static readonly Dictionary<string, Rule> Rules = new()
    {
        ["advance_id"] = new() { Label = "Cash advance", Required = true, Type = "id" },
        ["category_id"] = new() { Label = "Category", Required = true, Type = "id" },
        ["or_number"] = new() { Label = "OR / receipt number", Required = true, Max = 30 },
        ["description"] = new() { Label = "Description", Required = true, Max = 200 },
        ["amount"] = new() { Label = "Amount", Required = true, Type = "money" },
        ["expense_date"] = new() { Label = "Expense date", Required = true, Type = "date" }
    };

    private const string Select = @"SELECT l.*, c.name AS category_name, a.voucher_no, a.custodian, d.code AS department_code
        FROM liquidations l JOIN categories c ON c.id = l.category_id
        JOIN cash_advances a ON a.id = l.advance_id JOIN departments d ON d.id = a.department_id";

    public static void Map(RouteGroupBuilder api)
    {
        var g = api.MapGroup("/liquidations");

        g.MapGet("/", (HttpContext ctx) =>
        {
            using var conn = Db.Open();
            var q = ctx.Request.Query;
            var where = new List<string>();
            var ps = new List<(string, object?)>();
            if (!string.IsNullOrWhiteSpace(q["advance_id"]))
            {
                if (!long.TryParse(q["advance_id"], out var adv)) return Results.Json(Array.Empty<object>());
                where.Add("l.advance_id = @adv"); ps.Add(("adv", adv));
            }
            if (!string.IsNullOrWhiteSpace(q["category_id"]))
            {
                if (!long.TryParse(q["category_id"], out var cat)) return Results.Json(Array.Empty<object>());
                where.Add("l.category_id = @cat"); ps.Add(("cat", cat));
            }
            if (!string.IsNullOrWhiteSpace(q["q"]))
            {
                where.Add("(l.or_number LIKE @q OR l.description LIKE @q OR a.voucher_no LIKE @q)");
                ps.Add(("q", $"%{q["q"]}%"));
            }
            var sql = Select + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "") + " ORDER BY l.expense_date DESC, l.id DESC";
            return Results.Json(Db.QueryAll(conn, sql, ps.ToArray()));
        });

        g.MapGet("/{id}", (string id) =>
        {
            using var conn = Db.Open();
            var row = Db.QueryOne(conn, Select + " WHERE l.id = @id", ("id", Validation.ParseId(id)));
            if (row is null) throw new AppError(404, "Liquidation entry not found.", "NOT_FOUND");
            return Results.Json(row);
        });

        g.MapPost("/", async (HttpContext ctx) =>
        {
            var d = Validation.Clean(await Json.ReadBody(ctx), Rules);
            using var conn = Db.Open();
            CheckRefs(conn, d);
            var advanceId = (long)d["advance_id"]!;
            CheckAgainstAdvance(conn, AdvanceService.GetAdvance(conn, advanceId), d, null);

            using var tx = conn.BeginTransaction();
            var id = Db.Insert(conn, @"INSERT INTO liquidations (advance_id, category_id, or_number, description, amount, expense_date)
                VALUES (@advance_id, @category_id, @or_number, @description, @amount, @expense_date)", tx, Params(d));
            AdvanceService.SyncStatus(conn, advanceId, tx);
            tx.Commit();

            var row = AdvanceService.QueryOne(conn, Select + " WHERE l.id = @id", null, ("id", id))!;
            row["advance"] = AdvanceService.GetAdvance(conn, advanceId);
            return Results.Json(row, statusCode: 201);
        });

        g.MapPut("/{id}", async (HttpContext ctx, string id) =>
        {
            var liqId = Validation.ParseId(id);
            using var conn = Db.Open();
            var existing = Db.QueryOne(conn, "SELECT * FROM liquidations WHERE id = @id", ("id", liqId));
            if (existing is null) throw new AppError(404, "Liquidation entry not found.", "NOT_FOUND");

            var d = Validation.Clean(await Json.ReadBody(ctx), Rules);
            var advanceId = (long)d["advance_id"]!;
            if (advanceId != Convert.ToInt64(existing["advance_id"]))
                throw new AppError(400, "Validation failed.", "VALIDATION",
                    new Dictionary<string, string> { ["advance_id"] = "An entry cannot be moved to a different advance. Delete and re-create it instead." });

            CheckRefs(conn, d);
            CheckAgainstAdvance(conn, AdvanceService.GetAdvance(conn, advanceId), d, liqId);

            using (var tx = conn.BeginTransaction())
            {
                Db.Exec(conn, @"UPDATE liquidations SET category_id = @category_id, or_number = @or_number,
                    description = @description, amount = @amount, expense_date = @expense_date WHERE id = @id", tx,
                    Params(d).Append(("id", liqId)).ToArray());
                AdvanceService.SyncStatus(conn, advanceId, tx);
                tx.Commit();
            }

            var row = AdvanceService.QueryOne(conn, Select + " WHERE l.id = @id", null, ("id", liqId))!;
            row["advance"] = AdvanceService.GetAdvance(conn, advanceId);
            return Results.Json(row);
        });

        g.MapDelete("/{id}", (string id) =>
        {
            var liqId = Validation.ParseId(id);
            using var conn = Db.Open();
            var existing = Db.QueryOne(conn, "SELECT * FROM liquidations WHERE id = @id", ("id", liqId));
            if (existing is null) throw new AppError(404, "Liquidation entry not found.", "NOT_FOUND");

            var advanceId = Convert.ToInt64(existing["advance_id"]);
            var advance = AdvanceService.GetAdvance(conn, advanceId);
            if ((string)advance["status"]! == "Reconciled")
                throw new AppError(409, "This advance is Reconciled and locked.", "LOCKED");

            using (var tx = conn.BeginTransaction())
            {
                Db.Exec(conn, "DELETE FROM liquidations WHERE id = @id", tx, ("id", liqId));
                AdvanceService.SyncStatus(conn, advanceId, tx);
                tx.Commit();
            }
            return Results.Json(new { deleted = liqId, advance = AdvanceService.GetAdvance(conn, advanceId) });
        });
    }

    private static void CheckRefs(SqliteConnection conn, Dictionary<string, object?> d)
    {
        if (Db.QueryOne(conn, "SELECT 1 FROM categories WHERE id = @id", ("id", d["category_id"])) is null)
            throw new AppError(400, "Validation failed.", "VALIDATION",
                new Dictionary<string, string> { ["category_id"] = "Selected category does not exist." });
    }

    private static void CheckAgainstAdvance(SqliteConnection conn, Dictionary<string, object?> advance, Dictionary<string, object?> d, long? excludeId)
    {
        var status = (string)advance["status"]!;
        if (status == "Pending")
            throw new AppError(409, "This advance is still Pending. Approve it before recording expenses.", "NOT_APPROVED");
        if (status == "Reconciled")
            throw new AppError(409, "This advance is Reconciled and locked.", "LOCKED");

        var expenseDate = (string)d["expense_date"]!;
        var dateIssued = (string)advance["date_issued"]!;
        if (string.CompareOrdinal(expenseDate, dateIssued) < 0)
            throw new AppError(400, "Validation failed.", "VALIDATION",
                new Dictionary<string, string> { ["expense_date"] = "Expense date cannot be earlier than the date the advance was issued." });

        var others = Convert.ToDouble(Db.QueryOne(conn,
            "SELECT COALESCE(SUM(amount),0) s FROM liquidations WHERE advance_id = @a AND id <> @id",
            ("a", advance["id"]), ("id", excludeId ?? 0))!["s"]);
        var remaining = AdvanceService.Round2(Convert.ToDouble(advance["amount"]) - others);
        if (Convert.ToDouble(d["amount"]) > remaining)
            throw new AppError(409, $"Liquidation exceeds the cash advance. Available balance: {remaining:0.00}.", "EXCEEDS_ADVANCE",
                new Dictionary<string, string> { ["amount"] = $"Maximum allowed is {remaining:0.00}." });
    }

    private static (string, object?)[] Params(Dictionary<string, object?> d) =>
        d.Select(kv => (kv.Key, kv.Value)).ToArray();
}
