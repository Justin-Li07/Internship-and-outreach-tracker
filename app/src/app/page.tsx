import { Suspense } from "react";
import { CityGrid, CityGridSkeleton } from "@/components/city-grid";
import { CompanyList, ListSkeleton } from "@/components/company-list";
import { Dashboard, DashboardSkeleton } from "@/components/dashboard";
import { DataBanner } from "@/components/data-banner";
import { RoleGrid, RoleGridSkeleton } from "@/components/roles";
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
        <Suspense fallback={<CityGridSkeleton />}>
          <CityGrid />
        </Suspense>
      </section>

      <section id="roles">
        <SectionTitle title="Roles" sub="Open roles sorted into sections. Tap one to see every company hiring for it." />
        <Suspense fallback={<RoleGridSkeleton />}>
          <RoleGrid />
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
