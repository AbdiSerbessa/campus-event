"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Event, Session } from "@/types/event";
import { useEventsSocket } from "@/hooks/useEventsSocket";
import { formatDateTime, formatTime } from "@/lib/format";
import { ClockIcon, DoorIcon, PinIcon, TagIcon } from "@/components/Icons";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";
import DeleteEventButton from "@/components/DeleteEventButton";
import AddSessionForm from "@/components/AddSessionForm";
import EventAuthorizationTester from "@/components/EventAuthorizationTester";

export default function LiveEventDetails({
  initialEvent,
  initialSessions,
  initialSessionsError,
}: {
  initialEvent: Event;
  initialSessions: Session[];
  initialSessionsError: string | null;
}) {
  const router = useRouter();
  const [event, setEvent] = useState<Event>(initialEvent);
  const [sessions, setSessions] = useState<Session[]>(initialSessions);

  useEventsSocket({
    onEventUpdated: (raw) => {
      const updated = raw as Event;
      if (updated.id === event.id) {
        setEvent((prev) => ({ ...prev, ...updated }));
      }
    },
    onEventDeleted: ({ id }) => {
      if (id === event.id) {
        router.push("/events");
      }
    },
    onSessionCreated: ({ eventId, session }) => {
      if (eventId !== event.id) return;
      const created = session as Session;
      setSessions((prev) => {
        if (prev.some((s) => s.id === created.id)) return prev;
        return [...prev, created].sort(
          (a, b) =>
            new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
        );
      });
    },
    onSessionUpdated: ({ eventId, session }) => {
      if (eventId !== event.id) return;
      const updated = session as Session;
      setSessions((prev) =>
        prev
          .map((s) => (s.id === updated.id ? { ...s, ...updated } : s))
          .sort(
            (a, b) =>
              new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
          ),
      );
    },
  });

  return (
    <>
      <article className="detail-card">
        <StatusBadge isPublished={event.isPublished} />
        <h1>{event.title}</h1>
        <ul className="meta-list">
          <li><PinIcon /> {event.location}</li>
          <li><ClockIcon /> {formatDateTime(event.eventDate)}</li>
          <li><TagIcon /> {event.category}</li>
        </ul>
        <p className="detail-desc">{event.description}</p>
        <DeleteEventButton eventId={event.id} eventTitle={event.title} />
      </article>

      <EventAuthorizationTester event={event} sessions={sessions} />

      <section aria-labelledby="sessions-heading">
        <h2 id="sessions-heading">Sessions</h2>

        {initialSessionsError ? (
          <p>{initialSessionsError}</p>
        ) : sessions.length === 0 ? (
          <EmptyState message="No sessions have been scheduled for this event yet." />
        ) : (
          <ul className="session-list">
            {sessions.map((session) => (
              <li key={session.id} className="session-item">
                <div>
                  <h3>{session.title}</h3>
                  <p className="meta-inline">
                    <span><ClockIcon /> {formatTime(session.startsAt)} to {formatTime(session.endsAt)}</span>
                    <span><DoorIcon /> {session.room}</span>
                  </p>
                </div>
                <Link
                  className="btn btn-outline"
                  href={`/events/${event.id}/sessions/${session.id}`}
                >
                  View session
                </Link>
              </li>
            ))}
          </ul>
        )}

        <AddSessionForm eventId={event.id} />
      </section>
    </>
  );
}