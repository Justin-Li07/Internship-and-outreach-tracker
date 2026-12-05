"use client";

import { useState, useTransition } from "react";
import { syncData } from "@/app/actions";

export function SyncButton() {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);

  return (
    <button
      type="button"
      onClick={() =>
        start(async () => {
          await syncData();
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
      disabled={pending}
      title="Re-read the scraped data files"
      className="border-soft flex h-9 items-center gap-1.5 rounded-full border bg-[var(--card)] px-3.5 text-sm font-medium transition hover:border-violet-300 hover:shadow-sm disabled:opacity-70 dark:hover:border-violet-500/40"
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
      <span>{pending ? "Syncing" : done ? "Synced" : "Sync"}</span>
    </button>
  );
}
