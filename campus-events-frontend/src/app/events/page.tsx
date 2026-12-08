import { Suspense } from "react";
import { cookies } from "next/headers";
import type { EventQuery, PaginatedEvents } from "@/types/event";
import {
  getErrorMessage,
  getEvents,
  type ServerActor,
} from "@/services/eventService";
import ErrorMessage from "@/components/ErrorMessage";
import EventFilters from "@/components/EventFilters";
import LiveEventsExplorer from "@/components/LiveEventsExplorer";
import Pagination from "@/components/Pagination";

async function getServerActor(): Promise<ServerActor | undefined> {
  const cookieStore = await cookies();
  const raw = cookieStore.get("campus_actor")?.value;
  if (!raw) return undefined;

  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<ServerActor>;
    if (
      typeof parsed.userId === "string" &&
      parsed.userId.trim() !== "" &&
      (parsed.role === "STUDENT" ||
        parsed.role === "ORGANIZER" ||
        parsed.role === "ADMIN")
    ) {
      return { userId: parsed.userId, role: parsed.role };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function EventsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;

  const filterParams = {
    category: first(sp.category),
    location: first(sp.location),
    isPublished: first(sp.isPublished),
    sortBy: first(sp.sortBy),
    order: first(sp.order),
    limit: first(sp.limit),
  };
  const query: EventQuery = { ...filterParams, page: first(sp.page) };

  let data: PaginatedEvents | null = null;
  let error: string | null = null;

  try {
    const actor = await getServerActor();
    data = await getEvents(query, actor);
  } catch (e) {
    error = getErrorMessage(e);
  }

  return (
    <>
      <h1>All events</h1>

      <Suspense fallback={null}>
        <EventFilters />
      </Suspense>

      {error || !data ? (
        <ErrorMessage
          title="Events are unavailable"
          message={error ?? "No data was returned."}
        />
      ) : (
        <>
          <LiveEventsExplorer initialEvents={data.items} />
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            params={filterParams}
          />
        </>
      )}
    </>
  );
}