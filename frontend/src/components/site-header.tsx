"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { portalHome, useAuth } from "@/lib/auth";
import { Wordmark } from "./brand";
import { ThemeToggle } from "./theme";
import { AnimatedIcon } from "./animated-icon";
import { Avatar, buttonClass, cx } from "./ui";

const publicLinks = [
  { href: "/search", label: "Plan a charter" },
  { href: "/fleet", label: "Fleet" },
  { href: "/verify", label: "Check a booking" },
];

const customerLinks = [
  { href: "/search", label: "Charter" },
  { href: "/trips", label: "My trips" },
  { href: "/wallet", label: "Wallet" },
  { href: "/rewards", label: "Points" },
  { href: "/membership", label: "Membership" },
];

function subscribeScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

/** True while the landing page's artwork is behind the header. */
function useOverArt(enabled: boolean) {
  const over = useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY < window.innerHeight * 0.72,
    () => true,
  );
  return enabled && over;
}

function useDockSlide(ref: React.RefObject<HTMLElement | null>, hidden: boolean) {
  const motion = useRef({ position: 0, velocity: 0 });

  useEffect(() => {
    const dock = ref.current;
    if (!dock) return;

    const target = hidden ? 1 : 0;
    const response = hidden ? 12 : 16;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = motion.current;
    let lastTime = performance.now();
    let frame = 0;

    const renderPosition = () => {
      dock.style.setProperty("--dock-slide", String(Math.min(1, Math.max(0, state.position))));
    };

    const settle = () => {
      state.position = target;
      state.velocity = 0;
      renderPosition();
    };

    const step = (now: number) => {
      const elapsed = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;

      // A critically damped spring carries its velocity through a change of target.
      const offset = state.position - target;
      const rate = state.velocity + response * offset;
      const decay = Math.exp(-response * elapsed);
      state.position = target + (offset + rate * elapsed) * decay;
      state.velocity = (state.velocity - response * rate * elapsed) * decay;

      if (reducedMotion.matches || (Math.abs(state.position - target) < 0.001 && Math.abs(state.velocity) < 0.015)) {
        settle();
        return;
      }

      renderPosition();
      frame = requestAnimationFrame(step);
    };

    if (reducedMotion.matches || (state.position === target && state.velocity === 0)) {
      settle();
      return;
    }

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [hidden, ref]);
}

function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", click);
      document.removeEventListener("keydown", esc);
    };
  }, [open, close, ref]);
}

