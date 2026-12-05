import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CompanyList, ListSkeleton } from "@/components/company-list";
import { ChipRow, FilterChip, InternToggle, ROLE_ACCENT, mergeHref } from "@/components/roles";
import { BackLink } from "@/components/ui";
import { categoryMeta, type RoleCategoryId } from "@/lib/data/roles";
import { getCity, getRoleSections, parseCompanyQuery } from "@/lib/views";

/** One role section (e.g. Engineering): sub-section tabs + companies hiring for it. */
export default function RolePage(props: PageProps<"/roles/[category]">) {
  return (
    <Suspense fallback={<RoleSkeleton />}>
      <Role {...props} />
    </Suspense>
  );
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Role({ params, searchParams }: PageProps<"/roles/[category]">) {
  const { category } = await params;
  const meta = categoryMeta(category);
  if (!meta) notFound();
  const sp = await searchParams;
  const query = parseCompanyQuery(sp);
  const hasSubs = meta.subs.length > 1;
  const sub = hasSubs ? (meta.subs.find((s) => s.id === first(sp.sub))?.id ?? "") : "";
  const fixedRole = sub ? `${meta.id}:${sub}` : meta.id;
  const base = `/roles/${meta.id}`;

  const [{ sections }, city] = await Promise.all([
    getRoleSections(query.city || undefined),
    query.city ? getCity(query.city) : Promise.resolve(null),
  ]);
  const section = sections.find((s) => s.id === meta.id);
  const accent = ROLE_ACCENT[meta.id as RoleCategoryId] ?? ROLE_ACCENT.other;
  const href = (patch: Record<string, string | undefined>) => mergeHref(base, sp, patch);

  return (
    <div className="space-y-6">
      <title>{`${meta.label} roles · InternSync`}</title>
      <BackLink href="/#roles">All role sections</BackLink>

      <header className="card rise relative overflow-hidden rounded-4xl p-6 sm:p-8">
        <div className="hero-blobs" aria-hidden />
        <div className="relative">
          <p className="text-muted text-sm font-medium">
            Role section{city && <> · in {city.city.label}</>}
          </p>
          <h1 className="mt-1 flex items-center gap-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            <span
              className={`grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-2xl sm:size-14 sm:text-3xl ${accent.tile}`}
              aria-hidden
            >
              {meta.emoji}
            </span>
            <span className="min-w-0 break-words">{meta.label}</span>
          </h1>
          {section && (
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Num n={section.companies} label={section.companies === 1 ? "company" : "companies"} />
              <Num n={section.roles} label={section.roles === 1 ? "open role" : "open roles"} />
              <Num n={section.interns} label={section.interns === 1 ? "internship" : "internships"} />
            </div>
          )}
          {city && (
            <Link
              href={href({ city: undefined })}
              className="text-muted mt-3 inline-flex min-h-10 items-center rounded text-sm font-medium hover:text-zinc-900 hover:underline dark:hover:text-white"
            >
              Show all cities →
            </Link>
          )}
        </div>
      </header>

      {/* Sub-sections + Internships only */}
      <ChipRow label={`${meta.label} sub-sections`}>
        {hasSubs && (
          <>
            <FilterChip href={href({ sub: undefined })} active={!sub} count={section?.companies}>
              All
            </FilterChip>
            {(section?.subs ?? meta.subs.map((s) => ({ ...s, companies: 0, roles: 0 }))).map((s) => (
              <FilterChip
                key={s.id}
                href={href({ sub: s.id })}
                active={sub === s.id}
                count={s.companies}
                dim={s.companies === 0}
              >
                {s.label}
              </FilterChip>
            ))}
          </>
        )}
        <InternToggle href={href({ intern: query.intern ? undefined : "1" })} on={query.intern} count={section?.interns} />
      </ChipRow>

      {/* Other sections, keeping city + internship filters */}
      <nav aria-label="Other role sections" className="text-muted flex flex-wrap items-center gap-x-1 gap-y-0 text-sm">
        <span className="mr-1">Jump to:</span>
        {sections
          .filter((s) => s.id !== meta.id && s.companies > 0)
          .map((s) => (
            <Link
              key={s.id}
              href={mergeHref(`/roles/${s.id}`, sp, { sub: undefined })}
              className="inline-flex min-h-10 items-center gap-1 rounded-full px-2 font-medium transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <span aria-hidden>{s.emoji}</span>
              {s.label}
            </Link>
          ))}
      </nav>

      <CompanyList
        query={query}
        basePath={base}
        fixedRole={fixedRole}
        roleControls={false}
        extraParams={{ sub: sub || undefined }}
      />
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

function RoleSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading role section">
      <div className="h-10" />
      <div className="card h-40 animate-pulse rounded-4xl" />
      <div className="card h-10 w-80 max-w-full animate-pulse rounded-full" />
      <ListSkeleton />
    </div>
  );
}
