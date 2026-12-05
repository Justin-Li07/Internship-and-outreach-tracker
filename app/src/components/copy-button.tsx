"use client";

import { useEffect, useRef, useState } from "react";

export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 1200);
        } catch {}
      }}
      // Small visually, but the ::after extends the tap area to ~40px.
      className={`relative h-7 rounded-full px-2 text-xs font-medium transition after:absolute after:-inset-x-1 after:-inset-y-1.5 ${
        copied
          ? "text-emerald-700 dark:text-emerald-300"
          : "text-muted hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/5 dark:hover:text-white"
      }`}
      aria-label={copied ? "Copied" : `Copy ${value}`}
    >
      <span aria-live="polite">{copied ? "Copied ✓" : "Copy"}</span>
    </button>
  );
}
