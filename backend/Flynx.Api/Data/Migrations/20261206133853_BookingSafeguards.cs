using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Flynx.Api.Data.Migrations
{
    /// <summary>
    /// Database-level safeguards that EF Core's model cannot express:
    /// 1. BR-08 "no double booking": an exclusion constraint makes PostgreSQL itself reject two
    ///    PENDING/CONFIRMED reservations of the same aircraft whose block windows overlap.
    /// 2. Supabase exposes the public schema through its Data API. FLYNX only talks to the database
    ///    through the C# backend, so Row Level Security is switched on (with no policies) and the
    ///    anon/authenticated roles lose direct table access.
    /// </summary>
    public partial class BookingSafeguards : Migration
    {
        private static readonly string[] Tables =
        [
            "users", "owners", "airports", "aircraft", "crew_members", "reservations", "reservation_passengers",
            "payments", "live_flight_data", "subscription_tiers", "topup_wallets", "wallet_transactions",
            "rewards", "reward_rules", "audit_logs", "__EFMigrationsHistory",
        ];

        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'btree_gist') THEN
                    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
                      CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
                    ELSE
                      CREATE EXTENSION IF NOT EXISTS btree_gist;
                    END IF;
                    ALTER TABLE reservations ADD CONSTRAINT ex_reservations_no_double_booking
                      EXCLUDE USING gist (aircraft_id WITH =, tstzrange(block_start_at, block_end_at, '[)') WITH &&)
                      WHERE (status IN ('PENDING', 'CONFIRMED'));
                  ELSE
                    RAISE NOTICE 'btree_gist is not available: double booking is prevented by the application only.';
                  END IF;
                END $$;
                """);

            var list = string.Join(", ", Tables.Select(t => $"'{t}'"));
            migrationBuilder.Sql($$"""
                DO $$
                DECLARE t text;
                BEGIN
                  FOREACH t IN ARRAY ARRAY[{{list}}] LOOP
                    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
                    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                      EXECUTE format('REVOKE ALL ON TABLE %I FROM anon', t);
                    END IF;
                    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                      EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', t);
                    END IF;
                  END LOOP;
                END $$;
                """);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("ALTER TABLE reservations DROP CONSTRAINT IF EXISTS ex_reservations_no_double_booking;");
            var list = string.Join(", ", Tables.Select(t => $"'{t}'"));
            migrationBuilder.Sql($$"""
                DO $$
                DECLARE t text;
                BEGIN
                  FOREACH t IN ARRAY ARRAY[{{list}}] LOOP
                    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
                  END LOOP;
                END $$;
                """);
        }
    }
}
