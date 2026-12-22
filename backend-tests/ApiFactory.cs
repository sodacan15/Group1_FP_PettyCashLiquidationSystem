using Microsoft.AspNetCore.Mvc.Testing;
using PettyCash.Api;

namespace PettyCash.Api.Tests;

/// <summary>Boots the API against a fresh temporary SQLite database.</summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public string DbFile { get; } = Path.Combine(Path.GetTempPath(), $"pcl-xunit-{Guid.NewGuid():N}.db");

    public ApiFactory()
    {
        Environment.SetEnvironmentVariable("DB_PATH", DbFile);
        DbInit.Run(true);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        foreach (var suffix in new[] { "", "-wal", "-shm" })
        {
            try { File.Delete(DbFile + suffix); } catch { /* already gone */ }
        }
        Environment.SetEnvironmentVariable("DB_PATH", null);
    }
}
