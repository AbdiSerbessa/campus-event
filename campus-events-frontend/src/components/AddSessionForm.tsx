"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DEMO_ACTORS, type ActorProfile } from "@/types/event";
import {
  createEventSession,
  getActiveActor,
  getErrorMessage,
  isForbidden,
} from "@/services/eventService";

type AddSessionFormProps = {
  eventId: string;
};

export default function AddSessionForm({ eventId }: AddSessionFormProps) {
  const router = useRouter();
  const [actor, setActor] = useState<ActorProfile>(DEMO_ACTORS[0]);
  const [title, setTitle] = useState("");
  const [room, setRoom] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const syncActor = () => setActor(getActiveActor());
    syncActor();
    window.addEventListener("campus-actor-changed", syncActor);
    window.addEventListener("storage", syncActor);

    return () => {
      window.removeEventListener("campus-actor-changed", syncActor);
      window.removeEventListener("storage", syncActor);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setForbidden(false);
    setSubmitting(true);

    try {
      await createEventSession(eventId, {
        title: title.trim(),
        room: room.trim(),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      });

      setTitle("");
      setRoom("");
      setStartsAt("");
      setEndsAt("");
      router.refresh();
    } catch (err) {
      setForbidden(isForbidden(err));
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="detail-card"
      style={{ marginTop: "1.5rem" }}
    >
      <h3>Add a session</h3>
      <p className="muted">
        Acting as <strong>{actor.label}</strong> on event{" "}
        <code>{eventId}</code>
      </p>

      {error && (
        <p style={{ color: "#b91c1c" }}>
          {forbidden ? `403 Forbidden: ${error}` : error}
        </p>
      )}

      <div>
        <label htmlFor="session-title">Session title</label>
        <input
          id="session-title"
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Hands-on Lab"
        />
      </div>

      <div>
        <label htmlFor="session-room">Room</label>
        <input
          id="session-room"
          type="text"
          required
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          placeholder="Engineering Block, Room 2"
        />
      </div>

      <div>
        <label htmlFor="session-starts">Starts at</label>
        <input
          id="session-starts"
          type="datetime-local"
          required
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
        />
      </div>

      <div>
        <label htmlFor="session-ends">Ends at</label>
        <input
          id="session-ends"
          type="datetime-local"
          required
          min={startsAt || undefined}
          value={endsAt}
          onChange={(e) => setEndsAt(e.target.value)}
        />
      </div>

      <button type="submit" disabled={submitting} className="btn btn-primary">
        {submitting ? "Adding session..." : "Add session"}
      </button>
    </form>
  );
}