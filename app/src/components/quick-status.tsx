"use client";

import { useTransition } from "react";
import { setStatus } from "@/app/actions";
import { STATUS_LABEL, STATUSES, type Status } from "@/lib/outreach/status";

/** Inline status dropdown that saves on change. */
export function QuickStatus({ contactId, status }: { contactId: string; status: Status }) {
  const [pending, start] = useTransition();
  return (
    <select
      value={status}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        start(async () => {
          await setStatus(contactId, next);
        });
      }}
      aria-label="Change status"
      className="field h-9 w-auto cursor-pointer py-1.5 disabled:opacity-60"
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_LABEL[s]}
        </option>
      ))}
    </select>
  );
}
