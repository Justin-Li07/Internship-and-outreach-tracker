import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { ContactHeader } from "@/components/contact-card";
import { ListSkeleton } from "@/components/company-list";
import { Chip, Empty, HiringChip, SectionTitle } from "@/components/ui";
import { markContacted } from "@/app/actions";
import { getQueue } from "@/lib/views";

export const metadata = { title: "To reach out" };

const STEP = 25;

export default function QueuePage(props: PageProps<"/queue">) {
  return (
    <div className="space-y-6">
      <SectionTitle
        title="To reach out"
        sub="Not contacted yet, best first: hiring companies → founders, product & growth → verified emails."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Queue {...props} />
      </Suspense>
    </div>
  );
}

async function Queue({ searchParams }: PageProps<"/queue">) {
  const sp = await searchParams;
  const limit = Math.min(1000, Math.max(STEP, Number.parseInt(String(sp.show ?? ""), 10) || STEP));
  const { items, total } = await getQueue(limit);

  if (total === 0) {
    return <Empty title="Queue cleared 🎉">You’ve reached out to everyone. New contacts appear here after a sync.</Empty>;
  }

  return (
    <div className="space-y-3">
      <p className="text-muted text-sm">
        {total} {total === 1 ? "person" : "people"} waiting · “Mark contacted” sets today and a follow-up in 5 days
      </p>
      <ol className="space-y-2.5">
        {items.map(({ contact, company, priorityTitle }, i) => (
          <li key={contact.id} className="card card-hover flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <span className="text-muted hidden w-6 shrink-0 text-right text-sm font-semibold tabular-nums sm:block">{i + 1}</span>
            <div className="min-w-0 flex-1 space-y-2">
              <ContactHeader contact={contact} company={company} />
              <div className="flex flex-wrap gap-1.5 pl-[52px]">
                {company && <HiringChip hiring={company.hiring} />}
                {company?.yc_batch && <Chip>{company.yc_batch}</Chip>}
                {!priorityTitle && !contact.email && <Chip>No email</Chip>}
              </div>
            </div>
            <div className="flex justify-end">
              <ActionButton action={markContacted.bind(null, contact.id)} variant="primary" pendingLabel="Marking…" className="w-full sm:w-auto">
                ✓ Mark contacted
              </ActionButton>
            </div>
          </li>
        ))}
      </ol>
      {items.length < total && (
        <div className="flex justify-center pt-2">
          <Link
            href={`/queue?show=${limit + STEP}`}
            scroll={false}
            className="border-soft rounded-full border bg-[var(--card)] px-5 py-2 text-sm font-semibold transition hover:border-violet-300 hover:shadow-sm"
          >
            Show more ({total - items.length} left)
          </Link>
        </div>
      )}
    </div>
  );
}
