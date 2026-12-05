"use client";

import { useState, useTransition } from "react";
import { updateGoal } from "@/app/actions";

/** Click (or tap) the goal number to edit it; saved to the DB. */
export function GoalEditor({ goal }: { goal: number }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(goal));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const cancel = () => {
    setValue(String(goal));
    setEditing(false);
  };

  const save = () => {
    const n = Number.parseInt(value, 10);
    if (!Number.isFinite(n) || n < 1 || n === goal) return cancel();
    start(async () => {
      try {
        const r = await updateGoal(n);
        setError(r.ok ? null : r.error);
        if (r.ok) setEditing(false);
      } catch {
        setError("Couldn’t save the goal.");
      }
    });
  };

  if (editing) {
    return (
      <span className="inline-flex flex-col align-baseline">
        <input
          autoFocus
          type="number"
          min={1}
          max={100000}
          inputMode="numeric"
          enterKeyHint="done"
          value={value}
          disabled={pending}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") cancel();
          }}
          aria-label="Outreach goal (people to reach)"
          aria-invalid={error ? true : undefined}
          className="w-28 rounded-xl border border-violet-300 bg-transparent px-2 text-3xl font-extrabold tabular-nums outline-none focus:ring-4 focus:ring-violet-200 sm:text-4xl dark:border-violet-500/50 dark:focus:ring-violet-500/20"
        />
        {error && (
          <span role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </span>
        )}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setValue(String(goal));
        setError(null);
        setEditing(true);
      }}
      title="Edit goal"
      aria-label={`Goal: ${goal}. Edit goal`}
      className="group inline-flex min-h-10 items-baseline gap-1 rounded-xl px-1 tabular-nums transition hover:bg-violet-50 dark:hover:bg-violet-500/10"
    >
      <span className="text-glow-animated">{goal}</span>
      {/* Always faintly visible so it's discoverable on touch screens. */}
      <svg
        viewBox="0 0 20 20"
        className="size-4 self-center fill-current text-zinc-400 opacity-50 transition group-hover:opacity-100 group-focus-visible:opacity-100"
        aria-hidden
      >
        <path d="M13.6 3.4a2 2 0 0 1 2.9 2.9l-9 9L4 16l.7-3.5z" />
      </svg>
    </button>
  );
}
