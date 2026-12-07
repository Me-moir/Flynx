"use client";

import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import type { Tone } from "@/lib/labels";

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
export { cx };

// ---------------------------------------------------------------- buttons

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-magenta text-white hover:bg-magenta-dark",
  secondary: "border border-rule-strong bg-surface text-ink hover:border-ink-3 hover:bg-paper",
  ghost: "text-ink-2 hover:bg-ink/5 hover:text-ink",
  danger: "border border-danger/40 bg-surface text-danger hover:bg-danger-tint",
  dark: "bg-ink text-white hover:bg-ink/90",
};
const sizes: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3 text-[0.8125rem]",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2 px-6 text-[0.9375rem]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-[var(--radius-control)] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-55",
    variants[variant],
    sizes[size],
    extra,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function Button({ variant = "primary", size = "md", loading, disabled, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------- form fields

const control =
  "rounded-[var(--radius-control)] border bg-surface text-[0.9375rem] text-ink placeholder:text-ink-3/75 hover:border-ink-3 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-paper disabled:text-ink-3";
const controlState = (invalid?: boolean) =>
  invalid ? "border-danger focus:border-danger focus:ring-danger/20" : "border-rule-strong focus:border-blue focus:ring-blue/25";

interface FieldShellProps {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}

/** Label, control, hint and the first validation message, wired up for screen readers. */
export function FieldShell({ label, error, hint, optional, className, children }: FieldShellProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[0.8125rem] font-bold text-ink">
        {label}
        {optional && <span className="font-normal text-ink-3"> (optional)</span>}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-[0.8125rem] leading-snug text-danger">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[0.8125rem] leading-snug text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type BaseFieldProps = {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
};

export function TextField({
  label,
  error,
  hint,
  optional,
  className,
  onValue,
  ...input
}: BaseFieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & { onValue?: (value: string) => void }) {
  return (
    <FieldShell label={label} error={error} hint={hint} optional={optional} className={className}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(control, controlState(invalid), "h-10 w-full px-3")}
          {...input}
          onChange={onValue ? (e) => onValue(e.target.value) : input.onChange}
        />
      )}
    </FieldShell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  optional,
  className,
  onValue,
  options,
  placeholder,
  ...select
}: BaseFieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
    onValue?: (value: string) => void;
    options: { value: string; label: string }[];
    placeholder?: string;
  }) {
  return (
    <FieldShell label={label} error={error} hint={hint} optional={optional} className={className}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(control, controlState(invalid), "h-10 w-full appearance-none bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pl-3 pr-9")}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235f7089' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
          }}
          {...select}
          onChange={onValue ? (e) => onValue(e.target.value) : select.onChange}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  optional,
  className,
  onValue,
  ...area
}: BaseFieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & { onValue?: (value: string) => void }) {
  return (
    <FieldShell label={label} error={error} hint={hint} optional={optional} className={className}>
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cx(control, controlState(invalid), "min-h-24 w-full px-3 py-2 leading-relaxed")}
          {...area}
          onChange={onValue ? (e) => onValue(e.target.value) : area.onChange}
        />
      )}
    </FieldShell>
  );
}

export function CheckboxField({
  label,
  description,
  checked,
  onChange,
  disabled,
  error,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  error?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={cx("flex cursor-pointer items-start gap-3", disabled && "cursor-not-allowed opacity-60")}>
        <input
          id={id}
          type="checkbox"
          className="mt-0.5 size-4 shrink-0 cursor-pointer accent-magenta"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="text-sm">
          <span className="font-bold">{label}</span>
          {description && <span className="mt-0.5 block text-[0.8125rem] text-ink-3">{description}</span>}
        </span>
      </label>
      {error && <p className="mt-1 text-[0.8125rem] text-danger">{error}</p>}
    </div>
  );
}

/** A plain search box for list pages. */
export function SearchInput({
  value,
  onValue,
  placeholder,
  label = "Search",
  className,
}: {
  value: string;
  onValue: (v: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  return (
    <input
      type="search"
      aria-label={label}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onValue(e.target.value)}
      className={cx(control, controlState(false), "h-9 px-3 text-sm", className ?? "w-full sm:w-64")}
    />
  );
}

export function FilterSelect({
  value,
  onValue,
  options,
  label,
  allLabel = "All",
  className,
}: {
  value: string;
  onValue: (v: string) => void;
  options: { value: string; label: string }[];
  label: string;
  allLabel?: string;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onValue(e.target.value)}
      className={cx(control, controlState(false), "h-9 max-w-full pl-3 pr-8 text-sm", className)}
    >
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const dateInput = "h-9 rounded-[var(--radius-control)] border border-rule-strong bg-surface px-2 text-sm text-ink hover:border-ink-3 focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue/25";

/** "Paid from [date] to [date]" for list toolbars. Either end can be left empty. */
export function DateRange({
  label,
  from,
  to,
  onFrom,
  onTo,
}: {
  label: string;
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) {
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-ink-3">
      <label className="flex items-center gap-1.5">
        {label}
        <input type="date" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} className={dateInput} />
      </label>
      <label className="flex items-center gap-1.5">
        to
        <input type="date" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} className={dateInput} />
      </label>
    </span>
  );
}

/** Banner above a form when the API rejected it. */
export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger/30 bg-danger-tint px-3.5 py-3 text-sm text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

