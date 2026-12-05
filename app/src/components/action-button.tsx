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
  const styles = { primary: "btn-primary", secondary: "btn-secondary", ghost: "btn-ghost" };
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            try {
              const r = await action();
              if (!r.ok) setError(r.error);
            } catch {
              setError("Something went wrong. Try again.");
            }
          })
        }
        className={`btn ${styles[variant]} ${className}`}
      >
        {pending ? (pendingLabel ?? "Saving…") : children}
      </button>
      {error && (
        <span role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </span>
      )}
    </span>
  );
}
