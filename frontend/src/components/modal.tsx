"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toApiError } from "@/lib/api";
import { AnimatedIcon, type IconName } from "./animated-icon";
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
  size?: "sm" | "md" | "lg" | "xl";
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
        "glass-raised pop-in m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-visible rounded-[26px] p-0 text-left font-normal whitespace-normal text-ink",
        size === "sm" ? "max-w-md" : size === "lg" ? "max-w-3xl" : size === "xl" ? "max-w-5xl" : "max-w-xl",
      )}
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-5">
            <div>
              <h2 className="font-semiwide text-[1.15rem] font-semibold leading-tight">{title}</h2>
              {description && <p className="mt-1.5 text-sm text-ink-2">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className="ai-trigger -mr-2 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-ink/[0.07] hover:text-ink" aria-label="Close">
              <AnimatedIcon name="x" className="size-[1.1rem]" />
            </button>
          </div>
          <div className="scrollbar-thin overflow-y-auto px-6 pb-5 pt-2">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-6 py-4">{footer}</div>}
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
  icon?: IconName;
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
        icon={icon}
        disabled={disabled}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={title}
        size="sm"
        footer={
          <>
            <Button variant="secondary" icon="undo" onClick={() => setOpen(false)} disabled={busy}>
              Keep it
            </Button>
            <Button variant={tone === "danger" ? "dark" : "primary"} icon={tone === "danger" ? "trash" : "check"} onClick={run} loading={busy} className={tone === "danger" ? "bg-danger! text-white! hover:bg-danger/90!" : undefined}>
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
