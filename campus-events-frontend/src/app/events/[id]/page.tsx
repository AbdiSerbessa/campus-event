import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import type { Event, Session } from "@/types/event";
import {
  getErrorMessage,
  getEventById,
  getEventSessions,
  isForbidden,
  isNotFound,
  type ServerActor,
} from "@/services/eventService";
import ErrorMessage from "@/components/ErrorMessage";
import LiveEventDetails from "@/components/LiveEventDetails";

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

export default async function EventDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await getServerActor();

  let event: Event;
  try {
    event = await getEventById(id, actor);
  } catch (e) {
    if (isNotFound(e)) notFound();
    return (
      <ErrorMessage
        title={isForbidden(e) ? "403 Forbidden" : "Event unavailable"}
        message={getErrorMessage(e)}
      />
    );
  }

  let sessions: Session[] = [];
  let sessionsError: string | null = null;
  try {
    sessions = await getEventSessions(id, actor);
    sessions = [...sessions].sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
    );
  } catch (e) {
    sessionsError = getErrorMessage(e);
  }

  return (
    <>
      <Link href="/events" className="text-link">
        Back to all events
      </Link>

      <LiveEventDetails
        initialEvent={event}
        initialSessions={sessions}
        initialSessionsError={sessionsError}
      />
    </>
  );
}