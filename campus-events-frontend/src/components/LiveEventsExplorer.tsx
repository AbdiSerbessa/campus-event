"use client";

import { useState } from "react";
import type { Event } from "@/types/event";
import { useEventsSocket } from "@/hooks/useEventsSocket";
import EventsExplorer from "@/components/EventsExplorer";

export default function LiveEventsExplorer({
  initialEvents,
}: {
  initialEvents: Event[];
}) {
  const [events, setEvents] = useState<Event[]>(initialEvents);

  useEventsSocket({
    onEventCreated: (raw) => {
      const created = raw as Event;
      setEvents((prev) => {
        if (prev.some((item) => item.id === created.id)) return prev;
        return [created, ...prev];
      });
    },
    onEventUpdated: (raw) => {
      const updated = raw as Event;
      setEvents((prev) =>
        prev.map((item) =>
          item.id === updated.id ? { ...item, ...updated } : item,
        ),
      );
    },
    onEventDeleted: ({ id }) => {
      setEvents((prev) => prev.filter((item) => item.id !== id));
    },
  });

  return <EventsExplorer events={events} />;
}