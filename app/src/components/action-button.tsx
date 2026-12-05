"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/app/actions";

/** A button that runs a server action with a pending state and inline error. */
export function ActionButton({
  action,
  children,
  pendingLabel,
  variant = "secondary",
  className = "",
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const styles = {
    primary:
      "bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-sm",
    secondary:
      "border-soft border bg-[var(--card)] hover:border-violet-300 hover:shadow-sm dark:hover:border-violet-500/40",
    ghost: "text-muted hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/5 dark:hover:text-white",
  };
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await action();
            if (!r.ok) setError(r.error);
          })
        }
        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:opacity-60 ${styles[variant]} ${className}`}
      >
        {pending ? (pendingLabel ?? "Saving…") : children}
      </button>
      {error && <span className="mt-1 text-xs text-rose-600">{error}</span>}
    </span>
  );
}
