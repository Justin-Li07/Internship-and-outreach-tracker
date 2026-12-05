import Link from "next/link";
import type { ReactNode } from "react";
import type { Contact } from "@/lib/data/schema";
import { STATUS_LABEL, STATUS_STYLE, type Status } from "@/lib/outreach/status";
import { CopyButton } from "./copy-button";

export function StatusPill({ status, className = "" }: { status: Status; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[status]} ${className}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "violet" | "amber" }) {
  const tones = {
    neutral: "bg-zinc-100 text-zinc-600 dark:bg-white/5 dark:text-zinc-300",
    green: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300",
    violet: "bg-violet-50 text-violet-700 ring-1 ring-violet-600/15 dark:bg-violet-500/10 dark:text-violet-300",
    amber: "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function HiringChip({ hiring }: { hiring: boolean | null }) {
  if (hiring === true)
    return (
      <Chip tone="green">
        <span className="size-1.5 rounded-full bg-emerald-500" /> Hiring
      </Chip>
    );
  if (hiring === false) return <Chip>Not hiring</Chip>;
  return null;
}

/** Email with a verified tick or a clear warning badge when the address is guessed. */
export function EmailLine({ contact }: { contact: Contact }) {
  if (!contact.email) return <span className="text-muted text-sm">No email yet</span>;
  return (
    <span className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
      <a href={`mailto:${contact.email}`} className="max-w-full truncate rounded text-sm font-medium hover:underline">
        {contact.email}
      </a>
      <CopyButton value={contact.email} />
      {contact.email_confidence === "verified" && (
        <Chip tone="green">
          <svg viewBox="0 0 20 20" className="size-3 fill-current" aria-hidden>
            <path d="M8 13.6 4.4 10l-1.4 1.4L8 16.4l9-9-1.4-1.4z" />
          </svg>
          Verified
        </Chip>
      )}
      {contact.email_confidence === "guessed" && (
        <span
          title="This address was guessed from a pattern. It may bounce. Verify before sending."
          aria-label="Guessed email: may bounce, verify before sending"
          role="note"
        >
          <Chip tone="amber">
            <svg viewBox="0 0 20 20" className="size-3 fill-current" aria-hidden>
              <path d="M10 2 1 18h18L10 2zm-1 6h2v5H9V8zm0 6h2v2H9v-2z" />
            </svg>
            Guessed email
          </Chip>
        </span>
      )}
    </span>
  );
}

export function LinkedInLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label="LinkedIn profile (opens in new tab)"
      className="relative inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-sky-700 transition after:absolute after:-inset-x-1 after:-inset-y-1.5 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-500/10"
    >
      <svg viewBox="0 0 24 24" className="size-3.5 fill-current" aria-hidden>
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05C20.6 8.65 21 11.2 21 14.5V21h-4v-5.8c0-1.4 0-3.2-1.95-3.2S12.8 13.5 12.8 15.1V21H9z" />
      </svg>
      LinkedIn
    </a>
  );
}

export function SectionTitle({ title, children, sub }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {sub && <p className="text-muted mt-0.5 text-sm">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card fade-in flex flex-col items-center px-6 py-12 text-center">
      <div className="bg-glow mb-4 grid size-11 place-items-center rounded-2xl opacity-90 shadow-sm" aria-hidden>
        <svg viewBox="0 0 24 24" className="size-5 fill-white">
          <path d="M12 2c1 3.5 4.5 5.5 4.5 10a4.5 4.5 0 1 1-9 0c0-2 1-3.2 2-4 0 1.6.8 2.7 2 3-.6-3 0-6.3.5-9z" />
        </svg>
      </div>
      <p className="font-semibold">{title}</p>
      {children && <div className="text-muted mt-1 max-w-sm text-sm">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** "← Back" link with a comfortable tap target. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="text-muted -ml-2 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium transition hover:text-zinc-900 dark:hover:text-white"
    >
      <span aria-hidden>←</span> {children}
    </Link>
  );
}

/** Prev/next links that keep the current filters in the URL. */
export function Pagination({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (pages <= 1) return null;
  const btn = "btn btn-secondary font-medium";
  return (
    <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} className={btn} rel="prev">
          ← Prev
        </Link>
      ) : (
        <span className={`${btn} pointer-events-none opacity-40`} aria-disabled="true">
          ← Prev
        </span>
      )}
      <span className="text-muted text-sm tabular-nums" aria-current="page">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={btn} rel="next">
          Next →
        </Link>
      ) : (
        <span className={`${btn} pointer-events-none opacity-40`} aria-disabled="true">
          Next →
        </span>
      )}
    </nav>
  );
}

/** Build a URL from base + params, dropping empty/default values. */
export function withParams(base: string, params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === "all" || (k === "page" && v === 1)) continue;
    sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}
