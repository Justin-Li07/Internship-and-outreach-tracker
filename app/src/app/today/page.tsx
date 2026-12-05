import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { ContactHeader } from "@/components/contact-card";
import { ListSkeleton } from "@/components/company-list";
import { QuickStatus } from "@/components/quick-status";
import { Empty, SectionTitle, StatusPill } from "@/components/ui";
import { followedUp, snooze } from "@/app/actions";
import { relativeDay } from "@/lib/outreach/dates";
import { getToday, type FollowUpItem } from "@/lib/views";

export const metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <div className="space-y-6">
      <SectionTitle title="Today" sub="Follow-ups due today or overdue, oldest first." />
      <Suspense fallback={<ListSkeleton rows={3} filters={false} />}>
        <Today />
      </Suspense>
    </div>
  );
}

async function Today() {
  const { overdue, dueToday, todayIso } = await getToday();
  if (overdue.length + dueToday.length === 0) {
    return <Empty title="All caught up ✨">No follow-ups due. Check the “To reach out” queue for new people.</Empty>;
  }
  return (
    <div className="space-y-8">
      {overdue.length > 0 && <Group title="Overdue" tone="text-rose-600 dark:text-rose-400" items={overdue} todayIso={todayIso} />}
      {dueToday.length > 0 && <Group title="Due today" tone="text-violet-700 dark:text-violet-300" items={dueToday} todayIso={todayIso} />}
    </div>
  );
}

function Group({ title, tone, items, todayIso }: { title: string; tone: string; items: FollowUpItem[]; todayIso: string }) {
  return (
    <section>
      <h2 className={`mb-3 text-sm font-bold tracking-wide uppercase ${tone}`}>
        {title} · {items.length}
      </h2>
      <ul className="stagger space-y-2.5">
        {items.map(({ record, contact, company }) => (
          <li key={record.contactId} className="card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              {contact ? (
                <ContactHeader contact={contact} company={company} />
              ) : (
                <p className="text-muted text-sm">Contact no longer in scraped data ({record.contactId})</p>
              )}
              <StatusPill status={record.status} className="hidden sm:inline-flex" />
            </div>
            <p className="text-muted mt-3 text-xs">
              Due <span className="font-semibold text-zinc-700 dark:text-zinc-200">{relativeDay(record.nextFollowUp!, todayIso)}</span>
              {record.contactedOn && <> · first contacted {relativeDay(record.contactedOn, todayIso).toLowerCase()}</>}
            </p>
            {record.notes && <p className="mt-2 line-clamp-2 rounded-xl bg-zinc-50 px-3 py-2 text-sm dark:bg-white/5">{record.notes}</p>}
            <div className="mt-3 flex flex-wrap items-start gap-2">
              <ActionButton action={followedUp.bind(null, record.contactId)} variant="primary">
                ✓ Followed up · next in 5d
              </ActionButton>
              <ActionButton action={snooze.bind(null, record.contactId, 2)}>Snooze 2d</ActionButton>
              <QuickStatus contactId={record.contactId} status={record.status} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
