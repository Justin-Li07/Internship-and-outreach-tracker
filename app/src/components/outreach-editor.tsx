"use client";

import { useId, useState, useTransition } from "react";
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

  const id = useId();

  const save = () =>
    start(async () => {
      try {
        // Empty dates are filled in by the server (contacted today, follow-up +5 days).
        const r = await updateOutreach({ contactId, status, contactedOn, nextFollowUp, notes });
        setMsg(r.ok ? { ok: true, text: "Saved ✓" } : { ok: false, text: r.error });
        if (r.ok) setTimeout(() => setMsg(null), 1500);
      } catch {
        setMsg({ ok: false, text: "Couldn’t save. Try again." });
      }
    });

  const logNote = () =>
    start(async () => {
      try {
        const r = await addNote(contactId, note);
        if (r.ok) setNote("");
        else setMsg({ ok: false, text: r.error });
      } catch {
        setMsg({ ok: false, text: "Couldn’t add the note." });
      }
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
        <label className="min-w-0">
          <span className={label}>Date contacted</span>
          <input type="date" value={contactedOn} onChange={(e) => setContactedOn(e.target.value)} className="field" />
        </label>
        <label className="min-w-0">
          <span className={label}>Next follow-up</span>
          <input type="date" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} className="field" />
        </label>
      </div>
      <label className="block">
        <span className={label}>Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="What you sent, what they said, anything to remember…"
          className="field resize-y"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={!dirty || pending} aria-busy={pending} className="btn btn-primary">
          {pending ? "Saving…" : "Save"}
        </button>
        <span
          role="status"
          className={`text-xs font-medium ${msg?.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
        >
          {msg?.text}
        </span>
        <div className="flex min-w-0 flex-1 basis-full gap-2 sm:basis-auto">
          <label htmlFor={`${id}-log`} className="sr-only">
            Add a note to the outreach log
          </label>
          <input
            id={`${id}-log`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && note.trim() && !pending && logNote()}
            enterKeyHint="send"
            placeholder="Add to log (e.g. “Sent follow-up on LinkedIn”)"
            className="field h-10 min-w-0 flex-1 py-1.5"
          />
          <button type="button" onClick={logNote} disabled={!note.trim() || pending} className="btn btn-secondary shrink-0 px-3.5 font-medium">
            Log
          </button>
        </div>
      </div>
    </div>
  );
}
