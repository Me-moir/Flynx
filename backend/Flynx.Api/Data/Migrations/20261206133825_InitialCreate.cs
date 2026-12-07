using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Flynx.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "airports",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    code = table.Column<string>(type: "character varying(4)", maxLength: 4, nullable: false),
                    name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    city = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    country = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    type = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    latitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: false),
                    longitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_airports", x => x.id);
                    table.CheckConstraint("ck_airports_coordinates", "latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180");
                    table.CheckConstraint("ck_airports_type", "type IN ('AIRPORT', 'HELIPORT')");
                });

            migrationBuilder.CreateTable(
                name: "reward_rules",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    points_per_100_php = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: false),
                    peso_value_per_point = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: false),
                    min_redeem_points = table.Column<int>(type: "integer", nullable: false),
                    max_redeem_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    expiry_months = table.Column<int>(type: "integer", nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reward_rules", x => x.id);
                    table.CheckConstraint("ck_reward_rules_values", "points_per_100_php >= 0 AND peso_value_per_point > 0 AND min_redeem_points >= 0 AND max_redeem_percent BETWEEN 0 AND 100 AND expiry_months >= 0");
                });

            migrationBuilder.CreateTable(
                name: "subscription_tiers",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    name = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    monthly_fee = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: false),
                    discount_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    points_multiplier = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: false),
                    description = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_subscription_tiers", x => x.id);
                    table.CheckConstraint("ck_subscription_tiers_values", "monthly_fee >= 0 AND discount_percent BETWEEN 0 AND 100 AND points_multiplier >= 0");
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    auth_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    role = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    first_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    middle_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    last_name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    email = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    birthday = table.Column<DateOnly>(type: "date", nullable: true),
                    address = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    phone_no = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    subscription_tier_id = table.Column<Guid>(type: "uuid", nullable: true),
                    subscription_expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    last_login_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.id);
                    table.CheckConstraint("ck_users_role", "role IN ('CUSTOMER', 'OWNER', 'ADMIN')");
                    table.ForeignKey(
                        name: "fk_users_subscription_tiers_subscription_tier_id",
                        column: x => x.subscription_tier_id,
                        principalTable: "subscription_tiers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "audit_logs",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    action = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    entity_type = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    entity_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    details = table.Column<string>(type: "text", nullable: true),
                    ip_address = table.Column<string>(type: "character varying(45)", maxLength: 45, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_audit_logs", x => x.id);
                    table.ForeignKey(
                        name: "fk_audit_logs_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "owners",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    license_cert = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    company_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    verification_status = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    verified_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    verification_notes = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_owners", x => x.id);
                    table.CheckConstraint("ck_owners_verification_status", "verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED')");
                    table.ForeignKey(
                        name: "fk_owners_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "topup_wallets",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    balance = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false, defaultValue: "PHP"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_topup_wallets", x => x.id);
                    table.CheckConstraint("ck_topup_wallets_balance_non_negative", "balance >= 0");
                    table.ForeignKey(
                        name: "fk_topup_wallets_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "aircraft",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    home_airport_id = table.Column<Guid>(type: "uuid", nullable: false),
                    registration_no = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    model = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    category = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    seat_capacity = table.Column<int>(type: "integer", nullable: false),
                    cruise_speed_kts = table.Column<int>(type: "integer", nullable: false),
                    range_nm = table.Column<int>(type: "integer", nullable: false),
                    hourly_rate = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    insurance_policy = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    year_built = table.Column<int>(type: "integer", nullable: true),
                    image_url = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_aircraft", x => x.id);
                    table.CheckConstraint("ck_aircraft_category", "category IN ('JET', 'HELICOPTER', 'TURBOPROP', 'PISTON')");
                    table.CheckConstraint("ck_aircraft_seat_capacity", "seat_capacity BETWEEN 1 AND 50");
                    table.CheckConstraint("ck_aircraft_specs", "cruise_speed_kts > 0 AND range_nm > 0 AND hourly_rate > 0");
                    table.CheckConstraint("ck_aircraft_status", "status IN ('ACTIVE', 'MAINTENANCE', 'INACTIVE')");
                    table.ForeignKey(
                        name: "fk_aircraft_airports_home_airport_id",
                        column: x => x.home_airport_id,
                        principalTable: "airports",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_aircraft_owners_owner_id",
                        column: x => x.owner_id,
                        principalTable: "owners",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "crew_members",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    aircraft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    role = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    license_no = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    license_expiry = table.Column<DateOnly>(type: "date", nullable: true),
                    phone_no = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_crew_members", x => x.id);
                    table.CheckConstraint("ck_crew_members_pilot_license", "role NOT IN ('PILOT', 'CO_PILOT') OR (license_no IS NOT NULL AND length(trim(license_no)) > 0)");
                    table.CheckConstraint("ck_crew_members_role", "role IN ('PILOT', 'CO_PILOT', 'CABIN_CREW', 'ENGINEER')");
                    table.ForeignKey(
                        name: "fk_crew_members_aircraft_aircraft_id",
                        column: x => x.aircraft_id,
                        principalTable: "aircraft",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "reservations",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    booking_ref = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    aircraft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    origin_airport_id = table.Column<Guid>(type: "uuid", nullable: false),
                    dest_airport_id = table.Column<Guid>(type: "uuid", nullable: false),
                    trip_type = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    depart_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    return_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    est_flight_minutes = table.Column<int>(type: "integer", nullable: false),
                    distance_km = table.Column<decimal>(type: "numeric(8,1)", precision: 8, scale: 1, nullable: false),
                    block_start_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    block_end_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    pax_count = table.Column<int>(type: "integer", nullable: false),
                    insured = table.Column<bool>(type: "boolean", nullable: false),
                    status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    base_fare = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    insurance_fee = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    discount_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    discount_amount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    points_redeemed = table.Column<int>(type: "integer", nullable: false),
                    points_discount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    total_amount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false, defaultValue: "PHP"),
                    special_requests = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    hold_expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    confirmed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    cancelled_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    cancellation_reason = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    completed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reservations", x => x.id);
                    table.CheckConstraint("ck_reservations_amounts", "base_fare >= 0 AND insurance_fee >= 0 AND discount_amount >= 0 AND points_discount >= 0 AND total_amount >= 0 AND points_redeemed >= 0");
                    table.CheckConstraint("ck_reservations_block_window", "block_end_at > block_start_at");
                    table.CheckConstraint("ck_reservations_different_airports", "origin_airport_id <> dest_airport_id");
                    table.CheckConstraint("ck_reservations_pax_count", "pax_count >= 1");
                    table.CheckConstraint("ck_reservations_return_leg", "(trip_type = 'ONE_WAY' AND return_at IS NULL) OR (trip_type = 'ROUND_TRIP' AND return_at > depart_at)");
                    table.CheckConstraint("ck_reservations_status", "status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')");
                    table.CheckConstraint("ck_reservations_trip_type", "trip_type IN ('ONE_WAY', 'ROUND_TRIP')");
                    table.ForeignKey(
                        name: "fk_reservations_aircraft_aircraft_id",
                        column: x => x.aircraft_id,
                        principalTable: "aircraft",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reservations_airports_dest_airport_id",
                        column: x => x.dest_airport_id,
                        principalTable: "airports",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reservations_airports_origin_airport_id",
                        column: x => x.origin_airport_id,
                        principalTable: "airports",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reservations_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "live_flight_data",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    aircraft_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reservation_id = table.Column<Guid>(type: "uuid", nullable: true),
                    source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    latitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: true),
                    longitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: true),
                    altitude_ft = table.Column<int>(type: "integer", nullable: true),
                    ground_speed_kts = table.Column<int>(type: "integer", nullable: true),
                    heading_deg = table.Column<int>(type: "integer", nullable: true),
                    flight_status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_live_flight_data", x => x.id);
                    table.CheckConstraint("ck_live_flight_data_position", "(latitude IS NULL OR latitude BETWEEN -90 AND 90) AND (longitude IS NULL OR longitude BETWEEN -180 AND 180)");
                    table.CheckConstraint("ck_live_flight_data_status", "flight_status IN ('SCHEDULED', 'IN_FLIGHT', 'LANDED', 'DELAYED', 'CANCELLED')");
                    table.ForeignKey(
                        name: "fk_live_flight_data_aircraft_aircraft_id",
                        column: x => x.aircraft_id,
                        principalTable: "aircraft",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_live_flight_data_reservations_reservation_id",
                        column: x => x.reservation_id,
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "payments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reservation_id = table.Column<Guid>(type: "uuid", nullable: true),
                    purpose = table.Column<string>(type: "character varying(14)", maxLength: 14, nullable: false),
                    method = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    method_detail = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    amount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false, defaultValue: "PHP"),
                    status = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    gateway_ref = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    failure_reason = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    refund_amount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    refunded_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    description = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    paid_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_payments", x => x.id);
                    table.CheckConstraint("ck_payments_amount_positive", "amount > 0");
                    table.CheckConstraint("ck_payments_method", "method IN ('CARD', 'EWALLET', 'BANK_TRANSFER', 'CRYPTO', 'WALLET')");
                    table.CheckConstraint("ck_payments_purpose", "purpose IN ('RESERVATION', 'WALLET_TOPUP', 'SUBSCRIPTION')");
                    table.CheckConstraint("ck_payments_refund_amount", "refund_amount IS NULL OR (refund_amount >= 0 AND refund_amount <= amount)");
                    table.CheckConstraint("ck_payments_reservation_required", "purpose <> 'RESERVATION' OR reservation_id IS NOT NULL");
                    table.CheckConstraint("ck_payments_status", "status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')");
                    table.ForeignKey(
                        name: "fk_payments_reservations_reservation_id",
                        column: x => x.reservation_id,
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_payments_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "reservation_passengers",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    reservation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    birth_date = table.Column<DateOnly>(type: "date", nullable: true),
                    nationality = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    id_document_no = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    is_lead = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reservation_passengers", x => x.id);
                    table.ForeignKey(
                        name: "fk_reservation_passengers_reservations_reservation_id",
                        column: x => x.reservation_id,
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "rewards",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reservation_id = table.Column<Guid>(type: "uuid", nullable: true),
                    points = table.Column<int>(type: "integer", nullable: false),
                    type = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    description = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_rewards", x => x.id);
                    table.CheckConstraint("ck_rewards_points_sign", "(type IN ('EARNED', 'BONUS') AND points > 0) OR (type IN ('REDEEMED', 'EXPIRED') AND points < 0) OR (type = 'ADJUSTMENT' AND points <> 0)");
                    table.CheckConstraint("ck_rewards_type", "type IN ('EARNED', 'REDEEMED', 'BONUS', 'EXPIRED', 'ADJUSTMENT')");
                    table.ForeignKey(
                        name: "fk_rewards_reservations_reservation_id",
                        column: x => x.reservation_id,
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_rewards_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "wallet_transactions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    wallet_id = table.Column<Guid>(type: "uuid", nullable: false),
                    type = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    balance_after = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    payment_id = table.Column<Guid>(type: "uuid", nullable: true),
                    reservation_id = table.Column<Guid>(type: "uuid", nullable: true),
                    description = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_wallet_transactions", x => x.id);
                    table.CheckConstraint("ck_wallet_transactions_type", "type IN ('TOPUP', 'PAYMENT', 'REFUND', 'SUBSCRIPTION', 'REWARD', 'ADJUSTMENT')");
                    table.ForeignKey(
                        name: "fk_wallet_transactions_payments_payment_id",
                        column: x => x.payment_id,
                        principalTable: "payments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_wallet_transactions_reservations_reservation_id",
                        column: x => x.reservation_id,
                        principalTable: "reservations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_wallet_transactions_topup_wallets_wallet_id",
                        column: x => x.wallet_id,
                        principalTable: "topup_wallets",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_aircraft_category_status",
                table: "aircraft",
                columns: new[] { "category", "status" });

            migrationBuilder.CreateIndex(
                name: "ix_aircraft_home_airport_id",
                table: "aircraft",
                column: "home_airport_id");

            migrationBuilder.CreateIndex(
                name: "ix_aircraft_owner_id",
                table: "aircraft",
                column: "owner_id");

            migrationBuilder.CreateIndex(
                name: "ix_aircraft_registration_no",
                table: "aircraft",
                column: "registration_no",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_airports_code",
                table: "airports",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_audit_logs_created_at",
                table: "audit_logs",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "ix_audit_logs_entity_type_entity_id",
                table: "audit_logs",
                columns: new[] { "entity_type", "entity_id" });

            migrationBuilder.CreateIndex(
                name: "ix_audit_logs_user_id",
                table: "audit_logs",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_crew_members_aircraft_id",
                table: "crew_members",
                column: "aircraft_id");

            migrationBuilder.CreateIndex(
                name: "ix_live_flight_data_aircraft_id_updated_at",
                table: "live_flight_data",
                columns: new[] { "aircraft_id", "updated_at" });

            migrationBuilder.CreateIndex(
                name: "ix_live_flight_data_reservation_id_updated_at",
                table: "live_flight_data",
                columns: new[] { "reservation_id", "updated_at" });

            migrationBuilder.CreateIndex(
                name: "ix_owners_user_id",
                table: "owners",
                column: "user_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_payments_created_at",
                table: "payments",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "ix_payments_gateway_ref",
                table: "payments",
                column: "gateway_ref",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_payments_reservation_id",
                table: "payments",
                column: "reservation_id");

            migrationBuilder.CreateIndex(
                name: "ix_payments_user_id",
                table: "payments",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservation_passengers_reservation_id",
                table: "reservation_passengers",
                column: "reservation_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_aircraft_id_block_start_at",
                table: "reservations",
                columns: new[] { "aircraft_id", "block_start_at" });

            migrationBuilder.CreateIndex(
                name: "ix_reservations_booking_ref",
                table: "reservations",
                column: "booking_ref",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_reservations_dest_airport_id",
                table: "reservations",
                column: "dest_airport_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_origin_airport_id",
                table: "reservations",
                column: "origin_airport_id");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_status",
                table: "reservations",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_reservations_user_id",
                table: "reservations",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_reward_rules_is_active",
                table: "reward_rules",
                column: "is_active",
                unique: true,
                filter: "is_active");

            migrationBuilder.CreateIndex(
                name: "ix_rewards_reservation_id",
                table: "rewards",
                column: "reservation_id");

            migrationBuilder.CreateIndex(
                name: "ix_rewards_user_id_created_at",
                table: "rewards",
                columns: new[] { "user_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "ix_subscription_tiers_name",
                table: "subscription_tiers",
                column: "name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_topup_wallets_user_id",
                table: "topup_wallets",
                column: "user_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_users_auth_user_id",
                table: "users",
                column: "auth_user_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_users_email",
                table: "users",
                column: "email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_users_role",
                table: "users",
                column: "role");

            migrationBuilder.CreateIndex(
                name: "ix_users_subscription_tier_id",
                table: "users",
                column: "subscription_tier_id");

            migrationBuilder.CreateIndex(
                name: "ix_wallet_transactions_payment_id",
                table: "wallet_transactions",
                column: "payment_id");

            migrationBuilder.CreateIndex(
                name: "ix_wallet_transactions_reservation_id",
                table: "wallet_transactions",
                column: "reservation_id");

            migrationBuilder.CreateIndex(
                name: "ix_wallet_transactions_wallet_id_created_at",
                table: "wallet_transactions",
                columns: new[] { "wallet_id", "created_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "audit_logs");

            migrationBuilder.DropTable(
                name: "crew_members");

            migrationBuilder.DropTable(
                name: "live_flight_data");

            migrationBuilder.DropTable(
                name: "reservation_passengers");

            migrationBuilder.DropTable(
                name: "reward_rules");

            migrationBuilder.DropTable(
                name: "rewards");

            migrationBuilder.DropTable(
                name: "wallet_transactions");

            migrationBuilder.DropTable(
                name: "payments");

            migrationBuilder.DropTable(
                name: "topup_wallets");

            migrationBuilder.DropTable(
                name: "reservations");

            migrationBuilder.DropTable(
                name: "aircraft");

            migrationBuilder.DropTable(
                name: "airports");

            migrationBuilder.DropTable(
                name: "owners");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropTable(
                name: "subscription_tiers");
        }
    }
}
