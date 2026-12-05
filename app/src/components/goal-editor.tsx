"use client";

import { useState, useTransition } from "react";
import { updateGoal } from "@/app/actions";

/** Click the goal number to edit it; saved to the DB. */
export function GoalEditor({ goal }: { goal: number }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(goal));
  const [pending, start] = useTransition();

  const save = () => {
    const n = Number.parseInt(value, 10);
    if (!Number.isFinite(n) || n < 1 || n === goal) {
      setValue(String(goal));
      setEditing(false);
      return;
    }
    start(async () => {
      await updateGoal(n);
      setEditing(false);
    });
  };

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        min={1}
        inputMode="numeric"
        value={value}
        disabled={pending}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") {
            setValue(String(goal));
            setEditing(false);
          }
        }}
        aria-label="Outreach goal"
        className="w-24 rounded-xl border border-violet-300 bg-transparent px-2 text-3xl font-extrabold tabular-nums outline-none focus:ring-4 focus:ring-violet-200 sm:text-4xl dark:border-violet-500/50 dark:focus:ring-violet-500/20"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setValue(String(goal));
        setEditing(true);
      }}
      title="Edit goal"
      className="group inline-flex items-baseline gap-1 rounded-xl tabular-nums transition hover:bg-violet-50 dark:hover:bg-violet-500/10"
    >
      <span className="text-glow">{goal}</span>
      <svg viewBox="0 0 20 20" className="size-4 self-center fill-current text-zinc-400 opacity-0 transition group-hover:opacity-100" aria-hidden>
        <path d="M13.6 3.4a2 2 0 0 1 2.9 2.9l-9 9L4 16l.7-3.5z" />
      </svg>
    </button>
  );
}
