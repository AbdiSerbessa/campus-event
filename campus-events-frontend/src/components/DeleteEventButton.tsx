"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteEvent, getErrorMessage } from "@/services/eventService";

export default function DeleteEventButton({
  eventId,
  eventTitle,
}: {
  eventId: string;
  eventTitle: string;
}) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete "${eventTitle}" (${eventId})? This will also remove its sessions and poster.`,
    );
    if (!confirmed) return;

    setIsDeleting(true);
    setFeedback(null);

    try {
      await deleteEvent(eventId);
      router.push("/events");
      router.refresh();
    } catch (e) {
      setFeedback(getErrorMessage(e));
      setIsDeleting(false);
    }
  }

  return (
    <div style={{ marginTop: "1rem" }}>
      <button
        type="button"
        className="btn btn-outline"
        onClick={handleDelete}
        disabled={isDeleting}
      >
        {isDeleting ? "Deleting event..." : "Delete Event (DELETE /events/:id)"}
      </button>
      {feedback && (
        <p role="alert" style={{ marginTop: "0.5rem" }}>
          {feedback}
        </p>
      )}
    </div>
  );
}