namespace PettyCash.Api;

/// <summary>Runtime configuration, mirroring the Node app's src/config.js (.env supported).</summary>
public static class Config
{
    public static string Root { get; } = FindRepoRoot();
    private static readonly Dictionary<string, string> DotEnv = LoadDotEnv();

    private static string? Get(string key) =>
        Environment.GetEnvironmentVariable(key) ?? (DotEnv.TryGetValue(key, out var v) ? v : null);

    public static int Port => int.TryParse(Get("PORT"), out var p) ? p : 3000;

    public static string DbPath
    {
        get
        {
            var raw = Get("DB_PATH") ?? Path.Combine("db", "petty_cash.db");
            if (Path.IsPathRooted(raw)) return Path.GetFullPath(raw);
            return Path.GetFullPath(Path.Combine(Root, raw.Replace('/', Path.DirectorySeparatorChar)));
        }
    }

    public static string AdminUsername => Get("ADMIN_USERNAME") ?? "admin";
    public static string AdminPassword => Get("ADMIN_PASSWORD") ?? "Admin@123";

    private static string FindRepoRoot()
    {
        foreach (var start in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
        {
            var dir = new DirectoryInfo(start);
            while (dir is not null)
            {
                if (Directory.Exists(Path.Combine(dir.FullName, "public")) && Directory.Exists(Path.Combine(dir.FullName, "db")))
                    return dir.FullName;
                dir = dir.Parent;
            }
        }
        return Directory.GetCurrentDirectory();
    }

    private static Dictionary<string, string> LoadDotEnv()
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var file = Path.Combine(Root, ".env");
        if (!File.Exists(file)) return result;
        foreach (var line in File.ReadAllLines(file))
        {
            var trimmed = line.Trim();
            if (trimmed.Length == 0 || trimmed.StartsWith('#')) continue;
            var eq = trimmed.IndexOf('=');
            if (eq <= 0) continue;
            result[trimmed[..eq].Trim()] = trimmed[(eq + 1)..].Trim();
        }
        return result;
    }
}
