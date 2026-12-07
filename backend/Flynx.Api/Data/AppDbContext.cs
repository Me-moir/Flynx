using Flynx.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Flynx.Api.Data;

/// <summary>
/// The bridge between C# and the Supabase PostgreSQL database (EF Core, Code-First).
/// Each DbSet becomes a table; names are converted to snake_case (CrewMembers → crew_members).
/// Relationships, unique indexes and CHECK constraints below enforce the business rules
/// at the database level as well, so bad data cannot get in even outside the API.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users { get; set; } = null!;
    public DbSet<Owner> Owners { get; set; } = null!;
    public DbSet<Airport> Airports { get; set; } = null!;
    public DbSet<Aircraft> Aircraft { get; set; } = null!;
    public DbSet<CrewMember> CrewMembers { get; set; } = null!;
    public DbSet<Reservation> Reservations { get; set; } = null!;
    public DbSet<ReservationPassenger> ReservationPassengers { get; set; } = null!;
    public DbSet<Payment> Payments { get; set; } = null!;
    public DbSet<LiveFlightData> LiveFlightData { get; set; } = null!;
    public DbSet<SubscriptionTier> SubscriptionTiers { get; set; } = null!;
    public DbSet<TopupWallet> TopupWallets { get; set; } = null!;
    public DbSet<WalletTransaction> WalletTransactions { get; set; } = null!;
    public DbSet<Reward> Rewards { get; set; } = null!;
    public DbSet<RewardRule> RewardRules { get; set; } = null!;
    public DbSet<AuditLog> AuditLogs { get; set; } = null!;

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        // Store every enum as readable UPPER_SNAKE_CASE text instead of numbers.
        b.Properties<UserRole>().HaveConversion<UpperSnakeEnumConverter<UserRole>>().HaveMaxLength(10);
        b.Properties<VerificationStatus>().HaveConversion<UpperSnakeEnumConverter<VerificationStatus>>().HaveMaxLength(10);
        b.Properties<AirportType>().HaveConversion<UpperSnakeEnumConverter<AirportType>>().HaveMaxLength(10);
        b.Properties<AircraftCategory>().HaveConversion<UpperSnakeEnumConverter<AircraftCategory>>().HaveMaxLength(12);
        b.Properties<AircraftStatus>().HaveConversion<UpperSnakeEnumConverter<AircraftStatus>>().HaveMaxLength(12);
        b.Properties<CrewRole>().HaveConversion<UpperSnakeEnumConverter<CrewRole>>().HaveMaxLength(12);
        b.Properties<TripType>().HaveConversion<UpperSnakeEnumConverter<TripType>>().HaveMaxLength(10);
        b.Properties<ReservationStatus>().HaveConversion<UpperSnakeEnumConverter<ReservationStatus>>().HaveMaxLength(12);
        b.Properties<PaymentPurpose>().HaveConversion<UpperSnakeEnumConverter<PaymentPurpose>>().HaveMaxLength(14);
        b.Properties<PaymentMethod>().HaveConversion<UpperSnakeEnumConverter<PaymentMethod>>().HaveMaxLength(15);
        b.Properties<PaymentStatus>().HaveConversion<UpperSnakeEnumConverter<PaymentStatus>>().HaveMaxLength(10);
        b.Properties<FlightStatus>().HaveConversion<UpperSnakeEnumConverter<FlightStatus>>().HaveMaxLength(12);
        b.Properties<WalletTransactionType>().HaveConversion<UpperSnakeEnumConverter<WalletTransactionType>>().HaveMaxLength(12);
        b.Properties<RewardType>().HaveConversion<UpperSnakeEnumConverter<RewardType>>().HaveMaxLength(10);
    }

    protected override void OnModelCreating(ModelBuilder mb)
    {
        base.OnModelCreating(mb);

        // ---------------- USERS ----------------
        mb.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.HasIndex(u => u.AuthUserId).IsUnique();
            e.HasIndex(u => u.Role);
            e.HasOne(u => u.SubscriptionTier).WithMany(t => t.Users)
                .HasForeignKey(u => u.SubscriptionTierId).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t => t.HasCheckConstraint("ck_users_role", EnumText<UserRole>.InClause("role")));
        });

        // ---------------- OWNERS (1:1 with USERS) ----------------
        mb.Entity<Owner>(e =>
        {
            e.HasIndex(o => o.UserId).IsUnique();
            e.HasOne(o => o.User).WithOne(u => u.OwnerProfile)
                .HasForeignKey<Owner>(o => o.UserId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t => t.HasCheckConstraint("ck_owners_verification_status",
                EnumText<VerificationStatus>.InClause("verification_status")));
        });

        // ---------------- AIRPORTS ----------------
        mb.Entity<Airport>(e =>
        {
            e.HasIndex(a => a.Code).IsUnique();
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_airports_type", EnumText<AirportType>.InClause("type"));
                t.HasCheckConstraint("ck_airports_coordinates",
                    "latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180");
            });
        });

        // ---------------- AIRCRAFT ----------------
        mb.Entity<Aircraft>(e =>
        {
            e.HasIndex(a => a.RegistrationNo).IsUnique();
            e.HasIndex(a => new { a.Category, a.Status });
            e.HasOne(a => a.Owner).WithMany(o => o.Aircraft)
                .HasForeignKey(a => a.OwnerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(a => a.HomeAirport).WithMany(ap => ap.BasedAircraft)
                .HasForeignKey(a => a.HomeAirportId).OnDelete(DeleteBehavior.Restrict);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_aircraft_category", EnumText<AircraftCategory>.InClause("category"));
                t.HasCheckConstraint("ck_aircraft_status", EnumText<AircraftStatus>.InClause("status"));
                t.HasCheckConstraint("ck_aircraft_seat_capacity", "seat_capacity BETWEEN 1 AND 50");
                t.HasCheckConstraint("ck_aircraft_specs", "cruise_speed_kts > 0 AND range_nm > 0 AND hourly_rate > 0");
            });
        });

        // ---------------- CREW_MEMBERS ----------------
        mb.Entity<CrewMember>(e =>
        {
            e.HasIndex(c => c.AircraftId);
            e.HasOne(c => c.Aircraft).WithMany(a => a.CrewMembers)
                .HasForeignKey(c => c.AircraftId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_crew_members_role", EnumText<CrewRole>.InClause("role"));
                // BR-03: a pilot must have a licence number
                t.HasCheckConstraint("ck_crew_members_pilot_license",
                    "role NOT IN ('PILOT', 'CO_PILOT') OR (license_no IS NOT NULL AND length(trim(license_no)) > 0)");
            });
        });

        // ---------------- RESERVATIONS ----------------
        mb.Entity<Reservation>(e =>
        {
            e.HasIndex(r => r.BookingRef).IsUnique();
            e.HasIndex(r => new { r.AircraftId, r.BlockStartAt });
            e.HasIndex(r => r.Status);
            e.HasIndex(r => r.UserId);
            e.HasOne(r => r.User).WithMany(u => u.Reservations)
                .HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(r => r.Aircraft).WithMany(a => a.Reservations)
                .HasForeignKey(r => r.AircraftId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(r => r.OriginAirport).WithMany()
                .HasForeignKey(r => r.OriginAirportId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(r => r.DestAirport).WithMany()
                .HasForeignKey(r => r.DestAirportId).OnDelete(DeleteBehavior.Restrict);
            e.Property(r => r.Currency).HasDefaultValue("PHP");
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_reservations_status", EnumText<ReservationStatus>.InClause("status"));
                t.HasCheckConstraint("ck_reservations_trip_type", EnumText<TripType>.InClause("trip_type"));
                // BR-02: origin and destination must differ
                t.HasCheckConstraint("ck_reservations_different_airports", "origin_airport_id <> dest_airport_id");
                t.HasCheckConstraint("ck_reservations_pax_count", "pax_count >= 1");
                t.HasCheckConstraint("ck_reservations_amounts",
                    "base_fare >= 0 AND insurance_fee >= 0 AND discount_amount >= 0 AND points_discount >= 0 " +
                    "AND total_amount >= 0 AND points_redeemed >= 0");
                t.HasCheckConstraint("ck_reservations_return_leg",
                    "(trip_type = 'ONE_WAY' AND return_at IS NULL) OR (trip_type = 'ROUND_TRIP' AND return_at > depart_at)");
                t.HasCheckConstraint("ck_reservations_block_window", "block_end_at > block_start_at");
            });
        });

        // ---------------- RESERVATION_PASSENGERS ----------------
        mb.Entity<ReservationPassenger>(e =>
        {
            e.HasIndex(p => p.ReservationId);
            e.HasOne(p => p.Reservation).WithMany(r => r.Passengers)
                .HasForeignKey(p => p.ReservationId).OnDelete(DeleteBehavior.Cascade);
        });

        // ---------------- PAYMENTS ----------------
        mb.Entity<Payment>(e =>
        {
            e.HasIndex(p => p.GatewayRef).IsUnique();
            e.HasIndex(p => p.CreatedAt);
            e.HasIndex(p => p.ReservationId);
            e.HasIndex(p => p.UserId);
            e.HasOne(p => p.User).WithMany(u => u.Payments)
                .HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(p => p.Reservation).WithMany(r => r.Payments)
                .HasForeignKey(p => p.ReservationId).OnDelete(DeleteBehavior.Restrict);
            e.Property(p => p.Currency).HasDefaultValue("PHP");
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_payments_purpose", EnumText<PaymentPurpose>.InClause("purpose"));
                t.HasCheckConstraint("ck_payments_method", EnumText<PaymentMethod>.InClause("method"));
                t.HasCheckConstraint("ck_payments_status", EnumText<PaymentStatus>.InClause("status"));
                t.HasCheckConstraint("ck_payments_amount_positive", "amount > 0");
                t.HasCheckConstraint("ck_payments_reservation_required",
                    "purpose <> 'RESERVATION' OR reservation_id IS NOT NULL");
                t.HasCheckConstraint("ck_payments_refund_amount",
                    "refund_amount IS NULL OR (refund_amount >= 0 AND refund_amount <= amount)");
            });
        });

        // ---------------- LIVE_FLIGHT_DATA ----------------
        mb.Entity<LiveFlightData>(e =>
        {
            e.HasIndex(l => new { l.ReservationId, l.UpdatedAt });
            e.HasIndex(l => new { l.AircraftId, l.UpdatedAt });
            e.HasOne(l => l.Aircraft).WithMany(a => a.LiveFlightData)
                .HasForeignKey(l => l.AircraftId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(l => l.Reservation).WithMany(r => r.LiveFlightData)
                .HasForeignKey(l => l.ReservationId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_live_flight_data_status", EnumText<FlightStatus>.InClause("flight_status"));
                t.HasCheckConstraint("ck_live_flight_data_position",
                    "(latitude IS NULL OR latitude BETWEEN -90 AND 90) AND (longitude IS NULL OR longitude BETWEEN -180 AND 180)");
            });
        });

        // ---------------- SUBSCRIPTION_TIERS ----------------
        mb.Entity<SubscriptionTier>(e =>
        {
            e.HasIndex(t => t.Name).IsUnique();
            e.ToTable(t => t.HasCheckConstraint("ck_subscription_tiers_values",
                "monthly_fee >= 0 AND discount_percent BETWEEN 0 AND 100 AND points_multiplier >= 0"));
        });

        // ---------------- TOPUP_WALLETS (1:1 with USERS) ----------------
        mb.Entity<TopupWallet>(e =>
        {
            e.HasIndex(w => w.UserId).IsUnique(); // BR-05: at most one wallet per customer
            e.HasOne(w => w.User).WithOne(u => u.Wallet)
                .HasForeignKey<TopupWallet>(w => w.UserId).OnDelete(DeleteBehavior.Cascade);
            e.Property(w => w.Currency).HasDefaultValue("PHP");
            // BR-05: the balance can never go below zero
            e.ToTable(t => t.HasCheckConstraint("ck_topup_wallets_balance_non_negative", "balance >= 0"));
        });

        // ---------------- WALLET_TRANSACTIONS ----------------
        mb.Entity<WalletTransaction>(e =>
        {
            e.HasIndex(t => new { t.WalletId, t.CreatedAt });
            e.HasOne(t => t.Wallet).WithMany(w => w.Transactions)
                .HasForeignKey(t => t.WalletId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(t => t.Payment).WithMany()
                .HasForeignKey(t => t.PaymentId).OnDelete(DeleteBehavior.SetNull);
            e.HasOne(t => t.Reservation).WithMany()
                .HasForeignKey(t => t.ReservationId).OnDelete(DeleteBehavior.SetNull);
            e.ToTable(t => t.HasCheckConstraint("ck_wallet_transactions_type",
                EnumText<WalletTransactionType>.InClause("type")));
        });

        // ---------------- REWARDS ----------------
        mb.Entity<Reward>(e =>
        {
            e.HasIndex(r => new { r.UserId, r.CreatedAt });
            e.HasIndex(r => r.ReservationId);
            e.HasOne(r => r.User).WithMany(u => u.Rewards)
                .HasForeignKey(r => r.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(r => r.Reservation).WithMany(res => res.Rewards)
                .HasForeignKey(r => r.ReservationId).OnDelete(DeleteBehavior.SetNull);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("ck_rewards_type", EnumText<RewardType>.InClause("type"));
                t.HasCheckConstraint("ck_rewards_points_sign",
                    "(type IN ('EARNED', 'BONUS') AND points > 0) OR (type IN ('REDEEMED', 'EXPIRED') AND points < 0) " +
                    "OR (type = 'ADJUSTMENT' AND points <> 0)");
            });
        });

        // ---------------- REWARD_RULES ----------------
        mb.Entity<RewardRule>(e =>
        {
            e.Property(r => r.PointsPer100Php).HasColumnName("points_per_100_php");
            // Only one rule may be active at a time
            e.HasIndex(r => r.IsActive).IsUnique().HasFilter("is_active");
            e.ToTable(t => t.HasCheckConstraint("ck_reward_rules_values",
                "points_per_100_php >= 0 AND peso_value_per_point > 0 AND min_redeem_points >= 0 " +
                "AND max_redeem_percent BETWEEN 0 AND 100 AND expiry_months >= 0"));
        });

        // ---------------- AUDIT_LOGS ----------------
        mb.Entity<AuditLog>(e =>
        {
            e.HasIndex(a => a.CreatedAt);
            e.HasIndex(a => new { a.EntityType, a.EntityId });
            e.HasOne(a => a.User).WithMany()
                .HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.SetNull);
        });

        // Database-side defaults so rows added from the Supabase dashboard also get ids and timestamps.
        foreach (var entity in mb.Model.GetEntityTypes())
        {
            var id = entity.FindProperty("Id");
            if (id is not null && id.ClrType == typeof(Guid)) id.SetDefaultValueSql("gen_random_uuid()");

            var createdAt = entity.FindProperty("CreatedAt");
            createdAt?.SetDefaultValueSql("now()");
        }
    }

    /// <summary>Automatically stamps CreatedAt/UpdatedAt on every save.</summary>
    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State == EntityState.Added)
            {
                SetIfDefault(entry, "CreatedAt", now);
                SetIfDefault(entry, "UpdatedAt", now);
            }
            else if (entry.State == EntityState.Modified && entry.Metadata.FindProperty("UpdatedAt") is not null
                     && entry.Entity is not Models.LiveFlightData)
            {
                entry.Property("UpdatedAt").CurrentValue = now;
            }
        }
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private static void SetIfDefault(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry, string property, DateTime now)
    {
        if (entry.Metadata.FindProperty(property) is null) return;
        var prop = entry.Property(property);
        if (prop.CurrentValue is DateTime dt && dt == default) prop.CurrentValue = now;
    }
}
