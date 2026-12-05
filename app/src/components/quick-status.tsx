"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setStatus } from "@/app/actions";
import { STATUS_LABEL, STATUSES, type Status } from "@/lib/outreach/status";

/** Inline status dropdown that saves on change. */
export function QuickStatus({ contactId, status }: { contactId: string; status: Status }) {
  const [pending, start] = useTransition();
  const [shown, setShown] = useOptimistic(status);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <select
        value={shown}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Status;
          start(async () => {
            setShown(next);
            setError(null);
            try {
              const r = await setStatus(contactId, next);
              if (!r.ok) setError(r.error);
            } catch {
              setError("Couldn’t save.");
            }
          });
        }}
        aria-label="Change status"
        className="field h-10 w-auto cursor-pointer py-1.5"
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </span>
      )}
    </span>
  );
}