// ---------------------------------------------------------------- status & feedback

const toneClasses: Record<Tone, string> = {
  ok: "bg-ok-tint text-ok",
  warn: "bg-warn-tint text-warn",
  danger: "bg-danger-tint text-danger",
  info: "bg-blue-tint text-blue",
  neutral: "bg-ink/[0.07] text-ink-2",
  accent: "bg-magenta-tint text-magenta",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.75rem] font-bold", toneClasses[tone], className)}>
      {children}
    </span>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-ink-3" role="status">
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      {label}
    </span>
  );
}

export function LoadingBlock({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <div className={cx("animate-pulse space-y-3 py-2", className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-4 rounded bg-ink/[0.07]" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}

const noticeTone = {
  info: { box: "border-blue/25 bg-blue-tint text-ink", icon: Info, iconClass: "text-blue" },
  warn: { box: "border-warn/30 bg-warn-tint text-ink", icon: TriangleAlert, iconClass: "text-warn" },
  danger: { box: "border-danger/30 bg-danger-tint text-ink", icon: CircleAlert, iconClass: "text-danger" },
  ok: { box: "border-ok/30 bg-ok-tint text-ink", icon: CircleCheck, iconClass: "text-ok" },
};

export function Notice({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof noticeTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = noticeTone[tone];
  const Icon = t.icon;
  return (
    <div className={cx("flex items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm", t.box, className)}>
      <Icon className={cx("mt-0.5 size-4 shrink-0", t.iconClass)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cx("text-ink-2", title ? "mt-0.5" : null)}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Notice
      tone="danger"
      title="This didn't load"
      action={
        onRetry && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {message}
    </Notice>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-[var(--radius-panel)] border border-dashed border-rule-strong px-6 py-10">
      <p className="font-bold">{title}</p>
      {children && <div className="max-w-prose text-sm text-ink-2">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- layout pieces

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-6">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="no-print mb-2 inline-flex items-center gap-1 text-sm font-bold text-blue hover:underline">
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="font-semiwide text-[1.75rem] font-extrabold leading-[1.1] tracking-[-0.01em] sm:text-[2rem]">{title}</h1>
        {description && <div className="mt-2 max-w-2xl text-ink-2">{description}</div>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  flush,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={cx("print-plain rounded-[var(--radius-panel)] border border-rule bg-surface", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-5 py-4">
          <div>
            {title && <h2 className="text-base font-bold">{title}</h2>}
            {description && <p className="mt-0.5 text-[0.8125rem] text-ink-3">{description}</p>}
          </div>
          {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "" : "px-5 py-4"}>{children}</div>
    </section>
  );
}

/** Two-column label/value list. */
export function Facts({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cx("grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-2 text-sm", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The instrument strip: key figures side by side, divided by hairlines like a panel of gauges.
 */
export function StatStrip({ items, className }: { items: { label: string; value: ReactNode; sub?: ReactNode }[]; className?: string }) {
  return (
    <dl
      className={cx(
        "grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-rule sm:grid-cols-3",
        items.length >= 4 && "lg:grid-cols-4",
        items.length >= 6 && "xl:grid-cols-6",
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1 bg-surface px-4 py-3.5">
          <dt className="text-[0.75rem] leading-tight text-ink-3">{item.label}</dt>
          <dd className="font-semiwide text-[1.5rem] font-bold leading-none">{item.value}</dd>
          {item.sub && <dd className="text-[0.75rem] leading-tight text-ink-3">{item.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-rule">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={cx(
              "-mb-px whitespace-nowrap border-b-2 px-3 pb-2.5 pt-1 text-sm font-bold transition-colors",
              active ? "border-magenta text-ink" : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 font-normal text-ink-3">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- tables

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  empty,
  loading,
  caption,
}: {
  rows: T[] | undefined;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  loading?: boolean;
  caption?: string;
}) {
  const align = (a?: Column<T>["align"]) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");
  return (
    <div className={cx("relative overflow-x-auto", loading && rows && "opacity-60")}>
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx("whitespace-nowrap border-b border-rule px-3 py-2.5 text-[0.75rem] font-bold text-ink-3", align(c.align), c.className)}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows?.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-paper/70">
              {columns.map((c) => (
                <td key={c.key} className={cx("border-b border-rule/70 px-3 py-3 align-middle", align(c.align), c.className)}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows && loading && <LoadingBlock lines={5} className="px-3" />}
      {rows && rows.length === 0 && <div className="px-3 py-8 text-sm text-ink-3">{empty ?? "Nothing to show yet."}</div>}
    </div>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 text-sm text-ink-3">
      <p className="tnum">
        {from}–{to} of {total}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <span className="tnum px-1">
            Page {page} of {pages}
          </span>
          <Button variant="ghost" size="sm" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 border-b border-rule px-3 py-3">{children}</div>;
}

/** Standard page width and padding for the public site and the customer pages. */
export function Container({ children, className, narrow }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return <div className={cx("mx-auto px-5 py-10 sm:px-8 sm:py-12", narrow ? "max-w-3xl" : "max-w-[1240px]", className)}>{children}</div>;
}

/** Sets the browser tab title for a client-rendered page ("My trips | FLYNX"). */
export function PageTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = `${title} | FLYNX`;
  }, [title]);
  return null;
}
