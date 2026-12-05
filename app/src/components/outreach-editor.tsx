"use client";

import { useState, useTransition } from "react";
import { addNote, updateOutreach } from "@/app/actions";
import { STATUS_LABEL, STATUSES, type Status } from "@/lib/outreach/status";

export interface EditorValue {
  status: Status;
  contactedOn: string | null;
  nextFollowUp: string | null;
  notes: string;
}

/** Edit one contact's status, dates and notes. */
export function OutreachEditor({ contactId, value }: { contactId: string; value: EditorValue }) {
  const [status, setStatus] = useState<Status>(value.status);
  const [contactedOn, setContactedOn] = useState(value.contactedOn ?? "");
  const [nextFollowUp, setNextFollowUp] = useState(value.nextFollowUp ?? "");
  const [notes, setNotes] = useState(value.notes);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty =
    status !== value.status ||
    contactedOn !== (value.contactedOn ?? "") ||
    nextFollowUp !== (value.nextFollowUp ?? "") ||
    notes !== value.notes;

  const save = () =>
    start(async () => {
      // Empty dates are filled in by the server (contacted today, follow-up +5 days).
      const r = await updateOutreach({ contactId, status, contactedOn, nextFollowUp, notes });
      setMsg(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: r.error });
      if (r.ok) setTimeout(() => setMsg(null), 1500);
    });

  const logNote = () =>
    start(async () => {
      const r = await addNote(contactId, note);
      if (r.ok) setNote("");
      else setMsg({ ok: false, text: r.error });
    });

  const label = "text-muted mb-1 block text-xs font-semibold";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label>
          <span className={label}>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className="field cursor-pointer">
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={label}>Date contacted</span>
          <input type="date" value={contactedOn} onChange={(e) => setContactedOn(e.target.value)} className="field" />
        </label>
        <label>
          <span className={label}>Next follow-up</span>
          <input type="date" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} className="field" />
        </label>
      </div>
      <label className="block">
        <span className={label}>Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="What you sent, what they said, anything to remember…"
          className="field resize-y"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || pending}
          className="h-9 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {msg && <span className={`text-xs font-medium ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</span>}
        <div className="flex min-w-0 flex-1 basis-full gap-2 sm:basis-auto">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && note.trim() && logNote()}
            placeholder="Add to log (e.g. “Sent follow-up on LinkedIn”)"
            className="field h-9 min-w-0 flex-1 py-1.5"
          />
          <button
            type="button"
            onClick={logNote}
            disabled={!note.trim() || pending}
            className="border-soft h-9 shrink-0 rounded-full border px-3 text-sm font-medium transition hover:border-violet-300 disabled:opacity-40"
          >
            Log
          </button>
        </div>
      </div>
    </div>
  );
}
