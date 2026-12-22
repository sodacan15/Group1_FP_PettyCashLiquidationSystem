using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

/// <summary>CRUD for the lookup tables (departments, categories) with in-use protection.</summary>
public static class LookupRoutes
{
    private sealed record LookupConfig(
        string Table, string Label, string Order,
        Dictionary<string, Rule> Rules,
        string UsedByTable, string UsedByFk);

    private static readonly LookupConfig Departments = new(
        "departments", "Department", "t.code",
        new Dictionary<string, Rule>
        {
            ["code"] = new() { Label = "Department code", Required = true, Max = 10, Pattern = new Regex("^[A-Za-z0-9_-]+$"), PatternMsg = "Department code may contain letters, numbers, - and _ only." },
            ["name"] = new() { Label = "Department name", Required = true, Max = 100 }
        },
        "cash_advances", "department_id");

    private static readonly LookupConfig Categories = new(
        "categories", "Category", "t.name",
        new Dictionary<string, Rule>
        {
            ["name"] = new() { Label = "Category name", Required = true, Max = 60 },
            ["description"] = new() { Label = "Description", Max = 200 }
        },
        "liquidations", "category_id");

    public static void Map(RouteGroupBuilder api)
    {
        MapLookup(api.MapGroup("/departments"), Departments);
        MapLookup(api.MapGroup("/categories"), Categories);
    }

    private static void MapLookup(RouteGroupBuilder g, LookupConfig cfg)
    {
        g.MapGet("/", (HttpContext ctx) =>
        {
            using var conn = Db.Open();
            var q = ctx.Request.Query["q"].ToString().Trim();
            var cols = cfg.Rules.Keys.ToList();
            var where = q.Length > 0 ? "WHERE " + string.Join(" OR ", cols.Select((c) => $"t.{c} LIKE @q")) : "";
            var ps = q.Length > 0 ? new[] { ("q", (object?)$"%{q}%") } : Array.Empty<(string, object?)>();
            var rows = Db.QueryAll(conn, $@"SELECT t.*, (SELECT COUNT(*) FROM {cfg.UsedByTable} u WHERE u.{cfg.UsedByFk} = t.id) AS usage_count
                FROM {cfg.Table} t {where} ORDER BY {cfg.Order}", ps);
            return Results.Json(rows);
        });

        g.MapGet("/{id}", (string id) =>
        {
            using var conn = Db.Open();
            var row = Db.QueryOne(conn, $"SELECT * FROM {cfg.Table} WHERE id = @id", ("id", Validation.ParseId(id)));
            if (row is null) throw new AppError(404, $"{cfg.Label} not found.", "NOT_FOUND");
            return Results.Json(row);
        });

        g.MapPost("/", async (HttpContext ctx) =>
        {
            var data = Validation.Clean(await Json.ReadBody(ctx), cfg.Rules);
            using var conn = Db.Open();
            var cols = data.Keys.ToList();
            var sql = $"INSERT INTO {cfg.Table} ({string.Join(",", cols)}) VALUES ({string.Join(",", cols.Select((c) => "@" + c))})";
            var newId = Db.Insert(conn, sql, null, data.Select((kv) => (kv.Key, kv.Value)).ToArray());
            return Results.Json(Db.QueryOne(conn, $"SELECT * FROM {cfg.Table} WHERE id = @id", ("id", newId)), statusCode: 201);
        });

        g.MapPut("/{id}", async (HttpContext ctx, string id) =>
        {
            var rowId = Validation.ParseId(id);
            using var conn = Db.Open();
            if (Db.QueryOne(conn, $"SELECT 1 FROM {cfg.Table} WHERE id = @id", ("id", rowId)) is null)
                throw new AppError(404, $"{cfg.Label} not found.", "NOT_FOUND");
            var data = Validation.Clean(await Json.ReadBody(ctx), cfg.Rules);
            var sets = string.Join(", ", data.Keys.Select((c) => $"{c} = @{c}"));
            Db.Exec(conn, $"UPDATE {cfg.Table} SET {sets} WHERE id = @id", null,
                data.Select((kv) => (kv.Key, kv.Value)).Append(("id", (object?)rowId)).ToArray());
            return Results.Json(Db.QueryOne(conn, $"SELECT * FROM {cfg.Table} WHERE id = @id", ("id", rowId)));
        });

        g.MapDelete("/{id}", (string id) =>
        {
            var rowId = Validation.ParseId(id);
            using var conn = Db.Open();
            if (Db.QueryOne(conn, $"SELECT 1 FROM {cfg.Table} WHERE id = @id", ("id", rowId)) is null)
                throw new AppError(404, $"{cfg.Label} not found.", "NOT_FOUND");
            var n = Convert.ToInt64(Db.QueryOne(conn, $"SELECT COUNT(*) c FROM {cfg.UsedByTable} WHERE {cfg.UsedByFk} = @id", ("id", rowId))!["c"]);
            if (n > 0)
                throw new AppError(409, $"Cannot delete: {cfg.Label.ToLowerInvariant()} is used by {n} record(s).", "IN_USE");
            Db.Exec(conn, $"DELETE FROM {cfg.Table} WHERE id = @id", null, ("id", rowId));
            return Results.Json(new { deleted = rowId });
        });
    }
}
