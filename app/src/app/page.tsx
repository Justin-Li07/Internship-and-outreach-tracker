import { Suspense } from "react";
import { CityGrid } from "@/components/city-grid";
import { CompanyList, ListSkeleton } from "@/components/company-list";
import { Dashboard, DashboardSkeleton } from "@/components/dashboard";
import { DataBanner } from "@/components/data-banner";
import { SectionTitle } from "@/components/ui";
import { parseCompanyQuery } from "@/lib/views";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div className="space-y-10">
      <Suspense>
        <DataBanner />
      </Suspense>

      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>

      <section>
        <SectionTitle title="Cities" sub="Companies grouped by where they are. Tap a city to see its companies and contacts." />
        <Suspense fallback={<div className="card h-32 animate-pulse" />}>
          <CityGrid />
        </Suspense>
      </section>

      <section id="companies">
        <SectionTitle title="All companies" />
        <Suspense fallback={<ListSkeleton />}>
          <Companies searchParams={searchParams} />
        </Suspense>
      </section>
    </div>
  );
}

async function Companies({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const query = parseCompanyQuery(await searchParams);
  return <CompanyList query={query} basePath="/" />;
}
