"use client";

import { ExternalLink, Globe, LogOut, Menu, MoonStar, Search, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { portalLogin, useAuth } from "@/lib/auth";
import type { UserRole } from "@/lib/types";
import { Wordmark } from "../brand";
import { CommandPalette, useModKey, usePaletteShortcut, type Command } from "../command-palette";
import { ThemeToggle, setTheme, useTheme } from "../theme";
import { Avatar, Kbd, cx } from "../ui";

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
 * Layout for the operator and admin portals: a floating glass sidebar of sections, a slim top bar with
 * the command palette (⌘K) and the theme switch, and the work area. On small screens the sidebar
 * becomes a drawer behind a menu button.
 */
export function PortalShell({ role, title, nav, banner, children }: { role: Exclude<UserRole, "CUSTOMER">; title: string; nav: NavGroup[]; banner?: ReactNode; children: ReactNode }) {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const theme = useTheme();
  const mod = useModKey();
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const profile = auth.profile;
  const home = nav[0]?.items[0]?.href ?? "/";

  // Close the drawer after navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  usePaletteShortcut(useCallback(() => setPalette((p) => !p), []));

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  const signOut = useCallback(async () => {
    await auth.signOut();
    router.replace(portalLogin[role]);
  }, [auth, router, role]);

  const commands = useMemo<Command[]>(
    () => [
      ...nav.flatMap((g) => g.items.map((item) => ({ id: item.href, label: item.label, group: g.label ?? title, icon: item.icon, href: item.href }))),
      { id: "site", label: "Open the FLYNX website", group: "Actions", icon: Globe, href: "/" },
      {
        id: "theme",
        label: theme === "night" ? "Switch to the day theme" : "Switch to the night theme",
        group: "Actions",
        icon: MoonStar,
        keywords: "dark light mode appearance",
        run: () => setTheme(theme === "night" ? "day" : "night"),
      },
      { id: "signout", label: "Sign out", group: "Actions", icon: LogOut, keywords: "log out", run: () => void signOut() },
    ],
    [nav, title, theme, signOut],
  );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <Wordmark href={home} suffix={title} />
        <button type="button" className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/[0.07] lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <nav aria-label={`${title} sections`} className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-1">
        {nav.map((group, gi) => (
          <div key={group.label ?? gi} className={cx(gi > 0 && "mt-5")}>
            {group.label && <p className="mb-1.5 px-3 text-[0.75rem] font-[560] text-ink-3">{group.label}</p>}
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
                        "relative flex items-center gap-3 rounded-[14px] px-3 py-2 text-[0.875rem] font-[540] transition-colors",
                        active
                          ? "bg-surface-solid text-ink shadow-[inset_0_1px_0_var(--glass-edge),0_8px_20px_-12px_rgb(0_0_0/0.45)]"
                          : "text-ink-2 hover:bg-ink/5 hover:text-ink",
                      )}
                    >
                      <Icon className={cx("size-[1.05rem] shrink-0", active ? "text-accent" : "text-ink-3")} aria-hidden />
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
        <div className="m-2 shrink-0 rounded-[18px] bg-ink/4.5 p-3">
          <div className="flex items-center gap-3">
            <Avatar name={profile.owner?.companyName ?? profile.fullName} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{profile.owner?.companyName ?? profile.fullName}</p>
              <p className="truncate text-[0.75rem] text-ink-3">{profile.email}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-[0.8125rem]">
            <Link href="/" className="inline-flex items-center gap-1 font-[560] text-blue hover:underline">
              FLYNX website <ExternalLink className="size-3" aria-hidden />
            </Link>
            <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-1.5 font-[560] text-ink-2 hover:text-ink">
              <LogOut className="size-3.5" aria-hidden /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="relative flex min-h-dvh">
      <div aria-hidden className="sky-backdrop" />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <aside className="no-print sticky top-0 hidden h-dvh w-68 shrink-0 p-3 pr-0 lg:block">
        <div className="glass h-full rounded-[26px]">{sidebar}</div>
      </aside>

      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <button type="button" className="fade-in absolute inset-0 bg-[rgb(4_9_24/0.5)] backdrop-blur-[3px]" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="glass-raised pop-in absolute inset-y-2 left-2 w-72 max-w-[85vw] rounded-3xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 px-3 pt-3 lg:px-6">
          <div className="glass-raised flex h-14 items-center gap-2 rounded-full pl-2 pr-2 lg:pl-4">
            <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full text-ink hover:bg-ink/6 lg:hidden" aria-label="Open menu" aria-expanded={open}>
              <Menu className="size-5" aria-hidden />
            </button>
            <div className="lg:hidden">
              <Wordmark href={home} suffix={title} />
            </div>
            <button
              type="button"
              onClick={() => setPalette(true)}
              className="ml-auto flex h-10 items-center gap-2.5 rounded-full px-3 text-sm text-ink-3 transition-colors hover:bg-ink/5 hover:text-ink-2 sm:min-w-68 sm:border sm:border-rule sm:bg-field lg:ml-0"
              aria-label="Go to a section"
              aria-keyshortcuts="Meta+K Control+K"
            >
              <Search className="size-4 shrink-0" aria-hidden />
              <span className="hidden flex-1 text-left sm:inline">Go to a section</span>
              <Kbd className="hidden sm:inline-flex">{mod} K</Kbd>
            </button>
            <div className="flex items-center gap-1 lg:ml-auto">
              <ThemeToggle />
              {profile && <Avatar name={profile.owner?.companyName ?? profile.fullName} className="ml-1 hidden size-9 sm:grid" />}
            </div>
          </div>
        </header>
        {banner && <div className="px-3 pt-3 lg:px-6">{banner}</div>}
        <main id="main" className="mx-auto w-full max-w-330 min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10">
          {children}
        </main>
      </div>

      <CommandPalette open={palette} onClose={() => setPalette(false)} commands={commands} />
    </div>
  );
}
