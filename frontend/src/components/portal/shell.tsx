"use client";

import { LogOut, Menu, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { portalLogin, useAuth } from "@/lib/auth";
import { initials } from "@/lib/format";
import type { UserRole } from "@/lib/types";
import { Wordmark } from "../brand";
import { cx } from "../ui";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on an exact match (for the portal home). */
  exact?: boolean;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

/**
 * Layout for the operator and admin portals: a sidebar of sections on the left and the work area on the right.
 * On small screens the sidebar becomes a drawer behind a menu button.
 */
export function PortalShell({ role, title, nav, banner, children }: { role: Exclude<UserRole, "CUSTOMER">; title: string; nav: NavGroup[]; banner?: ReactNode; children: ReactNode }) {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const profile = auth.profile;
  const home = nav[0]?.items[0]?.href ?? "/";

  // Close the drawer after navigating.
  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const signOut = async () => {
    await auth.signOut();
    router.replace(portalLogin[role]);
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-rule px-5">
        <Wordmark href={home} suffix={title} />
        <button type="button" className="rounded p-1 text-ink-3 hover:bg-ink/5 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <nav aria-label={`${title} sections`} className="flex-1 overflow-y-auto px-3 py-4">
        {nav.map((group, gi) => (
          <div key={group.label ?? gi} className={cx(gi > 0 && "mt-4")}>
            {group.label && <p className="mb-1 px-3 text-[0.75rem] font-bold text-ink-3">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "relative flex items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-bold transition-colors",
                        active ? "bg-ink/[0.06] text-ink" : "text-ink-2 hover:bg-ink/[0.04] hover:text-ink",
                      )}
                    >
                      {active && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-magenta" aria-hidden />}
                      <Icon className={cx("size-4 shrink-0", active ? "text-magenta" : "text-ink-3")} aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      {profile && (
        <div className="shrink-0 border-t border-rule px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[0.8125rem] font-bold text-white">{initials(profile.owner?.companyName ?? profile.fullName)}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{profile.owner?.companyName ?? profile.fullName}</p>
              <p className="truncate text-[0.75rem] text-ink-3">{profile.email}</p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[0.8125rem]">
            <Link href="/" className="font-bold text-blue hover:underline">
              FLYNX website
            </Link>
            <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-1.5 font-bold text-ink-2 hover:text-ink">
              <LogOut className="size-3.5" aria-hidden /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-rule bg-surface lg:block">{sidebar}</aside>

      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-rule bg-surface/95 px-4 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="rounded p-1.5 text-ink hover:bg-ink/5" aria-label="Open menu" aria-expanded={open}>
            <Menu className="size-5" aria-hidden />
          </button>
          <Wordmark href={home} suffix={title} />
        </header>
        {banner}
        <main id="main" className="mx-auto w-full max-w-[1280px] min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
