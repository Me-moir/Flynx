"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AircraftCard } from "@/components/aircraft-row";
import { ButtonLink, Container, EmptyState, ErrorBlock, FilterSelect, LoadingBlock, PageHeader, PageTitle, Pager, SearchInput, Segmented, Skeleton, cx } from "@/components/ui";
import { useApi } from "@/lib/hooks";
import type { Aircraft, Paged } from "@/lib/types";

export default function FleetPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <LoadingBlock lines={8} />
        </Container>
      }
    >
      <FleetView />
    </Suspense>
  );
}

const categories = [
  { value: "", label: "All" },
  { value: "JET", label: "Jets" },
  { value: "HELICOPTER", label: "Helicopters" },
  { value: "TURBOPROP", label: "Turboprops" },
];

function FleetView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const cat = params.get("cat") ?? "";
  const seats = params.get("seats") ?? "";
  const sort = params.get("sort") ?? "";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? "1") || 1;
  const [search, setSearch] = useState(q);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in changes)) next.delete("page");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  // Apply the search box after a short pause in typing.
  useEffect(() => {
    if (search === q) return;
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (search) next.set("q", search);
      else next.delete("q");
      next.delete("page");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }, 350);
    return () => window.clearTimeout(t);
  }, [search, q, pathname, router]);

  const list = useApi<Paged<Aircraft>>("/api/aircraft", { category: cat, minSeats: seats, sort, search: q, page, pageSize: 12 }, { auth: false });
  const data = list.data ?? list.previous;

  return (
    <Container>
      <PageTitle title="Fleet" />
      <PageHeader
        title="The fleet"
        description="Jets and helicopters you can rent by the hour, each run by a verified operator and crewed by a pilot with a valid licence. The rate is for the whole aircraft, however many seats you fill."
        actions={<ButtonLink icon="plane" href="/search">Plan a charter</ButtonLink>}
      />

      <div className="glass flex flex-wrap items-center gap-3 rounded-3xl p-2.5">
        <Segmented label="Aircraft type" value={cat} onChange={(v) => update({ cat: v })} options={categories} size="sm" />
        <FilterSelect
          label="Minimum seats"
          value={seats}
          onValue={(v) => update({ seats: v })}
          allLabel="Any number of seats"
          options={[4, 6, 8, 10, 12].map((n) => ({ value: String(n), label: `${n}+ seats` }))}
        />
        <FilterSelect
          label="Sort"
          value={sort}
          onValue={(v) => update({ sort: v })}
          allLabel="Lowest hourly rate"
          options={[
            { value: "price_desc", label: "Highest hourly rate" },
            { value: "seats", label: "Most seats" },
            { value: "speed", label: "Fastest" },
          ]}
        />
        <SearchInput value={search} onValue={setSearch} placeholder="Model, tail number, operator or city" className="min-w-[16rem] flex-1 sm:ml-auto sm:max-w-sm" />
      </div>

      {list.error && !data ? (
        <div className="mt-6">
          <ErrorBlock message={list.error.message} onRetry={list.reload} />
        </div>
      ) : !data ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-88 rounded-[26px]" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No aircraft match these filters">Try another type, fewer seats, or clear the search box.</EmptyState>
        </div>
      ) : (
        <div className={cx("mt-6 transition-opacity", list.loading && "opacity-60")}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((a) => (
              <AircraftCard key={a.id} aircraft={a} href={`/fleet/${a.id}`} />
            ))}
          </div>
          <Pager page={data.page} pageSize={data.pageSize} total={data.totalCount} onPage={(p) => update({ page: String(p) })} />
        </div>
      )}
    </Container>
  );
}
