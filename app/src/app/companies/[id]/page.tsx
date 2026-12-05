import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContactCard } from "@/components/contact-card";
import { ListSkeleton } from "@/components/company-list";
import { Chip, Empty, HiringChip, SectionTitle, StatusPill } from "@/components/ui";
import { getCompanyEvents } from "@/lib/db/repo";
import { companyStatus } from "@/lib/outreach/logic";
import { getCompanyDetail } from "@/lib/views";

export default function CompanyPage(props: PageProps<"/companies/[id]">) {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <Company {...props} />
    </Suspense>
  );
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

async function Company({ params }: PageProps<"/companies/[id]">) {
  const id = decodeURIComponent((await params).id);
  const detail = await getCompanyDetail(id);
  if (!detail) notFound();
  const { company, contacts, cities } = detail;
  const events = getCompanyEvents(id);
  const contactNames = new Map(contacts.map(({ contact }) => [contact.id, contact.name ?? "Unknown"]));
  const status = companyStatus(
    contacts.map((c) => c.contact.id),
    new Map(contacts.filter((c) => c.outreach).map((c) => [c.contact.id, c.outreach!])),
  );

  return (
    <div className="space-y-8">
      <Link href="/" className="text-muted text-sm font-medium transition hover:text-zinc-900 dark:hover:text-white">
        ← Companies
      </Link>

      {/* Company info */}
      <header className="card relative overflow-hidden rounded-4xl p-6 sm:p-8">
        <div className="hero-blobs" aria-hidden />
        <div className="relative space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{company?.name ?? "Unknown company"}</h1>
            <StatusPill status={status} className="mt-2" />
          </div>
          {company?.one_liner && <p className="text-muted text-base sm:text-lg">{company.one_liner}</p>}
          <div className="flex flex-wrap gap-2">
            {company?.yc_batch && <Chip tone="violet">YC {company.yc_batch}</Chip>}
            <HiringChip hiring={company?.hiring ?? null} />
            {cities.map((c) => (
              <Link key={c.slug} href={`/cities/${c.slug}`} className="transition hover:opacity-80">
                <Chip>📍 {c.label}</Chip>
              </Link>
            ))}
            {company?.team_size != null && <Chip>👥 {company.team_size} people</Chip>}
          </div>
          {company?.roles_open && company.roles_open.length > 0 && (
            <div>
              <p className="text-muted mb-1.5 text-xs font-semibold tracking-wide uppercase">Open roles</p>
              <div className="flex flex-wrap gap-1.5">
                {company.roles_open.map((r) => (
                  <Chip key={r} tone="green">
                    {r}
                  </Chip>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-4 pt-1 text-sm">
            {company?.website && (
              <a href={company.website} target="_blank" rel="noreferrer" className="font-semibold text-violet-700 hover:underline dark:text-violet-300">
                Website ↗
              </a>
            )}
            {company?.source_url && (
              <a href={company.source_url} target="_blank" rel="noreferrer" className="text-muted hover:underline">
                Source ↗
              </a>
            )}
            {company?.location && <span className="text-muted">Listed as “{company.location}”</span>}
          </div>
        </div>
      </header>

      {/* Contacts */}
      <section>
        <SectionTitle title="Contacts" sub={`${contacts.length} ${contacts.length === 1 ? "person" : "people"}`} />
        {contacts.length === 0 ? (
          <Empty title="No contacts yet">The scrapers haven’t found anyone at this company yet.</Empty>
        ) : (
          <div className="space-y-3">
            {contacts.map(({ contact, outreach }) => (
              <ContactCard key={contact.id} contact={contact} outreach={outreach} />
            ))}
          </div>
        )}
      </section>

      {/* Outreach log */}
      <section>
        <SectionTitle title="Outreach log" />
        {events.length === 0 ? (
          <p className="text-muted text-sm">Nothing logged yet. Status changes and notes show up here.</p>
        ) : (
          <ol className="card divide-y divide-[var(--border)] p-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-start gap-3 px-3 py-3">
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${
                    e.kind === "status_change" ? "bg-glow" : e.kind === "follow_up" ? "bg-sky-400" : "bg-zinc-300 dark:bg-zinc-600"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{contactNames.get(e.contactId) ?? "Unknown"}</span>
                    <span className="text-muted"> · </span>
                    <span className="break-words">{e.body}</span>
                  </p>
                  <p className="text-muted text-xs">{fmt(e.createdAt)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
