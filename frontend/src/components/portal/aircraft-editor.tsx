"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { dateTime, plainDate } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { crewRole } from "@/lib/labels";
import type { AircraftDetail, CrewMember, Paged } from "@/lib/types";
import { ConfirmButton } from "../modal";
import { useToast } from "../toast";
import { Badge, ButtonLink, ErrorBlock, LoadingBlock, Notice, PageHeader, PageTitle, Panel } from "../ui";
import { AircraftForm } from "./aircraft-form";

/** Edit page for one aircraft: the form, whether it can be booked, its crew and its upcoming blocks. */
export function AircraftEditor({ id, admin, basePath, crewPath }: { id: string; admin?: boolean; basePath: string; crewPath: string }) {
  const router = useRouter();
  const toast = useToast();
  const detail = useApi<AircraftDetail>(`/api/aircraft/${id}`);
  const crew = useApi<Paged<CrewMember>>("/api/crew-members", { aircraftId: id, pageSize: 50 });
  const a = detail.data;

  if (detail.error) return <ErrorBlock message={detail.error.message} onRetry={detail.reload} />;
  if (!a) return <LoadingBlock lines={12} />;

  return (
    <>
      <PageTitle title={`${a.registrationNo} ${a.model}`} />
      <PageHeader
        back={{ href: basePath, label: "Aircraft" }}
        title={
          <span>
            {a.model} <span className="code text-ink-3">{a.registrationNo}</span>
          </span>
        }
        description={admin ? `Operated by ${a.operatorName}. ${a.completedFlights} completed flights.` : `${a.completedFlights} completed flights on FLYNX.`}
        actions={
          <>
            {a.status === "ACTIVE" && (
              <ButtonLink icon="eye" href={`/fleet/${a.id}`} variant="secondary">
                See the listing
              </ButtonLink>
            )}
            <ConfirmButton
              label="Delete"
              icon="trash"
              size="md"
              title={`Delete ${a.registrationNo}?`}
              body={<p>This removes the aircraft, its crew assignments and its flight data. Aircraft with bookings can&apos;t be deleted; set them to inactive instead.</p>}
              confirmLabel="Delete aircraft"
              onConfirm={async () => {
                await api.del(`/api/aircraft/${a.id}`);
                toast.show(`${a.registrationNo} deleted.`);
                router.push(basePath);
              }}
            />
          </>
        }
      />

      {a.isBookable ? (
        <Notice tone="ok" className="mb-8" title="Open for booking">
          Customers can find and book this aircraft.
        </Notice>
      ) : (
        <Notice tone="warn" className="mb-8" title="Customers can't book this aircraft yet">
          <ul className="list-disc space-y-0.5 pl-4">
            {a.bookabilityIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </Notice>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          <AircraftForm key={a.id} aircraft={a} admin={admin} basePath={basePath} onSaved={() => detail.reload()} />
        </Panel>
        <aside className="space-y-6">
          <Panel
            title="Crew"
            actions={
              <ButtonLink icon="users" href={`${crewPath}?aircraft=${a.id}`} size="sm" variant="secondary">
                Manage crew
              </ButtonLink>
            }
            flush
          >
            {!crew.data ? (
              <LoadingBlock lines={3} className="px-5" />
            ) : crew.data.items.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-2">No crew yet. Add at least one pilot with a valid licence.</p>
            ) : (
              <ul className="divide-y divide-rule/70 text-sm">
                {crew.data.items.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 px-5 py-3">
                    <span>
                      <span className="font-semibold">{c.name}</span>
                      <span className="block text-ink-3">
                        {crewRole[c.role]}
                        {c.licenseExpiry && `, licence to ${plainDate(c.licenseExpiry)}`}
                      </span>
                    </span>
                    {!c.isActive ? (
                      <Badge>Off roster</Badge>
                    ) : (c.role === "PILOT" || c.role === "CO_PILOT") && !c.licenseValid ? (
                      <Badge tone="danger">Licence lapsed</Badge>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Booked time" description="Upcoming windows when this aircraft is taken, including preparation and turnaround." flush>
            {a.blockedWindows.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-2">Nothing booked in the next 90 days.</p>
            ) : (
              <ul className="divide-y divide-rule/70 text-sm">
                {a.blockedWindows.map((w) => (
                  <li key={w.from} className="px-5 py-2.5">
                    {dateTime(w.from)} to {dateTime(w.to)}
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-rule px-5 py-3 text-[0.8125rem]">
              <Link href={`${basePath.replace(/\/aircraft$/, "")}/reservations?aircraft=${a.id}`} className="font-semibold text-blue hover:underline">
                Bookings for this aircraft
              </Link>
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
