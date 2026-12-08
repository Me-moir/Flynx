using Flynx.Api.Auth;
using Flynx.Api.Common;
using Flynx.Api.Models;
using Flynx.Api.Services;
using Flynx.Api.Validation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Flynx.Api.Data;

public class SeedOptions
{
    public const string Section = "Seed";
    /// <summary>Apply pending EF Core migrations when the API starts.</summary>
    public bool AutoMigrate { get; set; } = true;
    /// <summary>Load the demo data set into an empty database.</summary>
    public bool DemoData { get; set; } = true;
    /// <summary>Create Supabase Auth logins for the demo accounts (needs Supabase:SecretKey).</summary>
    public bool CreateAuthUsers { get; set; } = true;
    /// <summary>
    /// Password for the demo logins the API creates. No default: the repository is public, so a
    /// password written here would let anyone sign in as the demo admin. Set it in
    /// appsettings.Local.json, or as Seed__DemoPassword on the server. Empty means no demo logins are created.
    /// </summary>
    public string DemoPassword { get; set; } = "";
    /// <summary>On startup, make sure one demo flight is in the air so live tracking can be shown.</summary>
    public bool KeepDemoFlightAirborne { get; set; } = true;
}

/// <summary>
/// Realistic sample data for the live demo: Philippine airports and helipads, four operators,
/// thirteen aircraft with crews, five customers and about six months of bookings, payments,
/// wallet activity and reward points. Runs only when the USERS table is empty.
/// </summary>
public class DbSeeder(
    AppDbContext db,
    PricingService pricing,
    SupabaseAuthClient supabase,
    IOptions<SeedOptions> options,
    ILogger<DbSeeder> logger)
{
    private readonly SeedOptions _opt = options.Value;
    private readonly DateTime _now = Truncate(DateTime.UtcNow);
    private readonly Random _random = new(2609);

    public const string DemoCustomerEmail = "customer@flynx.test";

    public static async Task InitializeAsync(IServiceProvider services, ILogger logger)
    {
        await using var scope = services.CreateAsyncScope();
        var opt = scope.ServiceProvider.GetRequiredService<IOptions<SeedOptions>>().Value;
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        try
        {
            if (opt.AutoMigrate)
            {
                var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
                if (pending.Count > 0)
                {
                    logger.LogInformation("Applying {Count} migration(s): {Names}", pending.Count, string.Join(", ", pending));
                    await db.Database.MigrateAsync();
                }
            }
            var seeder = scope.ServiceProvider.GetRequiredService<DbSeeder>();
            if (opt.DemoData) await seeder.SeedAsync();
            if (opt.DemoData && opt.KeepDemoFlightAirborne) await seeder.EnsureLiveDemoFlightAsync(force: false);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Database initialisation failed. The API starts anyway; check ConnectionStrings:DefaultConnection.");
        }
    }

    // ==================================================================================== entry point

    public async Task SeedAsync(CancellationToken ct = default)
    {
        if (await db.Users.AnyAsync(ct))
        {
            await LinkDemoLoginsAsync(ct);
            return;
        }
        logger.LogInformation("Empty database — loading FLYNX demo data…");

        var tiers = SeedTiers();
        var rule = SeedRewardRule();
        var airports = SeedAirports();
        var people = SeedPeople(tiers);
        var fleet = SeedFleet(people, airports);
        SeedCrew(fleet);
        await db.SaveChangesAsync(ct);

        SeedBookings(people, fleet, airports, tiers, rule);
        SeedAudit(people);
        await db.SaveChangesAsync(ct);

        await LinkDemoLoginsAsync(ct);
        logger.LogInformation("Demo data loaded: {Users} users, {Aircraft} aircraft, {Reservations} reservations",
            await db.Users.CountAsync(ct), await db.Aircraft.CountAsync(ct), await db.Reservations.CountAsync(ct));
    }

    // ==================================================================================== reference data

    private Dictionary<string, SubscriptionTier> SeedTiers()
    {
        var created = _now.AddDays(-420);
        SubscriptionTier T(string name, decimal fee, decimal discount, decimal multiplier, int order, string description) => new()
        {
            Id = Guid.NewGuid(), Name = name, MonthlyFee = fee, DiscountPercent = discount, PointsMultiplier = multiplier,
            SortOrder = order, Description = description, IsActive = true, CreatedAt = created,
        };
        var tiers = new[]
        {
            T("Basic", 0, 0, 1.0m, 0, "Pay as you fly. Earn 1 point for every ₱100 spent."),
            T("Silver", 1500, 5, 1.5m, 1, "5% off every charter fare and 1.5× reward points."),
            T("Gold", 4500, 10, 2.0m, 2, "10% off every charter fare and double reward points."),
            T("Platinum", 12000, 15, 3.0m, 3, "15% off every charter fare and triple reward points."),
        };
        db.SubscriptionTiers.AddRange(tiers);
        return tiers.ToDictionary(t => t.Name);
    }

    private RewardRule SeedRewardRule()
    {
        var rule = new RewardRule
        {
            Id = Guid.NewGuid(), Name = "Standard rewards", PointsPer100Php = 1, PesoValuePerPoint = 1,
            MinRedeemPoints = 500, MaxRedeemPercent = 50, ExpiryMonths = 12, IsActive = true,
            CreatedAt = _now.AddDays(-420), UpdatedAt = _now.AddDays(-420),
        };
        db.RewardRules.Add(rule);
        return rule;
    }

    private Dictionary<string, Airport> SeedAirports()
    {
        var created = _now.AddDays(-420);
        Airport A(string code, string name, string city, decimal lat, decimal lng, AirportType type = AirportType.Airport,
            string country = "Philippines") => new()
        {
            Id = Guid.NewGuid(), Code = code, Name = name, City = city, Country = country, Type = type,
            Latitude = lat, Longitude = lng, IsActive = true, CreatedAt = created,
        };
        var list = new[]
        {
            A("MNL", "Ninoy Aquino International Airport", "Manila", 14.508600m, 121.019400m),
            A("CRK", "Clark International Airport", "Clark, Pampanga", 15.185900m, 120.560300m),
            A("SFS", "Subic Bay International Airport", "Subic Bay, Zambales", 14.794400m, 120.271000m),
            A("BAG", "Loakan Airport", "Baguio", 16.375100m, 120.619000m),
            A("LAO", "Laoag International Airport", "Laoag, Ilocos Norte", 18.178100m, 120.531900m),
            A("USU", "Francisco B. Reyes Airport", "Coron, Palawan", 12.121500m, 120.100000m),
            A("ENI", "El Nido (Lio) Airport", "El Nido, Palawan", 11.202500m, 119.416900m),
            A("PPS", "Puerto Princesa International Airport", "Puerto Princesa, Palawan", 9.742100m, 118.758900m),
            A("MPH", "Godofredo P. Ramos Airport", "Caticlan (Boracay), Aklan", 11.924500m, 121.954000m),
            A("ILO", "Iloilo International Airport", "Iloilo", 10.833000m, 122.493000m),
            A("BCD", "Bacolod–Silay Airport", "Bacolod, Negros Occidental", 10.776400m, 123.015000m),
            A("CEB", "Mactan–Cebu International Airport", "Cebu", 10.307500m, 123.979400m),
            A("TAG", "Bohol–Panglao International Airport", "Panglao, Bohol", 9.566700m, 123.775000m),
            A("IAO", "Sayak Airport", "Siargao, Surigao del Norte", 9.859100m, 126.014000m),
            A("DVO", "Francisco Bangoy International Airport", "Davao City", 7.125500m, 125.645800m),
            A("MKTH", "Makati CBD Helipad", "Makati, Metro Manila", 14.554700m, 121.024400m, AirportType.Heliport),
            A("BGCH", "Bonifacio Global City Helipad", "Taguig, Metro Manila", 14.550800m, 121.050300m, AirportType.Heliport),
            A("TGYH", "Tagaytay Highlands Helipad", "Tagaytay, Cavite", 14.080600m, 121.001100m, AirportType.Heliport),
            A("HKG", "Hong Kong International Airport", "Hong Kong", 22.308000m, 113.918500m, country: "Hong Kong SAR"),
            A("SIN", "Singapore Changi Airport", "Singapore", 1.364400m, 103.991500m, country: "Singapore"),
        };
        db.Airports.AddRange(list);
        return list.ToDictionary(a => a.Code);
    }

    private sealed class People
    {
        public User Admin = null!;
        public Owner Santos = null!, Villanueva = null!, Mendoza = null!, Lim = null!;
        public User Juan = null!, Ana = null!, Miguel = null!, Sofia = null!, Paolo = null!;
        public IEnumerable<User> Customers => [Juan, Ana, Miguel, Sofia, Paolo];
    }

    private People SeedPeople(Dictionary<string, SubscriptionTier> tiers)
    {
        User U(UserRole role, string first, string last, string email, int bornYear, int bornMonth, int bornDay, string phone,
            string address, int createdDaysAgo, string? middle = null) => new()
        {
            Id = Guid.NewGuid(), Role = role, FirstName = first, MiddleName = middle, LastName = last, Email = email,
            Birthday = new DateOnly(bornYear, bornMonth, bornDay), PhoneNo = phone, Address = address, IsActive = true,
            CreatedAt = _now.AddDays(-createdDaysAgo), UpdatedAt = _now.AddDays(-createdDaysAgo),
        };
        Owner O(User user, string licence, string company, VerificationStatus status, string? notes = null) => new()
        {
            Id = Guid.NewGuid(), User = user, UserId = user.Id, LicenseCert = licence, CompanyName = company,
            VerificationStatus = status, VerificationNotes = notes,
            VerifiedAt = status == VerificationStatus.Verified ? user.CreatedAt.AddDays(2) : null, CreatedAt = user.CreatedAt,
        };

        var p = new People
        {
            Admin = U(UserRole.Admin, "Andrea", "Villareal", "admin@flynx.test", 1990, 3, 14, "+63 917 555 0100",
                "FLYNX Operations Center, Pasay City", 420),
        };
        p.Santos = O(U(UserRole.Owner, "Maria", "Santos", "owner@flynx.test", 1978, 7, 2, "+63 917 555 0111",
                "Hangar 3, General Aviation Area, NAIA, Pasay City", 400, "Luisa"),
            "CAAP-AOC-2019-0147", "Santos Aviation Group", VerificationStatus.Verified);
        p.Villanueva = O(U(UserRole.Owner, "Ramon", "Villanueva", "ramon.villanueva@flynx.test", 1981, 11, 23, "+63 918 555 0122",
                "Domestic Road, Pasay City", 390),
            "CAAP-AOC-2020-0233", "Island Rotors Inc.", VerificationStatus.Verified);
        p.Mendoza = O(U(UserRole.Owner, "Isabel", "Cruz-Mendoza", "isabel.mendoza@flynx.test", 1985, 1, 9, "+63 919 555 0133",
                "Airport Road, Lapu-Lapu City, Cebu", 380),
            "CAAP-AOC-2018-0098", "Visayas Sky Charters", VerificationStatus.Verified);
        p.Lim = O(U(UserRole.Owner, "Carmela", "Lim", "carmela.lim@flynx.test", 1988, 5, 30, "+63 920 555 0144",
                "Clark Freeport Zone, Pampanga", 6),
            "CAAP-AOC-2025-0412", "Lim Air Services", VerificationStatus.Pending);

        p.Juan = U(UserRole.Customer, "Juan", "Dela Cruz", DemoCustomerEmail, 1986, 6, 12, "09171234567",
            "25 Mabini St., Poblacion, Makati City", 260, "Santos");
        p.Ana = U(UserRole.Customer, "Ana", "Reyes", "ana.reyes@flynx.test", 1994, 2, 18, "09181234567",
            "12 Katipunan Ave., Quezon City", 200);
        p.Miguel = U(UserRole.Customer, "Miguel", "Tan", "miguel.tan@flynx.test", 1975, 9, 3, "09191234567",
            "88 Bonifacio High Street, Taguig City", 230);
        p.Sofia = U(UserRole.Customer, "Sofia", "Garcia", "sofia.garcia@flynx.test", 1991, 12, 7, "09201234567",
            "8 Osmeña Blvd., Cebu City", 190);
        p.Paolo = U(UserRole.Customer, "Paolo", "Aquino", "paolo.aquino@flynx.test", 1999, 4, 25, "09211234567",
            "45 Session Rd., Baguio City", 400);

        // Memberships (paid tiers run month to month; see the SUBSCRIPTION payments below)
        p.Juan.SubscriptionTierId = tiers["Gold"].Id; p.Juan.SubscriptionExpiresAt = _now.AddDays(20);
        p.Miguel.SubscriptionTierId = tiers["Platinum"].Id; p.Miguel.SubscriptionExpiresAt = _now.AddDays(12);
        p.Sofia.SubscriptionTierId = tiers["Silver"].Id; p.Sofia.SubscriptionExpiresAt = _now.AddDays(5);
        p.Ana.SubscriptionTierId = tiers["Basic"].Id;
        p.Paolo.SubscriptionTierId = tiers["Basic"].Id;
        p.Juan.LastLoginAt = _now.AddHours(-3);
        p.Miguel.LastLoginAt = _now.AddDays(-1);

        db.Users.Add(p.Admin);
        db.Owners.AddRange(p.Santos, p.Villanueva, p.Mendoza, p.Lim);
        db.Users.AddRange(p.Customers);
        foreach (var c in p.Customers)
        {
            db.TopupWallets.Add(new TopupWallet { Id = Guid.NewGuid(), UserId = c.Id, User = c, Balance = 0, UpdatedAt = c.CreatedAt });
        }
        return p;
    }

    private sealed class Fleet
    {
        public Aircraft G650 = null!, Challenger = null!, Phenom = null!, HondaJet = null!, Cj4 = null!;
        public Aircraft H125 = null!, Bell505 = null!, R66 = null!, Aw139 = null!, S76 = null!;
        public Aircraft Pc12 = null!, KingAir = null!, Caravan = null!;
        public IEnumerable<Aircraft> All => [G650, Challenger, Phenom, HondaJet, Cj4, H125, Bell505, R66, Aw139, S76, Pc12, KingAir, Caravan];
    }

    private Fleet SeedFleet(People p, Dictionary<string, Airport> ap)
    {
        Aircraft A(Owner owner, Airport home, string reg, string model, AircraftCategory category, int seats, int kts, int rangeNm,
            decimal rate, int year, string policy, string description, AircraftStatus status = AircraftStatus.Active) => new()
        {
            Id = Guid.NewGuid(), OwnerId = owner.Id, Owner = owner, HomeAirportId = home.Id, HomeAirport = home,
            RegistrationNo = reg, Model = model, Category = category, SeatCapacity = seats, CruiseSpeedKts = kts, RangeNm = rangeNm,
            HourlyRate = rate, YearBuilt = year, InsurancePolicy = policy, Description = description, Status = status,
            CreatedAt = owner.CreatedAt.AddDays(3), UpdatedAt = owner.CreatedAt.AddDays(3),
        };

        var f = new Fleet
        {
            G650 = A(p.Santos, ap["MNL"], "RP-C6501", "Gulfstream G650ER", AircraftCategory.Jet, 16, 488, 7500, 650_000m, 2021,
                "MAPFRE-AV-2026-11873", "Ultra-long-range flagship with a full galley, forward crew rest and a private stateroom. Flies Manila to Singapore or Tokyo non-stop."),
            Challenger = A(p.Santos, ap["MNL"], "RP-C3502", "Bombardier Challenger 350", AircraftCategory.Jet, 10, 459, 3200, 380_000m, 2020,
                "MAPFRE-AV-2026-11874", "Super-midsize jet with a flat-floor cabin, Wi-Fi and lie-flat seats, built for flights to Asian capitals."),
            Phenom = A(p.Santos, ap["MNL"], "RP-C3003", "Embraer Phenom 300E", AircraftCategory.Jet, 8, 453, 2010, 220_000m, 2022,
                "MAPFRE-AV-2026-11875", "The best-selling light jet: quick island hops to Boracay, Coron or Siargao with room for golf bags."),
            HondaJet = A(p.Santos, ap["CRK"], "RP-C4207", "HondaJet Elite II", AircraftCategory.Jet, 6, 422, 1547, 160_000m, 2023,
                "MAPFRE-AV-2026-11876", "Quiet, efficient very-light jet based at Clark, suited to North Luzon business trips."),
            Cj4 = A(p.Lim, ap["CRK"], "RP-C5240", "Cessna Citation CJ4", AircraftCategory.Jet, 8, 451, 2165, 200_000m, 2019,
                "PRUDENTIAL-GUARANTEE-AV-55120", "Light jet awaiting operator verification."),
            H125 = A(p.Villanueva, ap["MKTH"], "RP-C1251", "Airbus H125", AircraftCategory.Helicopter, 5, 133, 340, 95_000m, 2018,
                "STRONGHOLD-HELI-2026-0402", "Single-engine workhorse for city-to-resort hops: Makati to Tagaytay in 20 minutes."),
            Bell505 = A(p.Villanueva, ap["BGCH"], "RP-C5051", "Bell 505 Jet Ranger X", AircraftCategory.Helicopter, 4, 125, 360, 75_000m, 2021,
                "STRONGHOLD-HELI-2026-0403", "Glass-cockpit light helicopter with panoramic windows for hops over Metro Manila traffic."),
            R66 = A(p.Villanueva, ap["MKTH"], "RP-C6601", "Robinson R66 Turbine", AircraftCategory.Helicopter, 4, 110, 350, 55_000m, 2020,
                "STRONGHOLD-HELI-2026-0404", "Economical turbine helicopter for short scenic and point-to-point flights."),
            Aw139 = A(p.Villanueva, ap["MNL"], "RP-C1392", "Leonardo AW139 VIP", AircraftCategory.Helicopter, 12, 165, 573, 280_000m, 2019,
                "STRONGHOLD-HELI-2026-0405", "Twin-engine VIP helicopter with a 12-seat club cabin for group transfers and inter-island flights."),
            S76 = A(p.Villanueva, ap["CEB"], "RP-C7604", "Sikorsky S-76D", AircraftCategory.Helicopter, 8, 155, 450, 240_000m, 2017,
                "STRONGHOLD-HELI-2026-0406", "Executive twin helicopter based in Cebu. Currently in scheduled maintenance.", AircraftStatus.Maintenance),
            Pc12 = A(p.Mendoza, ap["CEB"], "RP-C1208", "Pilatus PC-12 NGX", AircraftCategory.Turboprop, 8, 290, 1800, 120_000m, 2022,
                "CHARTIS-VSC-2026-3301", "Executive turboprop that lands on short island runways: Cebu to Bohol, Siargao or Boracay."),
            KingAir = A(p.Mendoza, ap["CEB"], "RP-C3514", "Beechcraft King Air 350i", AircraftCategory.Turboprop, 9, 312, 1800, 140_000m, 2018,
                "CHARTIS-VSC-2026-3302", "Twin-engine reliability with a quiet cabin, private lavatory and generous baggage space."),
            Caravan = A(p.Mendoza, ap["PPS"], "RP-C2088", "Cessna Grand Caravan EX", AircraftCategory.Turboprop, 10, 185, 900, 70_000m, 2020,
                "CHARTIS-VSC-2026-3303", "Rugged utility turboprop based in Palawan for El Nido, Coron and Puerto Princesa runs."),
        };
        db.Aircraft.AddRange(f.All);
        return f;
    }

    private void SeedCrew(Fleet f)
    {
        var today = Clock.TodayPh;
        void C(Aircraft a, string name, CrewRole role, string? licence, int? expiryDays, string phone)
        {
            db.CrewMembers.Add(new CrewMember
            {
                Id = Guid.NewGuid(), AircraftId = a.Id, Aircraft = a, Name = name, Role = role, LicenseNo = licence,
                LicenseExpiry = expiryDays is null ? null : today.AddDays(expiryDays.Value), PhoneNo = phone, IsActive = true,
                CreatedAt = a.CreatedAt.AddDays(1),
            });
        }

        C(f.G650, "Capt. Rafael Domingo", CrewRole.Pilot, "CAAP-ATPL-0012874", 410, "09175550201");
        C(f.G650, "F/O Bianca Soriano", CrewRole.CoPilot, "CAAP-CPL-0045512", 290, "09175550202");
        C(f.G650, "Kristine Bautista", CrewRole.CabinCrew, null, null, "09175550203");
        C(f.G650, "Joaquin Ramos", CrewRole.CabinCrew, null, null, "09175550204");
        C(f.G650, "Engr. Dennis Flores", CrewRole.Engineer, "CAAP-AMT-0098231", 500, "09175550205");
        C(f.Challenger, "Capt. Victor Aguilar", CrewRole.Pilot, "CAAP-ATPL-0013320", 230, "09175550211");
        C(f.Challenger, "F/O Camille Navarro", CrewRole.CoPilot, "CAAP-CPL-0047730", 350, "09175550212");
        C(f.Challenger, "Patricia Gomez", CrewRole.CabinCrew, null, null, "09175550213");
        C(f.Phenom, "Capt. Leandro Castillo", CrewRole.Pilot, "CAAP-ATPL-0014102", 300, "09175550221");
        C(f.Phenom, "F/O Mark Villanueva", CrewRole.CoPilot, "CAAP-CPL-0048815", 180, "09175550222");
        C(f.HondaJet, "Capt. Teresa Mercado", CrewRole.Pilot, "CAAP-ATPL-0015540", 21, "09175550231"); // renewal due soon
        C(f.HondaJet, "F/O Gabriel Lopez", CrewRole.CoPilot, "CAAP-CPL-0049920", 260, "09175550232");
        C(f.Cj4, "Capt. Ernesto Lim", CrewRole.Pilot, "CAAP-ATPL-0016677", 330, "09205550241");
        C(f.H125, "Capt. Noel Santiago", CrewRole.Pilot, "CAAP-CPL-H-0003321", 270, "09185550301");
        C(f.Bell505, "Capt. Arnel Pascual", CrewRole.Pilot, "CAAP-CPL-H-0003578", 190, "09185550302");
        C(f.R66, "Capt. Jerome Valdez", CrewRole.Pilot, "CAAP-CPL-H-0003899", 240, "09185550303");
        C(f.Aw139, "Capt. Roberto Galang", CrewRole.Pilot, "CAAP-ATPL-H-0001207", 360, "09185550304");
        C(f.Aw139, "F/O Lea Manalo", CrewRole.CoPilot, "CAAP-CPL-H-0004410", 300, "09185550305");
        C(f.S76, "Capt. Dominic Uy", CrewRole.Pilot, "CAAP-ATPL-H-0001388", 150, "09185550306");
        C(f.S76, "F/O Celine Tiu", CrewRole.CoPilot, "CAAP-CPL-H-0004562", 220, "09185550307");
        C(f.Pc12, "Capt. Antonio Rivera", CrewRole.Pilot, "CAAP-ATPL-0017023", 280, "09195550401");
        C(f.KingAir, "Capt. Jose Miguel Abad", CrewRole.Pilot, "CAAP-ATPL-0017345", 200, "09195550402");
        C(f.KingAir, "F/O Hannah Yap", CrewRole.CoPilot, "CAAP-CPL-0050134", 310, "09195550403");
        C(f.Caravan, "Capt. Ramil Ocampo", CrewRole.Pilot, "CAAP-CPL-0050377", 260, "09195550404");
    }

    // ==================================================================================== bookings

    private static readonly string[] PassengerPool =
    [
        "Carlos Mendoza", "Liza Fernandez", "Ramon Bautista", "Grace Villanueva", "Enrique Santos", "Patricia Lim",
        "Jasmine Cruz", "Andres Navarro", "Mikaela Reyes", "Paulo Garcia", "Teodoro Ramos", "Clarissa Tan",
        "Vincent Ong", "Monica Dizon", "Rafael Aquino", "Isabella Chua", "Diego Torres", "Bea Salazar",
    ];

    private sealed record WalletEvent(User Customer, DateTime At, decimal Amount, WalletTransactionType Type, string Description,
        Payment? Payment, Reservation? Reservation);

    private readonly List<WalletEvent> _walletEvents = [];

    private enum Outcome { Completed, Confirmed, CancelledFull, CancelledHalf, CancelledByOperator, HoldExpired, Pending }

    private void SeedBookings(People p, Fleet f, Dictionary<string, Airport> ap, Dictionary<string, SubscriptionTier> tiers, RewardRule rule)
    {
        var tierOf = new Dictionary<Guid, SubscriptionTier>
        {
            [p.Juan.Id] = tiers["Gold"], [p.Miguel.Id] = tiers["Platinum"], [p.Sofia.Id] = tiers["Silver"],
            [p.Ana.Id] = tiers["Basic"], [p.Paolo.Id] = tiers["Basic"],
        };

        // Welcome bonus for everyone; Paolo's is old enough to have expired.
        foreach (var c in p.Customers)
        {
            db.Rewards.Add(new Reward
            {
                Id = Guid.NewGuid(), UserId = c.Id, Points = 500, Type = RewardType.Bonus, Description = "Welcome to FLYNX bonus",
                CreatedAt = c.CreatedAt, ExpiresAt = c.CreatedAt.AddMonths(rule.ExpiryMonths),
            });
        }
        db.Rewards.Add(new Reward
        {
            Id = Guid.NewGuid(), UserId = p.Paolo.Id, Points = -500, Type = RewardType.Expired,
            Description = "Points reached their expiry date", CreatedAt = p.Paolo.CreatedAt.AddMonths(rule.ExpiryMonths).AddMinutes(5),
        });

        // Membership fees
        void Subscription(User u, SubscriptionTier tier, int daysAgo, PaymentMethod method, string detail)
        {
            var at = _now.AddDays(-daysAgo);
            var payment = NewPayment(u, PaymentPurpose.Subscription, method, detail, tier.MonthlyFee, $"{tier.Name} membership, 1 month", at);
            if (method == PaymentMethod.Wallet)
                _walletEvents.Add(new(u, at, -tier.MonthlyFee, WalletTransactionType.Subscription, $"{tier.Name} membership fee", payment, null));
        }
        Subscription(p.Juan, tiers["Gold"], 70, PaymentMethod.Card, "VISA •••• 4242");
        Subscription(p.Juan, tiers["Gold"], 40, PaymentMethod.Card, "VISA •••• 4242");
        Subscription(p.Juan, tiers["Gold"], 10, PaymentMethod.Wallet, "FLYNX Wallet");
        Subscription(p.Miguel, tiers["Platinum"], 48, PaymentMethod.BankTransfer, "BDO •••• 7710");
        Subscription(p.Miguel, tiers["Platinum"], 18, PaymentMethod.BankTransfer, "BDO •••• 7710");
        Subscription(p.Sofia, tiers["Silver"], 25, PaymentMethod.Ewallet, "QR Ph •••• 4567");

        Reservation Book(User customer, Aircraft aircraft, string from, string to, DateTime departUtc, int pax, Outcome outcome,
            PaymentMethod method, string methodDetail, DateTime? returnUtc = null, bool insured = false, int points = 0,
            int bookedDaysBefore = 7, string? requests = null, string? reason = null)
        {
            var tier = tierOf[customer.Id];
            var origin = ap[from];
            var dest = ap[to];
            var trip = returnUtc is null ? TripType.OneWay : TripType.RoundTrip;
            var route = pricing.EstimateRoute(origin, dest, aircraft);
            var q = pricing.Quote(aircraft, origin, dest, trip, pax, insured, tier, points, 1_000_000, rule);
            var block = pricing.BlockWindow(departUtc, returnUtc, route.FlightMinutes);
            var created = Min(departUtc.AddDays(-bookedDaysBefore), _now.AddMinutes(-5));

            var r = new Reservation
            {
                Id = Guid.NewGuid(), BookingRef = UniqueRef(), UserId = customer.Id, User = customer,
                AircraftId = aircraft.Id, Aircraft = aircraft, OriginAirportId = origin.Id, OriginAirport = origin,
                DestAirportId = dest.Id, DestAirport = dest, TripType = trip, DepartAt = departUtc, ReturnAt = returnUtc,
                EstFlightMinutes = route.FlightMinutes, DistanceKm = (decimal)route.DistanceKm,
                BlockStartAt = block.Start, BlockEndAt = block.End, PaxCount = pax, Insured = insured,
                BaseFare = q.BaseFare, InsuranceFee = q.InsuranceFee, DiscountPercent = q.DiscountPercent,
                DiscountAmount = q.DiscountAmount, PointsRedeemed = q.PointsRedeemed, PointsDiscount = q.PointsDiscount,
                TotalAmount = q.Total, Currency = "PHP", SpecialRequests = requests,
                CreatedAt = created, UpdatedAt = created, Status = ReservationStatus.Pending,
            };
            AddPassengers(r, customer);
            db.Reservations.Add(r);

            if (r.PointsRedeemed > 0)
            {
                db.Rewards.Add(new Reward
                {
                    Id = Guid.NewGuid(), UserId = customer.Id, ReservationId = r.Id, Points = -r.PointsRedeemed,
                    Type = RewardType.Redeemed, Description = $"Redeemed on booking {r.BookingRef} (−₱{r.PointsDiscount:N2})",
                    CreatedAt = created,
                });
            }

            var paidAt = created.AddMinutes(8);
            Payment? payment = null;
            if (outcome is not (Outcome.Pending or Outcome.HoldExpired))
            {
                payment = NewPayment(customer, PaymentPurpose.Reservation, method, methodDetail, r.TotalAmount,
                    $"Charter {r.BookingRef}: {origin.Code} → {dest.Code}", paidAt, r);
                if (method == PaymentMethod.Wallet)
                    _walletEvents.Add(new(customer, paidAt, -r.TotalAmount, WalletTransactionType.Payment,
                        $"Payment for booking {r.BookingRef}", payment, r));
                r.Status = ReservationStatus.Confirmed;
                r.ConfirmedAt = paidAt;
            }

            switch (outcome)
            {
                case Outcome.Completed:
                {
                    r.Status = ReservationStatus.Completed;
                    r.CompletedAt = r.BlockEndAt.AddHours(2);
                    r.UpdatedAt = r.CompletedAt.Value;
                    var earned = (int)Math.Floor(r.TotalAmount / 100m * rule.PointsPer100Php * tier.PointsMultiplier);
                    db.Rewards.Add(new Reward
                    {
                        Id = Guid.NewGuid(), UserId = customer.Id, ReservationId = r.Id, Points = earned, Type = RewardType.Earned,
                        Description = $"Completed flight {r.BookingRef} ({tier.PointsMultiplier:0.#}× {tier.Name})",
                        CreatedAt = r.CompletedAt.Value, ExpiresAt = r.CompletedAt.Value.AddMonths(rule.ExpiryMonths),
                    });
                    var final = trip == TripType.RoundTrip ? origin : dest;
                    db.LiveFlightData.Add(new LiveFlightData
                    {
                        Id = Guid.NewGuid(), AircraftId = aircraft.Id, ReservationId = r.Id, Source = "SIMULATOR",
                        Latitude = final.Latitude, Longitude = final.Longitude, AltitudeFt = 0, GroundSpeedKts = 0,
                        FlightStatus = FlightStatus.Landed, UpdatedAt = (returnUtc ?? departUtc).AddMinutes(route.FlightMinutes),
                    });
                    break;
                }
                case Outcome.CancelledFull or Outcome.CancelledHalf or Outcome.CancelledByOperator:
                {
                    var percent = outcome == Outcome.CancelledHalf ? 50 : 100;
                    var cancelledAt = outcome switch
                    {
                        Outcome.CancelledHalf => departUtc.AddHours(-30),
                        Outcome.CancelledByOperator => departUtc.AddHours(-20),
                        _ => departUtc.AddDays(-10),
                    };
                    var refund = Math.Round(r.TotalAmount * percent / 100m, 2);
                    payment!.Status = PaymentStatus.Refunded;
                    payment.RefundAmount = refund;
                    payment.RefundedAt = cancelledAt;
                    if (method == PaymentMethod.Wallet)
                        _walletEvents.Add(new(customer, cancelledAt, refund, WalletTransactionType.Refund,
                            $"Refund for cancelled booking {r.BookingRef}", payment, r));
                    var restored = (int)Math.Floor(r.PointsRedeemed * percent / 100m);
                    if (restored > 0)
                        db.Rewards.Add(new Reward
                        {
                            Id = Guid.NewGuid(), UserId = customer.Id, ReservationId = r.Id, Points = restored,
                            Type = RewardType.Adjustment, Description = $"Points returned after booking {r.BookingRef} was cancelled",
                            CreatedAt = cancelledAt,
                        });
                    r.Status = ReservationStatus.Cancelled;
                    r.CancelledAt = cancelledAt;
                    r.UpdatedAt = cancelledAt;
                    r.CancellationReason = reason;
                    break;
                }
                case Outcome.HoldExpired:
                {
                    var failed = NewPayment(customer, PaymentPurpose.Reservation, PaymentMethod.Card, "VISA •••• 0002", r.TotalAmount,
                        $"Charter {r.BookingRef}: {origin.Code} → {dest.Code}", created.AddMinutes(4), r);
                    failed.Status = PaymentStatus.Failed;
                    failed.PaidAt = null;
                    failed.FailureReason = "Your card was declined by the issuing bank.";
                    r.Status = ReservationStatus.Cancelled;
                    r.CancelledAt = created.AddMinutes(30);
                    r.UpdatedAt = r.CancelledAt.Value;
                    r.CancellationReason = "Payment was not completed within the hold period.";
                    break;
                }
                case Outcome.Pending:
                    r.HoldExpiresAt = _now.AddMinutes(25);
                    break;
            }
            return r;
        }

        DateTime Ph(int dayOffset, int hour, int minute = 0) =>
            Clock.TodayPh.AddDays(dayOffset).ToDateTime(new TimeOnly(hour, minute), DateTimeKind.Utc) - Clock.PhOffset;

        // Six months of history (completed flights feed the revenue charts and reward points)
        Book(p.Juan, f.G650, "MNL", "HKG", Ph(-170, 9), 6, Outcome.Completed, PaymentMethod.Card, "VISA •••• 4242", insured: true,
            requests: "Halal meals for two passengers.");
        Book(p.Miguel, f.Challenger, "MNL", "SIN", Ph(-150, 8), 4, Outcome.Completed, PaymentMethod.BankTransfer, "BDO •••• 7710",
            returnUtc: Ph(-146, 14), insured: true);
        Book(p.Ana, f.H125, "MKTH", "TGYH", Ph(-140, 10), 3, Outcome.Completed, PaymentMethod.Ewallet, "QR Ph •••• 3321");
        Book(p.Sofia, f.Pc12, "CEB", "TAG", Ph(-120, 11), 5, Outcome.Completed, PaymentMethod.Card, "MASTERCARD •••• 4444");
        Book(p.Juan, f.Phenom, "MNL", "MPH", Ph(-100, 7, 30), 5, Outcome.Completed, PaymentMethod.Wallet, "FLYNX Wallet",
            returnUtc: Ph(-97, 16), insured: true, requests: "Two sets of golf clubs.");
        Book(p.Miguel, f.Aw139, "MNL", "BAG", Ph(-90, 8), 8, Outcome.Completed, PaymentMethod.Card, "VISA •••• 1881");
        Book(p.Ana, f.Caravan, "PPS", "ENI", Ph(-75, 9), 6, Outcome.Completed, PaymentMethod.Ewallet, "QR Ph •••• 8890");
        Book(p.Juan, f.Bell505, "BGCH", "SFS", Ph(-60, 15), 2, Outcome.Completed, PaymentMethod.Card, "VISA •••• 4242");
        Book(p.Miguel, f.G650, "MNL", "SIN", Ph(-45, 10), 10, Outcome.Completed, PaymentMethod.Crypto, "USDT_TRC20 TQx3Lm…9fKa",
            insured: true);
        Book(p.Sofia, f.KingAir, "CEB", "IAO", Ph(-30, 8), 6, Outcome.Completed, PaymentMethod.Card, "MASTERCARD •••• 4444",
            requests: "Surfboards (3) in the baggage hold.");
        Book(p.Juan, f.HondaJet, "CRK", "LAO", Ph(-20, 9), 4, Outcome.Completed, PaymentMethod.Wallet, "FLYNX Wallet");
        Book(p.Miguel, f.Challenger, "MNL", "CEB", Ph(-10, 18), 6, Outcome.Completed, PaymentMethod.BankTransfer, "BDO •••• 7710");
        Book(p.Ana, f.R66, "MKTH", "TGYH", Ph(-5, 7), 2, Outcome.Completed, PaymentMethod.Card, "VISA •••• 5100");

        // Cancellations: >48 h (full refund), 24–48 h (50%), unpaid hold, operator cancellation
        Book(p.Juan, f.Phenom, "MNL", "USU", Ph(-25, 8), 4, Outcome.CancelledFull, PaymentMethod.Card, "VISA •••• 4242",
            bookedDaysBefore: 15, reason: "Business meeting moved to next month.");
        Book(p.Sofia, f.Caravan, "PPS", "USU", Ph(-12, 10), 5, Outcome.CancelledHalf, PaymentMethod.Ewallet, "QR Ph •••• 4567",
            reason: "Family emergency.");
        Book(p.Ana, f.Aw139, "MNL", "MPH", Ph(-8, 9), 6, Outcome.HoldExpired, PaymentMethod.Card, "VISA •••• 0002", bookedDaysBefore: 4);
        Book(p.Miguel, f.S76, "CEB", "TAG", Ph(-3, 13), 4, Outcome.CancelledByOperator, PaymentMethod.Wallet, "FLYNX Wallet",
            reason: "Cancelled by Island Rotors: aircraft entered unscheduled maintenance.");

        // Upcoming confirmed trips
        Book(p.Juan, f.Bell505, "BGCH", "TGYH", Ph(1, 16), 3, Outcome.Confirmed, PaymentMethod.Card, "VISA •••• 4242", points: 1000,
            bookedDaysBefore: 3, requests: "Please have a car waiting at Tagaytay Highlands.");
        Book(p.Ana, f.H125, "MKTH", "MPH", Ph(2, 6, 30), 4, Outcome.Confirmed, PaymentMethod.Ewallet, "QR Ph •••• 3321", insured: true);
        Book(p.Juan, f.Challenger, "MNL", "DVO", Ph(3, 8), 6, Outcome.Confirmed, PaymentMethod.Card, "VISA •••• 4242", insured: true,
            bookedDaysBefore: 6);
        Book(p.Sofia, f.Pc12, "CEB", "ILO", Ph(5, 13), 4, Outcome.Confirmed, PaymentMethod.Wallet, "FLYNX Wallet", bookedDaysBefore: 2);
        Book(p.Miguel, f.G650, "MNL", "HKG", Ph(9, 10), 12, Outcome.Confirmed, PaymentMethod.BankTransfer, "BDO •••• 7710",
            returnUtc: Ph(13, 17), insured: true, bookedDaysBefore: 5, requests: "Board meeting setup in the forward cabin.");
        Book(p.Paolo, f.Phenom, "CRK", "BAG", Ph(16, 9), 3, Outcome.Confirmed, PaymentMethod.Card, "VISA •••• 7788", bookedDaysBefore: 1);

        // Waiting for payment right now
        Book(p.Sofia, f.HondaJet, "MNL", "MPH", Ph(7, 10), 2, Outcome.Pending, PaymentMethod.Card, "", bookedDaysBefore: 0);

        // Juan converted some points into wallet credit
        db.Rewards.Add(new Reward
        {
            Id = Guid.NewGuid(), UserId = p.Juan.Id, Points = -2000, Type = RewardType.Redeemed,
            Description = "Converted to ₱2,000.00 wallet credit", CreatedAt = _now.AddDays(-15),
        });
        _walletEvents.Add(new(p.Juan, _now.AddDays(-15), 2000m, WalletTransactionType.Reward,
            "2,000 reward points converted to wallet credit", null, null));

        BuildWalletLedgers(p);
    }

    /// <summary>Replays wallet events in time order, adding card top-ups whenever a payment needs more balance.</summary>
    private void BuildWalletLedgers(People p)
    {
        var wallets = db.TopupWallets.Local.ToDictionary(w => w.UserId);
        var initialTopups = new Dictionary<Guid, decimal> { [p.Ana.Id] = 15_000m, [p.Paolo.Id] = 2_500m };
        foreach (var (userId, amount) in initialTopups)
        {
            var user = p.Customers.First(c => c.Id == userId);
            AddTopup(user, user.CreatedAt.AddDays(3), amount, "VISA •••• 5100");
        }

        foreach (var customer in p.Customers)
        {
            var wallet = wallets[customer.Id];
            decimal balance = 0;
            var events = _walletEvents.Where(e => e.Customer.Id == customer.Id).OrderBy(e => e.At).ToList();
            foreach (var e in events)
            {
                if (balance + e.Amount < 0)
                {
                    // Top up the day before with a round amount that leaves a sensible balance afterwards.
                    var needed = -(balance + e.Amount);
                    var topup = Math.Ceiling((needed + 50_000m) / 50_000m) * 50_000m;
                    var at = e.At.AddDays(-1);
                    var topupPayment = NewPayment(customer, PaymentPurpose.WalletTopup, PaymentMethod.Card, "VISA •••• 4242",
                        topup, "FLYNX wallet top-up", at);
                    balance += topup;
                    AddTransaction(wallet, at, topup, WalletTransactionType.Topup, "Top-up via VISA •••• 4242", topupPayment, null, balance);
                }
                balance += e.Amount;
                AddTransaction(wallet, e.At, e.Amount, e.Type, e.Description, e.Payment, e.Reservation, balance);
            }
            wallet.Balance = balance;
            wallet.UpdatedAt = events.Count > 0 ? events[^1].At : wallet.UpdatedAt;
        }

        void AddTopup(User user, DateTime at, decimal amount, string detail)
        {
            var payment = NewPayment(user, PaymentPurpose.WalletTopup, PaymentMethod.Card, detail, amount, "FLYNX wallet top-up", at);
            _walletEvents.Add(new(user, at, amount, WalletTransactionType.Topup, $"Top-up via {detail}", payment, null));
        }
    }

    private void AddTransaction(TopupWallet wallet, DateTime at, decimal amount, WalletTransactionType type, string description,
        Payment? payment, Reservation? reservation, decimal balanceAfter)
    {
        db.WalletTransactions.Add(new WalletTransaction
        {
            Id = Guid.NewGuid(), WalletId = wallet.Id, Wallet = wallet, Type = type, Amount = amount, BalanceAfter = balanceAfter,
            PaymentId = payment?.Id, Payment = payment, ReservationId = reservation?.Id, Reservation = reservation,
            Description = description, CreatedAt = at,
        });
    }

    private Payment NewPayment(User user, PaymentPurpose purpose, PaymentMethod method, string detail, decimal amount,
        string description, DateTime at, Reservation? reservation = null)
    {
        var payment = new Payment
        {
            Id = Guid.NewGuid(), UserId = user.Id, User = user, ReservationId = reservation?.Id, Reservation = reservation,
            Purpose = purpose, Method = method, MethodDetail = detail, Amount = amount, Currency = "PHP",
            Status = PaymentStatus.Paid, GatewayRef = $"FXP-{at:yyMMdd}-{BookingRef.New(8)}", Description = description,
            CreatedAt = at, PaidAt = at,
        };
        db.Payments.Add(payment);
        return payment;
    }

    private void AddPassengers(Reservation r, User customer)
    {
        r.Passengers.Add(new ReservationPassenger
        {
            Id = Guid.NewGuid(), FullName = customer.FullName, BirthDate = customer.Birthday, Nationality = "Filipino",
            IdDocumentNo = $"P{_random.Next(1000000, 9999999)}A", IsLead = true,
        });
        foreach (var name in PassengerPool.OrderBy(_ => _random.Next()).Take(r.PaxCount - 1))
        {
            r.Passengers.Add(new ReservationPassenger
            {
                Id = Guid.NewGuid(), FullName = name, Nationality = "Filipino",
                BirthDate = new DateOnly(_random.Next(1960, 2012), _random.Next(1, 13), _random.Next(1, 28)),
            });
        }
    }

    private readonly HashSet<string> _refs = [];

    private string UniqueRef()
    {
        string candidate;
        do candidate = BookingRef.New(); while (!_refs.Add(candidate));
        return candidate;
    }

    private void SeedAudit(People p)
    {
        void Log(User? user, string action, string entity, Guid id, string details, DateTime at) => db.AuditLogs.Add(new AuditLog
        {
            Id = Guid.NewGuid(), UserId = user?.Id, User = user, Action = action, EntityType = entity, EntityId = id.ToString(),
            Details = details, IpAddress = "127.0.0.1", CreatedAt = at,
        });
        Log(null, "SEED_DATA_LOADED", "System", Guid.Empty, "{\"source\":\"DbSeeder\"}", _now);
        foreach (var owner in new[] { p.Santos, p.Villanueva, p.Mendoza })
            Log(p.Admin, "OWNER_VERIFICATION", nameof(Owner), owner.Id, "{\"Status\":\"VERIFIED\"}", owner.VerifiedAt ?? _now);
        Log(p.Lim.User, "OWNER_REGISTERED", nameof(Owner), p.Lim.Id, "{\"CompanyName\":\"Lim Air Services\"}", p.Lim.CreatedAt);
    }

    // ==================================================================================== live demo flight

    /// <summary>
    /// Makes sure a confirmed demo flight is in the air so live tracking can be shown at any time.
    /// Returns the reservation id, or null when one is already flying (and force is false).
    /// </summary>
    public async Task<Guid?> EnsureLiveDemoFlightAsync(bool force, CancellationToken ct = default)
    {
        var now = Truncate(DateTime.UtcNow);
        if (!force && await db.Reservations.AnyAsync(r => r.Status == ReservationStatus.Confirmed &&
                                                          r.DepartAt <= now && r.BlockEndAt > now.AddMinutes(45), ct))
            return null;

        var customer = await db.Users.Include(u => u.SubscriptionTier)
                           .FirstOrDefaultAsync(u => u.Email == DemoCustomerEmail && u.IsActive, ct)
                       ?? await db.Users.Include(u => u.SubscriptionTier)
                           .FirstOrDefaultAsync(u => u.Role == UserRole.Customer && u.IsActive, ct);
        if (customer is null) return null;

        var airports = await db.Airports.Where(a => a.IsActive).ToDictionaryAsync(a => a.Code, ct);
        var routes = new[] { ("MNL", "SIN"), ("MNL", "HKG"), ("CEB", "DVO"), ("MNL", "DVO"), ("MNL", "CEB"), ("CEB", "IAO") };
        var aircraft = await db.Aircraft.WithDetails().Bookable(Clock.TodayPh)
            .Where(a => a.Category == AircraftCategory.Jet || a.Category == AircraftCategory.Turboprop)
            .OrderByDescending(a => a.RangeNm).AsSplitQuery().ToListAsync(ct);
        var rule = await db.RewardRules.AsNoTracking().FirstOrDefaultAsync(r => r.IsActive, ct);

        foreach (var plane in aircraft)
        {
            foreach (var (from, to) in routes)
            {
                if (!airports.TryGetValue(from, out var origin) || !airports.TryGetValue(to, out var dest)) continue;
                var route = pricing.EstimateRoute(origin, dest, plane);
                if (!route.WithinRange || route.FlightMinutes < 60) continue;
                var depart = now.AddMinutes(-Math.Min(30, route.FlightMinutes / 4));
                var block = pricing.BlockWindow(depart, null, route.FlightMinutes);
                var busy = await db.Reservations.AnyAsync(r => r.AircraftId == plane.Id &&
                    (r.Status == ReservationStatus.Confirmed || r.Status == ReservationStatus.Pending) &&
                    r.BlockStartAt < block.End && r.BlockEndAt > block.Start, ct);
                if (busy) continue;

                var pax = Math.Min(4, plane.SeatCapacity);
                var q = pricing.Quote(plane, origin, dest, TripType.OneWay, pax, true, customer.SubscriptionTier, 0, 0, rule);
                var created = depart.AddDays(-2);
                var r = new Reservation
                {
                    Id = Guid.NewGuid(), BookingRef = await NewRefAsync(ct), UserId = customer.Id, AircraftId = plane.Id,
                    OriginAirportId = origin.Id, DestAirportId = dest.Id, TripType = TripType.OneWay, DepartAt = depart,
                    EstFlightMinutes = route.FlightMinutes, DistanceKm = (decimal)route.DistanceKm,
                    BlockStartAt = block.Start, BlockEndAt = block.End, PaxCount = pax, Insured = true,
                    Status = ReservationStatus.Confirmed, BaseFare = q.BaseFare, InsuranceFee = q.InsuranceFee,
                    DiscountPercent = q.DiscountPercent, DiscountAmount = q.DiscountAmount, TotalAmount = q.Total,
                    Currency = "PHP", SpecialRequests = "Live tracking demo flight.", ConfirmedAt = created.AddMinutes(6),
                    CreatedAt = created, UpdatedAt = created.AddMinutes(6),
                };
                AddPassengers(r, customer);
                db.Reservations.Add(r);
                db.Payments.Add(new Payment
                {
                    Id = Guid.NewGuid(), UserId = customer.Id, ReservationId = r.Id, Purpose = PaymentPurpose.Reservation,
                    Method = PaymentMethod.Card, MethodDetail = "VISA •••• 4242", Amount = r.TotalAmount, Currency = "PHP",
                    Status = PaymentStatus.Paid, GatewayRef = BookingRef.NewGatewayRef(), Description = $"Charter {r.BookingRef}: {from} → {to}",
                    CreatedAt = created.AddMinutes(6), PaidAt = created.AddMinutes(6),
                });
                db.AuditLogs.Add(new AuditLog
                {
                    Id = Guid.NewGuid(), Action = "DEMO_FLIGHT_CREATED", EntityType = nameof(Reservation), EntityId = r.Id.ToString(),
                    Details = $"{{\"BookingRef\":\"{r.BookingRef}\",\"Route\":\"{from}-{to}\"}}", CreatedAt = now,
                });
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Live demo flight {Ref} {From}→{To} on {Aircraft} is airborne", r.BookingRef, from, to, plane.RegistrationNo);
                return r.Id;
            }
        }
        logger.LogInformation("No aircraft is free for a live demo flight right now");
        return null;
    }

    private async Task<string> NewRefAsync(CancellationToken ct)
    {
        string candidate;
        do candidate = BookingRef.New(); while (await db.Reservations.AnyAsync(r => r.BookingRef == candidate, ct));
        return candidate;
    }

    // ==================================================================================== Supabase logins

    /// <summary>
    /// Creates (or finds) a Supabase Auth login for every demo account that is not linked yet.
    /// Needs Supabase:SecretKey. Without it, demo profiles are linked on first sign-in instead
    /// (sign up in the app with the same email address).
    /// </summary>
    private async Task LinkDemoLoginsAsync(CancellationToken ct)
    {
        if (!_opt.CreateAuthUsers || !supabase.CanUseAdminApi) return;
        var unlinked = await db.Users.Where(u => u.AuthUserId == null && u.Email.EndsWith("@flynx.test")).ToListAsync(ct);
        if (unlinked.Count == 0) return;
        if (string.IsNullOrWhiteSpace(_opt.DemoPassword) || _opt.DemoPassword.Length < 8)
        {
            logger.LogWarning("Seed:DemoPassword is empty or shorter than 8 characters, so the {Count} demo logins were not created. " +
                              "Set it in appsettings.Local.json (or Seed__DemoPassword on the server) and restart the API.", unlinked.Count);
            return;
        }
        foreach (var user in unlinked)
        {
            try
            {
                var authId = await supabase.EnsureUserAsync(user.Email, _opt.DemoPassword, ct);
                if (authId is not null && !await db.Users.AnyAsync(u => u.AuthUserId == authId, ct))
                    user.AuthUserId = authId;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Could not create the Supabase login for {Email}", user.Email);
            }
        }
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Demo logins ready ({Count}); password: see Seed:DemoPassword", unlinked.Count(u => u.AuthUserId != null));
    }

    // ==================================================================================== helpers

    private static DateTime Truncate(DateTime utc) =>
        new(utc.Year, utc.Month, utc.Day, utc.Hour, utc.Minute, 0, DateTimeKind.Utc);

    private static DateTime Min(DateTime a, DateTime b) => a < b ? a : b;
}
