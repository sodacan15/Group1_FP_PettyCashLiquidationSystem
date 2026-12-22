using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

/// <summary>Business rules for cash advances and liquidation balance/status (mirrors src/services/advanceService.js).</summary>
public static class AdvanceService
{
    private const string AdvanceSelect = @"
        SELECT a.*, d.code AS department_code, d.name AS department_name,
               COALESCE((SELECT SUM(l.amount) FROM liquidations l WHERE l.advance_id = a.id), 0) AS liquidated_total,
               a.amount - COALESCE((SELECT SUM(l.amount) FROM liquidations l WHERE l.advance_id = a.id), 0) AS remaining_balance
        FROM cash_advances a JOIN departments d ON d.id = a.department_id";

    private static readonly Dictionary<string, string[]> Transitions = new()
    {
        ["Pending"] = new[] { "Approved" },
        ["Liquidated"] = new[] { "Reconciled" },
        ["Reconciled"] = new[] { "Liquidated" }
    };

    public static double Round2(double n) => Math.Round(n * 100) / 100;

    public static Dictionary<string, object?> GetAdvance(SqliteConnection conn, long id, SqliteTransaction? tx = null)
    {
        var row = QueryOne(conn, AdvanceSelect + " WHERE a.id = @id", tx, ("id", id));
        if (row is null) throw new AppError(404, $"Cash advance #{id} was not found.", "NOT_FOUND");
        row["liquidated_total"] = Round2(Convert.ToDouble(row["liquidated_total"]));
        row["remaining_balance"] = Round2(Convert.ToDouble(row["remaining_balance"]));
        return row;
    }

    public static List<Dictionary<string, object?>> ListAdvances(SqliteConnection conn, string? q, string? status, string? departmentId)
    {
        var where = new List<string>();
        var ps = new List<(string, object?)>();
        if (!string.IsNullOrWhiteSpace(q))
        {
            where.Add("(a.voucher_no LIKE @q OR a.custodian LIKE @q OR a.purpose LIKE @q)");
            ps.Add(("q", $"%{q}%"));
        }
        if (!string.IsNullOrWhiteSpace(status)) { where.Add("a.status = @status"); ps.Add(("status", status)); }
        if (!string.IsNullOrWhiteSpace(departmentId))
        {
            if (!long.TryParse(departmentId, out var dept)) return new();
            where.Add("a.department_id = @dept");
            ps.Add(("dept", dept));
        }
        var sql = AdvanceSelect + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "") + " ORDER BY a.date_issued DESC, a.id DESC";
        var rows = Db.QueryAll(conn, sql, ps.ToArray());
        foreach (var r in rows)
        {
            r["liquidated_total"] = Round2(Convert.ToDouble(r["liquidated_total"]));
            r["remaining_balance"] = Round2(Convert.ToDouble(r["remaining_balance"]));
        }
        return rows;
    }

    /// <summary>Recomputes status after liquidation changes (never touches Pending or Reconciled).</summary>
    public static void SyncStatus(SqliteConnection conn, long advanceId, SqliteTransaction? tx = null)
    {
        var a = GetAdvance(conn, advanceId, tx);
        var status = (string)a["status"]!;
        if (status is "Pending" or "Reconciled") return;
        var liquidated = Convert.ToDouble(a["liquidated_total"]);
        var remaining = Convert.ToDouble(a["remaining_balance"]);
        var next = "Approved";
        if (liquidated > 0 && remaining > 0) next = "Partially Liquidated";
        if (liquidated > 0 && remaining <= 0) next = "Liquidated";
        if (next != status)
            Db.Exec(conn, "UPDATE cash_advances SET status = @s, updated_at = datetime('now') WHERE id = @id", tx, ("s", next), ("id", advanceId));
    }

    public static Dictionary<string, object?> ChangeStatus(SqliteConnection conn, long id, string target)
    {
        var a = GetAdvance(conn, id);
        var status = (string)a["status"]!;
        var allowed = Transitions.TryGetValue(status, out var list) ? list : Array.Empty<string>();
        if (!allowed.Contains(target))
        {
            var suffix = allowed.Length > 0 ? $" Allowed: {string.Join(", ", allowed)}." : " No manual change is allowed from this status.";
            throw new AppError(409, $"Cannot change status from \"{status}\" to \"{target}\"." + suffix, "BAD_TRANSITION");
        }
        Db.Exec(conn, "UPDATE cash_advances SET status = @s, updated_at = datetime('now') WHERE id = @id", null, ("s", target), ("id", id));
        return GetAdvance(conn, id);
    }

    /// <summary>Shared helper: query that participates in a transaction when one is given.</summary>
    public static Dictionary<string, object?>? QueryOne(SqliteConnection conn, string sql, SqliteTransaction? tx, params (string Name, object? Value)[] ps)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        if (tx is not null) cmd.Transaction = tx;
        foreach (var (name, value) in ps) cmd.Parameters.AddWithValue("@" + name, value ?? DBNull.Value);
        using var reader = cmd.ExecuteReader();
        if (!reader.Read()) return null;
        var row = new Dictionary<string, object?>(StringComparer.Ordinal);
        for (var i = 0; i < reader.FieldCount; i++)
            row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
        return row;
    }
}
