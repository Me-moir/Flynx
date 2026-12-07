"use client";

import { CornerDownLeft, Search, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Kbd, cx } from "./ui";

export interface Command {
  id: string;
  label: string;
  group: string;
  icon?: LucideIcon;
  /** Extra words to match, such as old names for a page. */
  keywords?: string;
  href?: string;
  run?: () => void;
}

const noop = () => () => {};

/** "⌘" on Apple keyboards, "Ctrl" elsewhere. */
export function useModKey() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"),
    () => "⌘",
  );
}

/** Opens the palette with ⌘K or Ctrl+K from anywhere on the page. */
export function usePaletteShortcut(toggle: () => void) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
}

function score(c: Command, q: string) {
  if (!q) return 1;
  const label = c.label.toLowerCase();
  const hay = `${label} ${c.group.toLowerCase()} ${c.keywords?.toLowerCase() ?? ""}`;
  if (label.startsWith(q)) return 4;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 3;
  if (hay.includes(q)) return 2;
  // Letters in order, like "rsv" for "Reservations".
  let i = 0;
  for (const ch of label) if (ch === q[i]) i++;
  return i === q.length ? 1 : 0;
}

/**
 * Jump to any section or run a quick action by typing. Built on the native <dialog>,
 * so focus stays inside and Esc closes it.
 */
export function CommandPalette({ open, onClose, commands }: { open: boolean; onClose: () => void; commands: Command[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands
      .map((c, i) => ({ c, s: score(c, q), i }))
      .filter((r) => r.s > 0)
      .sort((a, b) => (q ? b.s - a.s || a.i - b.i : a.i - b.i))
      .map((r) => r.c);
  }, [commands, query]);

  const close = () => {
    setQuery("");
    setCursor(0);
    onClose();
  };

  const run = (c: Command) => {
    close();
    if (c.href) router.push(c.href);
    else c.run?.();
  };

  const move = (to: number) => {
    if (!results.length) return;
    const next = (to + results.length) % results.length;
    setCursor(next);
    listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(cursor + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(cursor - 1);
    } else if (e.key === "Enter" && results[cursor]) {
      e.preventDefault();
      run(results[cursor]);
    }
  };

  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      aria-label="Go to"
      className="glass-raised pop-in mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-[24px] p-0 text-ink"
    >
      {open && (
        <div>
          <div className="flex items-center gap-3 border-b border-rule px-5">
            <Search className="size-[1.1rem] shrink-0 text-ink-3" aria-hidden />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={results[cursor] ? `${listId}-${results[cursor].id}` : undefined}
              aria-label="Search sections and actions"
              placeholder="Go to a section or run an action"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
              }}
              onKeyDown={onKey}
              className="h-14 w-full bg-transparent text-[1rem] placeholder:text-ink-3 focus:outline-none"
            />
            <Kbd>Esc</Kbd>
          </div>
          <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="max-h-[min(26rem,60vh)] overflow-y-auto p-2">
            {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">Nothing matches “{query}”.</li>}
            {results.map((c, i) => {
              const Icon = c.icon;
              const showGroup = i === 0 || results[i - 1].group !== c.group;
              return (
                <li key={c.id} role="presentation">
                  {showGroup && !query && <p className={cx("px-3 pb-1 text-[0.75rem] font-[560] text-ink-3", i > 0 ? "pt-3" : "pt-1")}>{c.group}</p>}
                  <div
                    id={`${listId}-${c.id}`}
                    role="option"
                    aria-selected={i === cursor}
                    data-index={i}
                    onClick={() => run(c)}
                    onMouseMove={() => cursor !== i && setCursor(i)}
                    className={cx("flex cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-[0.9375rem]", i === cursor && "bg-ink/[0.07]")}
                  >
                    {Icon && <Icon className={cx("size-4 shrink-0", i === cursor ? "text-accent" : "text-ink-3")} aria-hidden />}
                    <span className="flex-1 truncate">{c.label}</span>
                    {query && <span className="shrink-0 text-[0.78rem] text-ink-3">{c.group}</span>}
                    {i === cursor && <CornerDownLeft className="size-3.5 shrink-0 text-ink-3" aria-hidden />}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </dialog>
  );
}
