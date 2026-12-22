namespace PettyCash.Api;

public static class DashboardRoutes
{
    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/dashboard", () =>
        {
            using var conn = Db.Open();
            var totals = Db.QueryOne(conn, "SELECT COUNT(*) advances, COALESCE(SUM(amount),0) issued FROM cash_advances")!;
            var liquidated = Convert.ToDouble(Db.QueryOne(conn, "SELECT COALESCE(SUM(amount),0) s FROM liquidations")!["s"]);
            var issued = Convert.ToDouble(totals["issued"]);
            var byStatus = Db.QueryAll(conn, "SELECT status, COUNT(*) count FROM cash_advances GROUP BY status");
            var byDept = Db.QueryAll(conn, @"SELECT d.code, COALESCE(SUM(a.amount),0) issued,
                COALESCE((SELECT SUM(l.amount) FROM liquidations l JOIN cash_advances x ON x.id = l.advance_id WHERE x.department_id = d.id), 0) liquidated
                FROM departments d LEFT JOIN cash_advances a ON a.department_id = d.id GROUP BY d.id ORDER BY d.code");
            foreach (var d in byDept)
            {
                d["issued"] = AdvanceService.Round2(Convert.ToDouble(d["issued"]));
                d["liquidated"] = AdvanceService.Round2(Convert.ToDouble(d["liquidated"]));
            }
            return Results.Json(new
            {
                total_advances = Convert.ToInt64(totals["advances"]),
                total_issued = AdvanceService.Round2(issued),
                total_liquidated = AdvanceService.Round2(liquidated),
                outstanding_balance = AdvanceService.Round2(issued - liquidated),
                by_status = byStatus,
                by_department = byDept
            });
        });
    }
}
