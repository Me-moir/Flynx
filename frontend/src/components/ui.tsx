"use client";

import { ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Info, LoaderCircle, Minus, Plus, TriangleAlert, UserRound } from "lucide-react";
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
import { AnimatedIcon, trailingIcons, type IconName } from "./animated-icon";

function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
export { cx };

// ---------------------------------------------------------------- buttons

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark" | "glass";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_12px_28px_-14px_var(--accent)] hover:bg-accent-strong active:scale-[0.98]",
  secondary: "border border-rule-strong bg-ink/5 text-ink hover:border-ink-3/60 hover:bg-ink/9 active:scale-[0.98]",
  ghost: "text-ink-2 hover:bg-ink/[0.07] hover:text-ink",
  danger: "border border-danger/40 bg-danger-tint text-danger hover:border-danger/70 hover:bg-danger/20 active:scale-[0.98]",
  dark: "bg-ink text-paper hover:bg-ink/90 active:scale-[0.98]",
  glass: "glass-on-art hover:bg-[rgb(10_19_41/0.6)] active:scale-[0.98]",
};
const sizes: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3.5 text-[0.8125rem]",
  md: "h-10 gap-2 px-5 text-sm",
  lg: "h-12 gap-2 px-6 text-[0.9375rem]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "btn inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-full font-[560] transition-[background-color,border-color,color,transform,box-shadow] duration-200 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    extra,
  );
}

const iconSize: Record<Size, string> = { sm: "size-4", md: "size-4", lg: "size-[1.125rem]" };

/** The label with its animated icon: forward arrows trail the text, everything else leads. */
function withIcon(children: ReactNode, icon: IconName | undefined, size: Size, loading?: boolean) {
  if (loading) {
    return (
      <>
        <LoaderCircle className={cx(iconSize[size], "animate-spin")} aria-hidden />
        {children}
      </>
    );
  }
  if (!icon) return children;
  const glyph = <AnimatedIcon name={icon} className={iconSize[size]} />;
  return trailingIcons.has(icon) ? (
    <>
      {children}
      {glyph}
    </>
  ) : (
    <>
      {glyph}
      {children}
    </>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** An animated icon that moves when the button is hovered or focused. */
  icon?: IconName;
}

export function Button({ variant = "primary", size = "md", loading, icon, disabled, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {withIcon(children, icon, size, loading)}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {withIcon(children, icon, size)}
    </Link>
  );
}

/** A round, icon-only button. Always give it a label. */
export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx("ai-trigger grid size-9 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-ink/[0.07] hover:text-ink disabled:opacity-40", className)}
      {...rest}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- form fields

export const controlClass =
  "rounded-(--radius-control) border bg-field text-[0.9375rem] text-ink transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-ink-3/80 hover:bg-(--field-hover) focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60";
export const controlState = (invalid?: boolean) =>
  invalid ? "border-danger/70 focus:border-danger focus:ring-danger/15" : "border-rule-strong focus:border-blue/70 focus:ring-blue/15";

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
      <label htmlFor={id} className="text-[0.8125rem] font-medium text-ink-2">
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
          className={cx(controlClass, controlState(invalid), "h-11 w-full px-3.5")}
          {...input}
          onChange={onValue ? (e) => onValue(e.target.value) : input.onChange}
        />
      )}
    </FieldShell>
  );
}

/** A native select with the FLYNX chevron (native keeps keyboard, screen reader and mobile pickers working). */
export function SelectBox({ className, invalid, children, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <div className={cx("relative", className)}>
      <select {...select} className={cx(controlClass, controlState(invalid), "h-11 w-full cursor-pointer appearance-none pl-3.5 pr-10")}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
    </div>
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
        <SelectBox
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          invalid={invalid}
          {...select}
          onChange={onValue ? (e) => onValue(e.target.value) : select.onChange}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectBox>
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
          className={cx(controlClass, controlState(invalid), "min-h-24 w-full px-3.5 py-2.5 leading-relaxed")}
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
      <label htmlFor={id} className={cx("group flex cursor-pointer items-start gap-3", disabled && "cursor-not-allowed opacity-60")}>
        <span className="relative mt-0.5 grid size-4.5 shrink-0 place-items-center">
          <input
            id={id}
            type="checkbox"
            className="peer size-full cursor-pointer appearance-none rounded-md border border-rule-strong bg-field transition-colors checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            checked={checked}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked)}
          />
          <svg viewBox="0 0 16 16" className="pointer-events-none absolute size-3 text-accent-ink opacity-0 peer-checked:opacity-100" aria-hidden>
            <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="text-sm">
          <span className="font-medium text-ink">{label}</span>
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
    <div className={cx("relative", className ?? "w-full sm:w-64")}>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden>
        <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m16 16 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onValue(e.target.value)}
        className={cx(controlClass, controlState(false), "h-9 w-full rounded-full pl-9 pr-3 text-sm")}
      />
    </div>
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
    <div className={cx("relative max-w-full", className)}>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        className={cx(
          controlClass,
          controlState(false),
          "h-9 max-w-full cursor-pointer appearance-none rounded-full pl-3.5 pr-8 text-sm",
          value && "border-blue/50 bg-blue-tint",
        )}
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
    </div>
  );
}

