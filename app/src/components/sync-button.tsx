"use client";

import { useState, useTransition } from "react";
import { syncData } from "@/app/actions";

export function SyncButton() {
  const [pending, start] = useTransition();
  const [state, setState] = useState<"idle" | "done" | "error">("idle");

  return (
    <button
      type="button"
      onClick={() =>
        start(async () => {
          let ok = false;
          try {
            ok = (await syncData()).ok;
          } catch {}
          setState(ok ? "done" : "error");
          setTimeout(() => setState("idle"), ok ? 1500 : 3000);
        })
      }
      disabled={pending}
      aria-busy={pending}
      title={state === "error" ? "Sync failed. Check the data files and try again." : "Re-read the scraped data files"}
      className="btn btn-secondary px-3.5 font-medium"
    >
      <svg
        viewBox="0 0 24 24"
        className={`size-4 fill-none stroke-current ${pending ? "animate-spin" : ""}`}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5" />
      </svg>
      <span aria-live="polite" className={state === "error" ? "text-rose-600 dark:text-rose-400" : ""}>
        {pending ? "Syncing" : state === "done" ? "Synced" : state === "error" ? "Failed" : "Sync"}
      </span>
    </button>
  );
}
