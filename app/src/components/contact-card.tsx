import Link from "next/link";
import type { Company, Contact } from "@/lib/data/schema";
import type { OutreachRecord } from "@/lib/outreach/logic";
import { isPriorityTitle } from "@/lib/outreach/logic";
import { relativeDay } from "@/lib/outreach/dates";
import { markContacted } from "@/app/actions";
import { ActionButton } from "./action-button";
import { OutreachEditor } from "./outreach-editor";
import { Chip, EmailLine, LinkedInLink, StatusPill } from "./ui";

function Avatar({ name }: { name: string | null }) {
  const initials = (name ?? "?")
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-pink-100 to-violet-100 text-sm font-bold text-violet-700 dark:from-pink-500/20 dark:to-violet-500/20 dark:text-violet-200">
      {initials || "?"}
    </div>
  );
}

export function ContactHeader({ contact, company }: { contact: Contact; company?: Company | null }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Avatar name={contact.name} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-0 truncate font-semibold">{contact.name ?? "Unknown name"}</p>
          {isPriorityTitle(contact.title) && <Chip tone="violet">★ Key person</Chip>}
        </div>
        <p className="text-muted truncate text-sm">
          {contact.title ?? "No title"}
          {company && (
            <>
              {" · "}
              <Link href={`/companies/${encodeURIComponent(company.id)}`} className="rounded font-medium text-zinc-700 hover:underline dark:text-zinc-200">
                {company.name}
              </Link>
            </>
          )}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <EmailLine contact={contact} />
          <LinkedInLink url={contact.linkedin_url} />
        </div>
      </div>
    </div>
  );
}

/** Full card with the editor (company page). */
export function ContactCard({ contact, outreach }: { contact: Contact; outreach: OutreachRecord | null }) {
  const status = outreach?.status ?? "not_contacted";
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <ContactHeader contact={contact} />
        <StatusPill status={status} />
      </div>
      {outreach?.nextFollowUp && (
        <p className="text-muted mt-3 text-xs">
          Next follow-up: <span className="font-semibold text-zinc-700 dark:text-zinc-200">{relativeDay(outreach.nextFollowUp)}</span>
          {outreach.contactedOn && <> · contacted {relativeDay(outreach.contactedOn).toLowerCase()}</>}
        </p>
      )}
      <details className="group mt-3" open={status === "not_contacted" ? undefined : true}>
        <summary className="text-muted -ml-1 inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-full pr-3 pl-1 text-sm font-medium transition select-none hover:text-zinc-900 dark:hover:text-white">
          <svg viewBox="0 0 20 20" className="size-4 fill-current transition-transform group-open:rotate-90" aria-hidden>
            <path d="M7 5l6 5-6 5z" />
          </svg>
          {status === "not_contacted" ? "Track outreach" : "Edit outreach"}
        </summary>
        <div className="border-soft mt-2 border-t pt-4">
          <OutreachEditor
            key={outreach?.updatedAt ?? "new"}
            contactId={contact.id}
            value={{
              status,
              contactedOn: outreach?.contactedOn ?? null,
              nextFollowUp: outreach?.nextFollowUp ?? null,
              notes: outreach?.notes ?? "",
            }}
          />
        </div>
      </details>
    </div>
  );
}

/** Compact row (city contacts list). */
export function ContactRow({
  contact,
  company,
  outreach,
}: {
  contact: Contact;
  company: Company;
  outreach: OutreachRecord | null;
}) {
  const status = outreach?.status ?? "not_contacted";
  return (
    <div className="card card-hover flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <ContactHeader contact={contact} company={company} />
      </div>
      <div className="flex items-center justify-between gap-2 pl-[52px] sm:justify-end sm:pl-0">
        <StatusPill status={status} />
        {status === "not_contacted" && (
          <ActionButton action={markContacted.bind(null, contact.id)} variant="primary" pendingLabel="Marking…">
            Mark contacted
          </ActionButton>
        )}
      </div>
    </div>
  );
}
