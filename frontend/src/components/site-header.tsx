"use client";

import { LogOut, Menu, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { portalHome, useAuth } from "@/lib/auth";
import { initials } from "@/lib/format";
import { Wordmark } from "./brand";
import { buttonClass, cx } from "./ui";

const publicLinks = [
  { href: "/search", label: "Book a flight" },
  { href: "/fleet", label: "Fleet" },
  { href: "/verify", label: "Check a booking" },
];

const customerLinks = [
  { href: "/search", label: "Book" },
  { href: "/trips", label: "My trips" },
  { href: "/wallet", label: "Wallet" },
  { href: "/rewards", label: "Points" },
  { href: "/membership", label: "Membership" },
];

export function SiteHeader() {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const profile = auth.profile;
  const isCustomer = profile?.role === "CUSTOMER";
  const links = isCustomer ? customerLinks : publicLinks;

  useEffect(() => {
    if (!accountOpen) return;
    const close = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccountOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAccountOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [accountOpen]);

  const signOut = async () => {
    setAccountOpen(false);
    setMenuOpen(false);
    await auth.signOut();
    router.push("/");
  };

  const active = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

  return (
    <header className="no-print sticky top-0 z-40 border-b border-rule bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/80">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-6 px-5 sm:px-8">
        <Wordmark href={isCustomer ? "/account" : "/"} />
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={cx(
                "rounded-[var(--radius-control)] px-3 py-2 text-sm font-bold transition-colors",
                active(l.href) ? "text-magenta" : "text-ink-2 hover:text-ink",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          {auth.status === "loading" ? (
            <span className="h-9 w-24 animate-pulse rounded-[var(--radius-control)] bg-ink/[0.06]" />
          ) : profile && !isCustomer ? (
            <>
              <Link href={portalHome[profile.role]} className={buttonClass("secondary", "sm")}>
                {profile.role === "OWNER" ? "Operator portal" : "Admin portal"}
              </Link>
              <button type="button" onClick={signOut} className={buttonClass("ghost", "sm")}>
                Sign out
              </button>
            </>
          ) : profile ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((o) => !o)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-rule-strong bg-surface py-1 pl-1 pr-3 text-sm font-bold hover:border-ink-3"
              >
                <span className="grid size-7 place-items-center rounded-full bg-ink text-[0.75rem] text-white">{initials(profile.fullName)}</span>
                {profile.firstName}
              </button>
              {accountOpen && (
                <div role="menu" className="absolute right-0 top-11 w-60 overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-surface py-1 text-sm shadow-[0_12px_32px_rgb(19_40_75/0.16)]">
                  <div className="border-b border-rule px-4 py-3">
                    <p className="font-bold">{profile.fullName}</p>
                    <p className="truncate text-[0.8125rem] text-ink-3">{profile.email}</p>
                  </div>
                  <Link role="menuitem" href="/account" onClick={() => setAccountOpen(false)} className="block px-4 py-2 hover:bg-paper">
                    Overview
                  </Link>
                  <Link role="menuitem" href="/profile" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-paper">
                    <UserRound className="size-4 text-ink-3" aria-hidden /> Profile
                  </Link>
                  <button role="menuitem" type="button" onClick={signOut} className="flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-paper">
                    <LogOut className="size-4 text-ink-3" aria-hidden /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/owner/login" className="px-3 py-2 text-sm font-bold text-ink-2 hover:text-ink">
                For operators
              </Link>
              <Link href={`/login${pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : ""}`} className={buttonClass("secondary", "sm")}>
                Sign in
              </Link>
              <Link href="/register" className={buttonClass("dark", "sm")}>
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="ml-auto rounded p-2 text-ink md:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
        </button>
      </div>

      {menuOpen && (
        <nav aria-label="Mobile" className="border-t border-rule bg-surface px-5 py-3 md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="block py-2.5 font-bold">
              {l.label}
            </Link>
          ))}
          <div className="mt-2 flex flex-wrap gap-2 border-t border-rule pt-3">
            {profile ? (
              <>
                {isCustomer ? (
                  <Link href="/profile" onClick={() => setMenuOpen(false)} className={buttonClass("secondary", "sm")}>
                    Profile
                  </Link>
                ) : (
                  <Link href={portalHome[profile.role]} onClick={() => setMenuOpen(false)} className={buttonClass("secondary", "sm")}>
                    {profile.role === "OWNER" ? "Operator portal" : "Admin portal"}
                  </Link>
                )}
                <button type="button" onClick={signOut} className={buttonClass("ghost", "sm")}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setMenuOpen(false)} className={buttonClass("secondary", "sm")}>
                  Sign in
                </Link>
                <Link href="/register" onClick={() => setMenuOpen(false)} className={buttonClass("dark", "sm")}>
                  Create account
                </Link>
                <Link href="/owner/login" onClick={() => setMenuOpen(false)} className={buttonClass("ghost", "sm")}>
                  For operators
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print mt-24 border-t border-rule">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="max-w-sm">
          <Wordmark />
          <p className="mt-4 text-sm text-ink-2">
            Private jet, turboprop and helicopter charters between Philippine airports and city heliports, flown by verified local operators.
          </p>
        </div>
        <div>
          <h2 className="text-[0.8125rem] font-bold text-ink-3">Travel</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-magenta" href="/search">Book a flight</Link></li>
            <li><Link className="hover:text-magenta" href="/fleet">Browse the fleet</Link></li>
            <li><Link className="hover:text-magenta" href="/verify">Check a booking</Link></li>
            <li><Link className="hover:text-magenta" href="/membership">Membership</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-[0.8125rem] font-bold text-ink-3">Operators and staff</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-magenta" href="/owner/register">List your aircraft</Link></li>
            <li><Link className="hover:text-magenta" href="/owner/login">Operator sign-in</Link></li>
            <li><Link className="hover:text-magenta" href="/admin/login">Staff sign-in</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-rule">
        <p className="mx-auto max-w-[1240px] px-5 py-5 text-[0.8125rem] text-ink-3 sm:px-8">
          A class project by EMEL Co. for ICS2609 (Group 3), University of Santo Tomas. Payments run in a sandbox, so no real money moves.
        </p>
      </div>
    </footer>
  );
}
