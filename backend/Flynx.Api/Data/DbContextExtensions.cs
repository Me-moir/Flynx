using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Data;

public static class DbContextExtensions
{
    /// <summary>
    /// Locks one row until the current transaction ends (SELECT ... FOR UPDATE).
    /// Used to serialise bookings per aircraft and balance changes per wallet,
    /// so two simultaneous requests cannot double-book or overspend.
    /// </summary>
    public static Task LockRowAsync(this AppDbContext db, LockableTable table, Guid id, CancellationToken ct = default)
    {
        var tableName = table switch
        {
            LockableTable.Aircraft => "aircraft",
            LockableTable.TopupWallets => "topup_wallets",
            LockableTable.Reservations => "reservations",
            LockableTable.Users => "users",
            _ => throw new ArgumentOutOfRangeException(nameof(table)),
        };
        // The table name comes from the fixed list above (never from user input) and the id is sent
        // as a parameter ({0}), so this raw SQL cannot be injected.
        var sql = "SELECT 1 FROM " + tableName + " WHERE id = {0} FOR UPDATE";
        return db.Database.ExecuteSqlRawAsync(sql, [id], ct);
    }
}

public enum LockableTable { Aircraft, TopupWallets, Reservations, Users }
