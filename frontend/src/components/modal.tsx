"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toApiError } from "@/lib/api";
import { Button, FormError, cx } from "./ui";

/**
 * Accessible modal built on the native <dialog> element (focus is trapped and Esc closes it).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cx(
        // The dialog sits in the DOM wherever it is opened (often a right-aligned table cell), so reset inherited text styles.
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-visible rounded-panel border border-rule bg-surface p-0 text-left font-normal whitespace-normal text-ink shadow-[0_24px_64px_rgb(19_40_75/0.28)]",
        size === "sm" ? "max-w-md" : size === "lg" ? "max-w-3xl" : "max-w-xl",
      )}
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
            <div>
              <h2 className="font-semiwide text-lg font-extrabold leading-tight">{title}</h2>
              {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className="-mr-1 rounded p-1 text-ink-3 hover:bg-ink/5 hover:text-ink" aria-label="Close">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-5 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

/**
 * A button that asks for confirmation before running an action (used for every delete and cancel).
 * If the API refuses, its reason is shown inside the dialog.
 */
export function ConfirmButton({
  label,
  title,
  body,
  confirmLabel,
  onConfirm,
  tone = "danger",
  variant = "danger",
  size = "sm",
  disabled,
  icon,
}: {
  label: ReactNode;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  tone?: "danger" | "primary";
  variant?: "danger" | "secondary" | "ghost" | "primary";
  size?: "sm" | "md";
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {icon}
        {label}
      </Button>
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={title}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              Keep it
            </Button>
            <Button variant={tone === "danger" ? "dark" : "primary"} onClick={run} loading={busy} className={tone === "danger" ? "bg-danger! hover:bg-danger/90!" : undefined}>
              {confirmLabel}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-2">
          {body}
          <FormError message={error} />
        </div>
      </Modal>
    </>
  );
}
