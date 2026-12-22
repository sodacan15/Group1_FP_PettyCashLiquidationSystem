using Microsoft.Data.Sqlite;

namespace PettyCash.Api;

/// <summary>Database setup (mirrors db/init.js): schema + seed + seeded admin, optional --reset.</summary>
public static class DbInit
{
    public static void Run(bool reset)
    {
        var dbPath = Config.DbPath;
        var dir = Path.GetDirectoryName(dbPath);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
        if (reset)
        {
            foreach (var suffix in new[] { "", "-wal", "-shm" })
            {
                var file = dbPath + suffix;
                if (File.Exists(file)) File.Delete(file);
            }
        }

        using var conn = new SqliteConnection($"Data Source={dbPath}");
        conn.Open();
        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = File.ReadAllText(Path.Combine(Config.Root, "db", "schema.sql"));
            cmd.ExecuteNonQuery();
        }
        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = File.ReadAllText(Path.Combine(Config.Root, "db", "seed.sql"));
            cmd.ExecuteNonQuery();
        }
        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "INSERT OR IGNORE INTO users (username, password_hash, full_name, role) VALUES (@u, @p, @f, 'admin')";
            cmd.Parameters.AddWithValue("@u", Config.AdminUsername);
            cmd.Parameters.AddWithValue("@p", BCrypt.Net.BCrypt.HashPassword(Config.AdminPassword, 10));
            cmd.Parameters.AddWithValue("@f", "System Administrator");
            cmd.ExecuteNonQuery();
        }
        Console.WriteLine($"Database ready at {dbPath}");
        Console.WriteLine($"Login: {Config.AdminUsername} / {Config.AdminPassword}");
    }
}
