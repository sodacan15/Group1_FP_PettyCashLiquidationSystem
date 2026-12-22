using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

/// <summary>SQLite access (mirrors src/db.js): one connection per operation, WAL, foreign keys on.</summary>
public static class Db
{
    public static SqliteConnection Open()
    {
        SqliteConnection? conn = null;
        try
        {
            var dir = Path.GetDirectoryName(Config.DbPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            conn = new SqliteConnection($"Data Source={Config.DbPath}");
            conn.Open();
            using (var pragma = conn.CreateCommand())
            {
                pragma.CommandText = "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;";
                pragma.ExecuteNonQuery();
            }
            using var check = conn.CreateCommand();
            check.CommandText = "SELECT name FROM sqlite_master WHERE name = 'cash_advances'";
            if (check.ExecuteScalar() is null)
                throw new AppError(503, "Database connection error: Schema missing. Run: npm run db:init (or dotnet run -- --init-db)", "DB_CONNECTION");
            return conn;
        }
        catch (AppError)
        {
            conn?.Dispose();
            throw;
        }
        catch (Exception ex)
        {
            conn?.Dispose();
            throw new AppError(503, "Database connection error: " + ex.Message, "DB_CONNECTION");
        }
    }

    private static SqliteCommand Command(SqliteConnection conn, string sql, (string Name, object? Value)[] ps, SqliteTransaction? tx)
    {
        var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        if (tx is not null) cmd.Transaction = tx;
        foreach (var (name, value) in ps)
            cmd.Parameters.AddWithValue("@" + name, value ?? DBNull.Value);
        return cmd;
    }

    public static List<Dictionary<string, object?>> QueryAll(SqliteConnection conn, string sql, params (string Name, object? Value)[] ps)
    {
        using var cmd = Command(conn, sql, ps, null);
        using var reader = cmd.ExecuteReader();
        var rows = new List<Dictionary<string, object?>>();
        while (reader.Read())
        {
            var row = new Dictionary<string, object?>(StringComparer.Ordinal);
            for (var i = 0; i < reader.FieldCount; i++)
                row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
            rows.Add(row);
        }
        return rows;
    }

    public static Dictionary<string, object?>? QueryOne(SqliteConnection conn, string sql, params (string Name, object? Value)[] ps) =>
        QueryAll(conn, sql, ps).FirstOrDefault();

    public static int Exec(SqliteConnection conn, string sql, SqliteTransaction? tx = null, params (string Name, object? Value)[] ps)
    {
        using var cmd = Command(conn, sql, ps, tx);
        return cmd.ExecuteNonQuery();
    }

    /// <summary>Runs an INSERT and returns the new rowid.</summary>
    public static long Insert(SqliteConnection conn, string sql, SqliteTransaction? tx = null, params (string Name, object? Value)[] ps)
    {
        Exec(conn, sql, tx, ps);
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT last_insert_rowid()";
        if (tx is not null) cmd.Transaction = tx;
        return (long)cmd.ExecuteScalar()!;
    }
}
