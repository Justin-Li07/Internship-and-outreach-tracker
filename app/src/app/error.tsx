"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Friendly fallback when a page fails to render (e.g. a data file can't be read). */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest) : null;

  return (
    <div role="alert" className="card fade-in mx-auto mt-10 max-w-md p-8 text-center sm:p-10">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
        <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <path d="M12 8v5m0 3.5v.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        </svg>
      </div>
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="text-muted mt-1 text-sm">
        This page couldn’t load. Your outreach data is safe. Try again, or hit Sync if the data files just changed.
      </p>
      {digest && <p className="text-muted mt-2 font-mono text-xs">Ref: {digest}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => retry()} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn btn-secondary">
          Back home
        </Link>
      </div>
    </div>
  );
}