const dateInput = cx(controlClass, controlState(false), "h-9 rounded-full px-3 text-sm");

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
    <div role="alert" className="pop-in flex items-start gap-2.5 rounded-(--radius-control) border border-danger/30 bg-danger-tint px-3.5 py-3 text-sm text-ink">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

/** Choose one of a few options, shown side by side (trip type, aircraft type, report period). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  name,
  className,
  size = "md",
  onArt,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
  name?: string;
  className?: string;
  size?: "sm" | "md";
  onArt?: boolean;
}) {
  const generated = useId();
  const group = name ?? generated;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        "inline-flex rounded-full p-1",
        onArt ? "border border-white/15 bg-white/[0.07]" : "glass-soft",
        size === "sm" ? "h-9" : "h-11",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <label
            key={o.value}
            className={cx(
              "relative flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full font-[560] transition-[background-color,color,box-shadow] duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue",
              size === "sm" ? "px-3 text-[0.8125rem]" : "px-4 text-sm",
              active
                ? onArt
                  ? "bg-white text-[#0e1a36] shadow-[0_6px_16px_-8px_rgb(0_0_0/0.6)]"
                  : "bg-surface-solid text-ink shadow-[inset_0_1px_0_var(--glass-edge),0_6px_16px_-8px_rgb(0_0_0/0.45)]"
                : onArt
                  ? "text-white/75 hover:text-white"
                  : "text-ink-2 hover:text-ink",
            )}
          >
            <input type="radio" name={group} value={o.value} checked={active} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}

/** A whole-number field with minus and plus buttons (passengers, seats). */
export function Stepper({
  label,
  value,
  onValue,
  min = 1,
  max = 99,
  error,
  hint,
  className,
  unit,
}: {
  label: ReactNode;
  value: string;
  onValue: (v: string) => void;
  min?: number;
  max?: number;
  error?: string;
  hint?: ReactNode;
  className?: string;
  unit?: [string, string];
}) {
  const n = Number(value);
  const valid = Number.isFinite(n) && value !== "";
  const step = (d: number) => onValue(String(Math.min(max, Math.max(min, (valid ? n : min) + d))));
  return (
    <FieldShell label={label} error={error} hint={hint} className={className}>
      {({ id, describedBy, invalid }) => (
        <div className={cx(controlClass, controlState(invalid), "flex h-11 w-full items-center gap-1 px-1.5 focus-within:ring-4", invalid ? "focus-within:ring-danger/15" : "focus-within:border-blue/70 focus-within:ring-blue/15")}>
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={valid && n <= min}
            className="grid size-8 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-ink/8 hover:text-ink disabled:opacity-35"
            aria-label="One fewer"
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={value}
            onChange={(e) => onValue(e.target.value)}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className="w-full min-w-0 appearance-none bg-transparent text-center text-[0.9375rem] font-medium focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          {unit && valid && <span className="pointer-events-none -ml-1 hidden text-[0.8125rem] text-ink-3 sm:inline">{n === 1 ? unit[0] : unit[1]}</span>}
          <button
            type="button"
            onClick={() => step(1)}
            disabled={valid && n >= max}
            className="grid size-8 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-ink/8 hover:text-ink disabled:opacity-35"
            aria-label="One more"
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </FieldShell>
  );
}

// ---------------------------------------------------------------- status & feedback

const toneClasses: Record<Tone, string> = {
  ok: "bg-ok-tint text-ok",
  warn: "bg-warn-tint text-warn",
  danger: "bg-danger-tint text-danger",
  info: "bg-blue-tint text-blue",
  neutral: "bg-ink/8 text-ink-2",
  accent: "bg-accent-tint text-accent",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[0.2rem] text-[0.75rem] font-[560] leading-tight ring-1 ring-inset ring-current/15",
        toneClasses[tone],
        className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />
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

/** A shimmering placeholder block. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton rounded-[10px]", className)} aria-hidden />;
}

export function LoadingBlock({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <div className={cx("space-y-3 py-2", className)} aria-busy="true" aria-label="Loading" role="status">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton h-3.5 rounded-full" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}

const noticeTone = {
  info: { box: "border-blue/25 bg-blue-tint", icon: Info, iconClass: "text-blue" },
  warn: { box: "border-warn/30 bg-warn-tint", icon: TriangleAlert, iconClass: "text-warn" },
  danger: { box: "border-danger/30 bg-danger-tint", icon: CircleAlert, iconClass: "text-danger" },
  ok: { box: "border-ok/30 bg-ok-tint", icon: CircleCheck, iconClass: "text-ok" },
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
    <div className={cx("flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm text-ink", t.box, className)}>
      <Icon className={cx("mt-0.5 size-[1.05rem] shrink-0", t.iconClass)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx("text-ink-2", title ? "mt-0.5" : null)}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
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
          <Button size="sm" variant="secondary" icon="refresh" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {message}
    </Notice>
  );
}

export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-panel border border-dashed border-rule-strong bg-ink/2 px-6 py-10">
      {icon && <div className="mb-2 grid size-11 place-items-center rounded-full bg-ink/6 text-ink-2">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-prose text-sm text-ink-2">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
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
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-7">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="no-print group mb-3 inline-flex items-center gap-1 rounded-full py-1 pr-2 text-[0.8125rem] font-medium text-ink-2 transition-colors hover:text-ink"
          >
            <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="display-m sm:text-[2.1rem]">{title}</h1>
        {description && <div className="mt-2.5 max-w-2xl text-ink-2">{description}</div>}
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
    <section className={cx("glass print-plain rounded-panel", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title && <h2 className="font-semiwide text-[0.98rem] font-[620] tracking-[-0.005em]">{title}</h2>}
            {description && <p className="mt-0.5 text-[0.8125rem] text-ink-3">{description}</p>}
          </div>
          {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "" : "px-5 py-5 sm:px-6"}>{children}</div>
    </section>
  );
}

/** Two-column label/value list. */
export function Facts({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cx("grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-2.5 text-sm", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="min-w-0 wrap-break-word">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The instrument cluster: key figures side by side on one sheet of glass, divided by hairlines.
 */
export function StatStrip({ items, className }: { items: { label: string; value: ReactNode; sub?: ReactNode }[]; className?: string }) {
  // Each cell draws its left and top hairline; the grid is shifted 1px so the outer edges are clipped away.
  return (
    <div className={cx("glass overflow-hidden rounded-panel", className)}>
      <dl
        className={cx(
          "-ml-px -mt-px grid grid-cols-2 sm:grid-cols-3",
          items.length >= 4 && "lg:grid-cols-4",
          items.length >= 6 && "xl:grid-cols-6",
        )}
      >
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-1.5 border-l border-t border-rule px-5 py-4">
            <dt className="text-[0.78rem] leading-tight text-ink-3">{item.label}</dt>
            <dd className="font-semiwide text-[1.55rem] font-[480] leading-none tracking-[-0.02em]">{item.value}</dd>
            {item.sub && <dd className="text-[0.75rem] leading-tight text-ink-3">{item.sub}</dd>}
          </div>
        ))}
      </dl>
    </div>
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
    <div role="tablist" aria-label={label} className="glass-soft scrollbar-none inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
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
              "flex h-8 items-center whitespace-nowrap rounded-full px-3.5 text-[0.8125rem] font-[560] transition-[background-color,color] duration-200",
              active ? "bg-surface-solid text-ink shadow-[inset_0_1px_0_var(--glass-edge),0_6px_14px_-8px_rgb(0_0_0/0.45)]" : "text-ink-2 hover:text-ink",
            )}
          >
            {t.label}
            {t.count !== undefined && <span className={cx("ml-1.5", active ? "text-ink-3" : "text-ink-3/80")}>{t.count}</span>}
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
    <div className={cx("relative overflow-x-auto transition-opacity", loading && rows && "opacity-55")}>
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx(
                  "whitespace-nowrap border-b border-rule px-4 py-3 text-[0.75rem] font-medium text-ink-3 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6",
                  align(c.align),
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows?.map((row) => (
            <tr key={rowKey(row)} className="transition-colors hover:bg-ink/[0.035]">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx("border-b border-rule px-4 py-3.5 align-middle first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6", align(c.align), c.className)}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows && loading && <LoadingBlock lines={5} className="px-6 py-4" />}
      {rows && rows.length === 0 && <div className="px-6 py-10 text-sm text-ink-3">{empty ?? "Nothing to show yet."}</div>}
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
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[0.8125rem] text-ink-3 sm:px-6">
      <p>
        {from}–{to} of {total}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <IconButton label="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1} className="size-8">
            <ChevronLeft className="size-4" aria-hidden />
          </IconButton>
          <span className="px-1">
            Page {page} of {pages}
          </span>
          <IconButton label="Next page" onClick={() => onPage(page + 1)} disabled={page >= pages} className="size-8">
            <ChevronRight className="size-4" aria-hidden />
          </IconButton>
        </div>
      )}
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 border-b border-rule px-5 py-3.5 sm:px-6">{children}</div>;
}

/** Standard page width and padding for the public site and the customer pages. */
export function Container({ children, className, narrow }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return <div className={cx("mx-auto px-5 py-10 sm:px-8 sm:py-14", narrow ? "max-w-3xl" : "max-w-310", className)}>{children}</div>;
}

/** Sets the browser tab title for a client-rendered page ("My trips | FLYNX"). */
export function PageTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = `${title} | FLYNX`;
  }, [title]);
  return null;
}

/** A keyboard key, for shortcut hints. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cx("inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-rule-strong bg-ink/5 px-1.5 font-sans text-[0.6875rem] font-medium text-ink-3", className)}>
      {children}
    </kbd>
  );
}

export function Avatar({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(140deg,#8cc0ea,#3e77b6_50%,#153371)] text-white ring-1 ring-white/30",
        className,
      )}
      aria-hidden
    >
      <UserRound className="size-4" />
    </span>
  );
}
