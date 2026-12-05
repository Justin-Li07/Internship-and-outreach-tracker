import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CompanyList, ListSkeleton } from "@/components/company-list";
import { ContactRow } from "@/components/contact-card";
import { CityContactFilters } from "@/components/city-contact-filters";
import { ChipRow, FilterChip, RoleSectionBar, mergeHref } from "@/components/roles";
import { BackLink, Empty, Pagination, withParams } from "@/components/ui";
import { isStatus } from "@/lib/outreach/status";
import { categoryMeta } from "@/lib/data/roles";
import { getCity, getCityContacts, getRoleSections, parseCompanyQuery } from "@/lib/views";

export default function CityPage(props: PageProps<"/cities/[slug]">) {
  return (
    <Suspense fallback={<CitySkeleton />}>
      <City {...props} />
    </Suspense>
  );
}

async function City({ params, searchParams }: PageProps<"/cities/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const summary = await getCity(slug);
  if (!summary) notFound();

  const tab = sp.tab === "contacts" ? "contacts" : "companies";
  const base = `/cities/${slug}`;

  return (
    <div className="space-y-6">
      <title>{`${summary.city.label} · InternSync`}</title>
      <BackLink href="/">All cities</BackLink>

      <header className="card rise relative overflow-hidden rounded-4xl p-6 sm:p-8">
        <div className="hero-blobs" aria-hidden />
        <div className="relative">
          <p className="text-muted text-sm font-medium">City</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
            <span aria-hidden>{summary.city.slug === "remote" ? "🌎 " : "📍 "}</span>
            {summary.city.label}
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Num n={summary.count} label={summary.count === 1 ? "company" : "companies"} />
            <Num n={summary.hiring} label="hiring" />
            <Num n={summary.contacts} label={summary.contacts === 1 ? "contact" : "contacts"} />
            <Num n={summary.contacted} label="reached" />
          </div>
        </div>
      </header>

      {/* Tabs: Companies | Contacts */}
      <nav className="border-soft inline-flex rounded-full border bg-[var(--card)] p-1" aria-label="City sections">
        {(
          [
            ["companies", `Companies · ${summary.count}`],
            ["contacts", `Contacts · ${summary.contacts}`],
          ] as const
        ).map(([key, label]) => (
          <Link
            key={key}
            href={key === "companies" ? base : `${base}?tab=contacts`}
            scroll={false}
            aria-current={tab === key ? "page" : undefined}
            className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition ${
              tab === key
                ? "bg-zinc-900 text-white shadow-sm dark:bg-white dark:text-zinc-900"
                : "text-muted hover:text-zinc-900 dark:hover:text-white"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {tab === "companies" ? (
        <Companies slug={slug} sp={sp} base={base} />
      ) : (
        <Contacts slug={slug} sp={sp} base={base} />
      )}
    </div>
  );
}

/** Companies tab: role section → sub-section chips above the city's company list. */
async function Companies({
  slug,
  sp,
  base,
}: {
  slug: string;
  sp: Record<string, string | string[] | undefined>;
  base: string;
}) {
  const query = parseCompanyQuery(sp);
  const { sections, totalInterns } = await getRoleSections(slug);
  return (
    <div className="space-y-4">
      <RoleSectionBar
        sections={sections}
        role={query.role}
        intern={query.intern}
        internCount={totalInterns}
        href={(patch) => mergeHref(base, sp, patch)}
      />
      <CompanyList query={query} basePath={base} fixedCity={slug} roleControls={false} />
    </div>
  );
}

function CitySkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading city">
      <div className="h-10" />
      <div className="card h-40 animate-pulse rounded-4xl" />
      <div className="card h-12 w-64 animate-pulse rounded-full" />
      <ListSkeleton />
    </div>
  );
}

function Num({ n, label }: { n: number; label: string }) {
  return (
    <span>
      <span className="font-bold tabular-nums">{n}</span> <span className="text-muted">{label}</span>
    </span>
  );
}

async function Contacts({
  slug,
  sp,
  base,
}: {
  slug: string;
  sp: Record<string, string | string[] | undefined>;
  base: string;
}) {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const status = first(sp.status);
  const opts = {
    q: first(sp.q).trim().slice(0, 100),
    status: isStatus(status) ? status : ("all" as const),
    page: Math.max(1, Number.parseInt(first(sp.page), 10) || 1),
    role: first(sp.role),
  };
  const { rows, total, page, pages, roleFacets } = await getCityContacts(slug, opts);
  const roleCat = opts.role.split(":")[0];
  const visibleFacets = roleFacets.filter((f) => f.count > 0 || f.id === roleCat);
  const href = (role?: string) => mergeHref(base, { ...sp, tab: "contacts" }, { role });

  return (
    <div className="space-y-4">
      <CityContactFilters />
      {visibleFacets.length > 0 && (
        <ChipRow label="Contacts by role">
          <FilterChip href={href()} active={!opts.role}>
            All roles
          </FilterChip>
          {visibleFacets.map((f) => (
            <FilterChip key={f.id} href={href(f.id)} active={roleCat === f.id} count={f.count}>
              <span aria-hidden>{categoryMeta(f.id)?.emoji}</span>
              {f.label}
            </FilterChip>
          ))}
        </ChipRow>
      )}
      <p className="text-muted text-sm" aria-live="polite">
        {total} contact{total === 1 ? "" : "s"}
      </p>
      {rows.length === 0 ? (
        opts.q || opts.status !== "all" || opts.role ? (
          <Empty title="No contacts match">Try a different search, status or role.</Empty>
        ) : (
          <Empty title="No contacts here yet">
            Contacts show up once the scrapers find people at companies in this city.
          </Empty>
        )
      ) : (
        <ul className="stagger space-y-2.5">
          {rows.map((r) => (
            <li key={r.contact.id}>
              <ContactRow {...r} />
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        pages={pages}
        href={(p) => withParams(base, { tab: "contacts", q: opts.q, status: opts.status, role: opts.role, page: p })}
      />
    </div>
  );
}