export function SiteHeader() {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);
  const [pointerNearDock, setPointerNearDock] = useState(false);
  const [dockKeyboardFocus, setDockKeyboardFocus] = useState(false);
  const [tabHighlight, setTabHighlight] = useState<{ left: number; width: number; height: number } | null>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onArt = useOverArt(pathname === "/") && !menuOpen;
  const dockHidden = scrolledDown && !pointerNearDock && !dockKeyboardFocus && !menuOpen && !accountOpen;

  const profile = auth.profile;
  const isCustomer = profile?.role === "CUSTOMER";
  const links = isCustomer ? customerLinks : publicLinks;

  useDismiss(accountOpen, () => setAccountOpen(false), accountRef);
  useDismiss(menuOpen, () => setMenuOpen(false), sheetRef);
  useDockSlide(headerRef, dockHidden);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const scrollRoot = document.scrollingElement ?? document.documentElement;
    let scrollAnchor = Math.max(0, window.scrollY);
    let pointerNear = false;

    const updateProgress = () => {
      const scrollableHeight = scrollRoot.scrollHeight - scrollRoot.clientHeight;
      const progress = scrollableHeight > 0 ? Math.min(1, Math.max(0, scrollRoot.scrollTop / scrollableHeight)) : 0;
      header.style.setProperty("--dock-scroll-progress", String(progress));
    };

    const handleScroll = () => {
      updateProgress();
      const nextY = Math.max(0, window.scrollY);
      const delta = nextY - scrollAnchor;
      // Ignore small movements so the dock doesn't flicker on a trackpad.
      if (nextY > 12 && Math.abs(delta) < 8) return;

      scrollAnchor = nextY;
      setScrolledDown(nextY > 12 && delta > 0);
    };

    const updatePointer = (near: boolean) => {
      if (near === pointerNear) return;
      pointerNear = near;
      setPointerNearDock(near);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") updatePointer(event.clientY <= 80);
    };
    const handlePointerLeave = () => updatePointer(false);

    updateProgress();
    const resizeObserver = new ResizeObserver(updateProgress);
    resizeObserver.observe(document.body);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", updateProgress);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handlePointerLeave);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", updateProgress);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  // Close the mobile sheet on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
    setAccountOpen(false);
    setScrolledDown(false);
  }

  const signOut = async () => {
    setAccountOpen(false);
    setMenuOpen(false);
    await auth.signOut();
    router.push("/");
  };

  const active = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const signInHref = `/login${pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : ""}`;

  return (
    <header
      ref={headerRef}
      className="site-header no-print pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5"
      data-dock-hidden={dockHidden || undefined}
    >
      {menuOpen && <div aria-hidden className="fade-in pointer-events-auto fixed inset-0 -z-10 bg-[rgb(4_9_24/0.5)] backdrop-blur-[6px] md:hidden day:bg-[rgb(20_36_72/0.28)]" />}
      <div
        ref={sheetRef}
        className="site-header-dock pointer-events-auto mx-auto max-w-310"
        onFocusCapture={(event) => setDockKeyboardFocus(event.target.matches(":focus-visible"))}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDockKeyboardFocus(false);
        }}
      >
        <div
          className="glass-dock relative flex h-14 items-center gap-3 rounded-full pl-4 pr-2 transition-[background-color,border-color,box-shadow,color] duration-500 sm:pl-5"
          data-over-art={onArt || undefined}
        >
          <Wordmark href={isCustomer ? "/account" : "/"} tone={onArt ? "light" : "ink"} />
          <nav aria-label="Main" className="dock-tabs relative isolate ml-3 hidden items-center gap-0.5 md:flex">
            {tabHighlight && (
              <span
                aria-hidden="true"
                className={cx(
                  "dock-tab-highlight pointer-events-none absolute top-1/2 left-0 -z-10 rounded-lg",
                  onArt ? "bg-white/10" : "bg-ink/6",
                )}
                style={{ width: tabHighlight.width, height: tabHighlight.height, translate: `${tabHighlight.left}px -50%` }}
              />
            )}
            {links.map((l) => {
              const on = active(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={on ? "page" : undefined}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
                    const { offsetLeft, offsetWidth, offsetHeight } = event.currentTarget;
                    setTabHighlight({ left: offsetLeft, width: offsetWidth, height: offsetHeight });
                  }}
                  className={cx(
                    "rounded-lg px-3.5 py-1.5 text-[0.875rem] font-[540] transition-colors",
                    onArt
                      ? on
                        ? "bg-white/15 text-white"
                        : "text-white/75 hover:text-white"
                      : on
                        ? "bg-ink/8 text-ink"
                        : "text-ink-2 hover:text-ink",
                  )}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle className="dock-control" onArt={onArt} />
            <div className="hidden items-center gap-1.5 md:flex">
              {auth.status === "loading" ? (
                <span className={cx("h-9 w-28 animate-pulse rounded-full", onArt ? "bg-white/10" : "bg-ink/6")} />
              ) : profile && !isCustomer ? (
                <>
                  <Link href={portalHome[profile.role]} className={buttonClass(onArt ? "glass" : "secondary", "sm", "dock-control")}>
                    <AnimatedIcon name="grid" />
                    {profile.role === "OWNER" ? "Operator portal" : "Admin portal"}
                  </Link>
                  <button type="button" onClick={signOut} className={cx(buttonClass("ghost", "sm", "dock-control"), onArt && "text-white/80 hover:bg-white/10 hover:text-white")}>
                    <AnimatedIcon name="log-out" />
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
                    className={cx(
                      "dock-control flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[0.875rem] font-[560]",
                      onArt ? "text-white hover:bg-white/10" : "text-ink hover:bg-ink/6",
                    )}
                  >
                    <Avatar className="size-8" />
                    {profile.firstName}
                  </button>
                  {accountOpen && (
                    <div role="menu" className="glass-raised pop-in absolute right-0 top-12 w-64 overflow-hidden rounded-[20px] p-1.5 text-sm">
                      <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
                        <Avatar />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{profile.fullName}</p>
                          <p className="truncate text-[0.8125rem] text-ink-3">{profile.email}</p>
                        </div>
                      </div>
                      <div className="border-t border-rule pt-1.5">
                        <Link role="menuitem" href="/account" className="ai-trigger flex items-center gap-2.5 rounded-[12px] px-3 py-2 hover:bg-ink/6">
                          <AnimatedIcon name="grid" className="size-4 text-ink-3" /> Overview
                        </Link>
                        <Link role="menuitem" href="/profile" className="ai-trigger flex items-center gap-2.5 rounded-[12px] px-3 py-2 hover:bg-ink/6">
                          <AnimatedIcon name="user" className="size-4 text-ink-3" /> Profile
                        </Link>
                        <button role="menuitem" type="button" onClick={signOut} className="ai-trigger flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left hover:bg-ink/6">
                          <AnimatedIcon name="log-out" className="size-4 text-ink-3" /> Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Link href={signInHref} className={buttonClass(onArt ? "glass" : "secondary", "sm", "dock-control")}>
                    <AnimatedIcon name="log-in" />
                    Sign in
                  </Link>
                  <Link href="/register" className={buttonClass("primary", "sm", "dock-control")}>
                    <AnimatedIcon name="user-plus" />
                    Create account
                  </Link>
                </>
              )}
            </div>
            <button
              type="button"
              className={cx("dock-control grid size-10 place-items-center rounded-full md:hidden", onArt ? "text-white hover:bg-white/10" : "text-ink hover:bg-ink/6")}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="site-menu" aria-label="Mobile" className="glass-raised pop-in mt-2 rounded-[26px] p-3 md:hidden">
            {profile && (
              <div className="mb-2 flex items-center gap-3 rounded-[18px] px-3 py-2.5">
                <Avatar />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{profile.fullName}</p>
                  <p className="truncate text-[0.8125rem] text-ink-3">{profile.email}</p>
                </div>
              </div>
            )}
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active(l.href) ? "page" : undefined}
                className={cx("font-semiwide block rounded-[14px] px-3 py-3 text-[1.05rem] font-[520]", active(l.href) ? "bg-ink/[0.07] text-ink" : "text-ink-2")}
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-rule px-1 pt-3">
              {profile ? (
                <>
                  {isCustomer ? (
                    <>
                      <Link href="/account" className={buttonClass("secondary", "sm")}>
                        <AnimatedIcon name="grid" />
                        Overview
                      </Link>
                      <Link href="/profile" className={buttonClass("secondary", "sm")}>
                        <AnimatedIcon name="user" />
                        Profile
                      </Link>
                    </>
                  ) : (
                    <Link href={portalHome[profile.role]} className={buttonClass("secondary", "sm")}>
                      <AnimatedIcon name="grid" />
                      {profile.role === "OWNER" ? "Operator portal" : "Admin portal"}
                    </Link>
                  )}
                  <button type="button" onClick={signOut} className={buttonClass("ghost", "sm")}>
                    <AnimatedIcon name="log-out" />
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/register" className={buttonClass("primary", "sm")}>
                    <AnimatedIcon name="user-plus" />
                    Create account
                  </Link>
                  <Link href={signInHref} className={buttonClass("secondary", "sm")}>
                    <AnimatedIcon name="log-in" />
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print relative mt-28 overflow-hidden border-t border-rule">
      <div className="mx-auto grid max-w-310 gap-10 px-5 pb-12 pt-14 sm:px-8 md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="max-w-sm">
          <Wordmark />
          <p className="mt-4 text-sm text-ink-2">
            Rent a private jet or helicopter by the hour, with its crew, between Philippine airports and city heliports. Every aircraft is flown by a verified local operator.
          </p>
        </div>
        <FooterLinks
          title="Travel"
          links={[
            ["/search", "Plan a charter"],
            ["/fleet", "Browse the fleet"],
            ["/verify", "Check a booking"],
            ["/membership", "Membership"],
            ["/about", "About us"],
          ]}
        />
        <FooterLinks
          title="Operators and staff"
          links={[
            ["/owner/register", "List your aircraft"],
            ["/owner/login", "Operator sign-in"],
            ["/admin/login", "Staff sign-in"],
          ]}
        />
      </div>
      <div className="border-t border-rule">
        <p className="mx-auto max-w-310 px-5 py-5 text-[0.8125rem] text-ink-3 sm:px-8">
          A class project by EMEL Co. for ICS2609 (Group 3), University of Santo Tomas. Payments run in a sandbox, so no real money moves.{" "}
          <Link className="underline decoration-rule underline-offset-2 hover:text-ink" href="/credits">
            Photo credits
          </Link>
        </p>
      </div>
    </footer>
  );
}

function FooterLinks({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h2 className="text-[0.8125rem] font-[560] text-ink-3">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link className="text-ink-2 transition-colors hover:text-ink" href={href}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
