"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ApiError,
  getErrorMessage,
  updateEvent,
  updateEventSession,
  uploadEventPoster,
} from "@/services/eventService";
import type { Event, Session } from "@/types/event";

interface EventAuthorizationTesterProps {
  event: Event;
  sessions: Session[];
}

interface ActionResult {
  status: number | "NETWORK";
  message: string;
  ok: boolean;
}

export default function EventAuthorizationTester({
  event,
  sessions,
}: EventAuthorizationTesterProps) {
  const router = useRouter();

  const [title, setTitle] = useState(event.title);
  const [location, setLocation] = useState(event.location);
  const [isPublished, setIsPublished] = useState(event.isPublished);
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventResult, setEventResult] = useState<ActionResult | null>(null);

  const defaultSessionId = sessions[0]?.id ?? "ses-201";
  const [selectedSessionId, setSelectedSessionId] = useState(defaultSessionId);
  const initialSession = sessions.find((s) => s.id === defaultSessionId);

  const [sessionTitle, setSessionTitle] = useState(initialSession?.title ?? "");
  const [sessionRoom, setSessionRoom] = useState(initialSession?.room ?? "");
  const [savingSession, setSavingSession] = useState(false);
  const [sessionResult, setSessionResult] = useState<ActionResult | null>(null);

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [posterResult, setPosterResult] = useState<ActionResult | null>(null);

  const [burstRunning, setBurstRunning] = useState(false);
  const [burstResult, setBurstResult] = useState<ActionResult | null>(null);

  useEffect(() => {
    setTitle(event.title);
    setLocation(event.location);
    setIsPublished(event.isPublished);
  }, [event.id, event.title, event.location, event.isPublished]);

  useEffect(() => {
    const nextDefaultId = sessions[0]?.id ?? "ses-201";
    setSelectedSessionId(nextDefaultId);
    const found = sessions.find((s) => s.id === nextDefaultId);
    setSessionTitle(found?.title ?? "");
    setSessionRoom(found?.room ?? "");
  }, [event.id, sessions]);

  function handleSelectSession(nextId: string) {
    setSelectedSessionId(nextId);
    const found = sessions.find((s) => s.id === nextId);
    if (found) {
      setSessionTitle(found.title);
      setSessionRoom(found.room);
    }
    setSessionResult(null);
  }

  function formatApiFailure(err: unknown, fallback: string): ActionResult {
    if (err instanceof ApiError) {
      return {
        status: err.status === 0 ? "NETWORK" : err.status,
        message: err.message || fallback,
        ok: false,
      };
    }
    return {
      status: "NETWORK",
      message: getErrorMessage(err),
      ok: false,
    };
  }

  async function handleEventPatch(e: React.FormEvent) {
    e.preventDefault();
    setSavingEvent(true);
    setEventResult(null);

    try {
      const updated = await updateEvent(event.id, {
        title: title.trim(),
        location: location.trim(),
        isPublished,
      });
      setTitle(updated.title);
      setLocation(updated.location);
      setIsPublished(updated.isPublished);
      setEventResult({
        status: 200,
        message: `Updated event "${updated.title}"`,
        ok: true,
      });
      router.refresh();
    } catch (err) {
      setEventResult(formatApiFailure(err, "Event update failed"));
    } finally {
      setSavingEvent(false);
    }
  }

  async function handleSessionPatch(e: React.FormEvent) {
    e.preventDefault();
    const targetSessionId = selectedSessionId.trim();
    if (!targetSessionId) return;

    setSavingSession(true);
    setSessionResult(null);

    const payload: { title?: string; room?: string } = {};
    if (sessionTitle.trim()) payload.title = sessionTitle.trim();
    if (sessionRoom.trim()) payload.room = sessionRoom.trim();

    try {
      const updated = await updateEventSession(
        event.id,
        targetSessionId,
        payload,
      );
      setSessionTitle(updated.title);
      setSessionRoom(updated.room);
      setSessionResult({
        status: 200,
        message: `Updated session "${updated.title}"`,
        ok: true,
      });
      router.refresh();
    } catch (err) {
      setSessionResult(formatApiFailure(err, "Session update failed"));
    } finally {
      setSavingSession(false);
    }
  }

  async function handlePosterUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!posterFile) return;

    setUploadingPoster(true);
    setPosterResult(null);

    try {
      const res = await uploadEventPoster(event.id, posterFile);
      setPosterResult({
        status: 201,
        message: `Uploaded poster "${res.posterFile}"`,
        ok: true,
      });
      router.refresh();
    } catch (err) {
      setPosterResult(formatApiFailure(err, "Poster upload failed"));
    } finally {
      setUploadingPoster(false);
    }
  }

  async function handleRateLimitBurst() {
    setBurstRunning(true);
    setBurstResult(null);

    let okCount = 0;
    let hit429 = false;
    let finalStatus: number | "NETWORK" = 200;
    let finalMessage = "";

    for (let i = 1; i <= 35; i++) {
      try {
        await updateEvent(event.id, { location: location.trim() });
        okCount++;
      } catch (err) {
        const failure = formatApiFailure(err, "Request failed");
        finalStatus = failure.status;
        finalMessage = failure.message;
        if (failure.status === 429) {
          hit429 = true;
        }
        break;
      }
    }

    if (hit429) {
      setBurstResult({
        status: 429,
        message: `Rate limit triggered after ${okCount} successful requests (${finalMessage})`,
        ok: true,
      });
    } else if (finalStatus !== 200) {
      setBurstResult({
        status: finalStatus,
        message: `Stopped at request #${okCount + 1}: ${finalMessage}`, ok: false, }); } else { setBurstResult({ status: 200, message: `All ${okCount} requests succeeded without hitting 429`,
        ok: false,
      });
    }

    setBurstRunning(false);
  }

  const ownerId = event.organizerId ?? event.ownerId ?? "unknown";

  return (
    <section
      aria-label="Authorization PATCH Tester"
      className="form-card"
      style={{ marginTop: "1.5rem" }}
    >
      <h3>
        PATCH Authorization Controls (Event Owner: <code>{ownerId}</code>)
      </h3>
      <p className="muted">
        Switch the top-right actor role/ID and submit to verify <code>200</code>{" "}
        (allowed), <code>403</code> (student role forbidden), or{" "}
        <code>404</code> (non-owner organizer, hidden resource, or mismatched
        session event ID).
      </p>

      <form onSubmit={handleEventPatch} style={{ marginBottom: "1.5rem" }}>
        <h4>Update Event (PATCH /events/{event.id})</h4>
        <div className="field">
          <label htmlFor="patch-event-title">Title</label>
          <input
            id="patch-event-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="patch-event-location">Location</label>
          <input
            id="patch-event-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        <div className="field">
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            Published
          </label>
        </div>

        <button type="submit" className="btn btn-primary" disabled={savingEvent}>
          {savingEvent ? "Saving..." : "PATCH Event"}
        </button>

        {eventResult && (
          <div
            role="status"
            className={`notice ${eventResult.ok ? "notice-success" : "notice-error"}`} style={{ marginTop: "0.75rem" }} > <strong>[{eventResult.status}]</strong> {eventResult.message} </div> )} </form>  <form onSubmit={handleSessionPatch} style={{ marginBottom: "1.5rem" }}> <h4>Update Session (PATCH /events/{event.id}/sessions/:sessionId)</h4> <div className="field"> <label htmlFor="patch-session-id"> Session ID (choose one or type <code>ses-203</code> on{" "} <code>evt-101</code> to test cross-event 404) </label> <input id="patch-session-id" list="event-session-options" type="text" value={selectedSessionId} onChange={(e) => handleSelectSession(e.target.value)} /> <datalist id="event-session-options"> {sessions.map((s) => ( <option key={s.id} value={s.id}> {s.title} ({s.room}) </option> ))} </datalist> </div>  <div className="field"> <label htmlFor="patch-session-title">Session Title</label> <input id="patch-session-title" type="text" value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} /> </div>  <div className="field"> <label htmlFor="patch-session-room">Room</label> <input id="patch-session-room" type="text" value={sessionRoom} onChange={(e) => setSessionRoom(e.target.value)} /> </div>  <button type="submit" className="btn btn-primary" disabled={savingSession} > {savingSession ? "Saving..." : "PATCH Session"} </button>  {sessionResult && ( <div role="status" className={`notice ${sessionResult.ok ? "notice-success" : "notice-error"}`}
            style={{ marginTop: "0.75rem" }}
          >
            <strong>[{sessionResult.status}]</strong> {sessionResult.message}
          </div>
        )}
      </form>

      <form onSubmit={handlePosterUpload} style={{ marginBottom: "1.5rem" }}>
        <h4>Upload Poster (POST /events/{event.id}/poster)</h4>
        <div className="field">
          <label htmlFor="poster-file-input">
            Poster File (<code>.jpg</code> / <code>.png</code> under 5 MB; test
            other types for <code>400</code> or non-owner for <code>404</code>)
          </label>
          <input
            id="poster-file-input"
            type="file"
            accept="image/jpeg,image/png,.pdf,.txt"
            onChange={(e) => {
              setPosterFile(e.target.files?.[0] ?? null);
              setPosterResult(null);
            }}
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={!posterFile || uploadingPoster}
        >
          {uploadingPoster ? "Uploading..." : "Upload Poster"}
        </button>

        {posterResult && (
          <div
            role="status"
            className={`notice ${posterResult.ok ? "notice-success" : "notice-error"}`} style={{ marginTop: "0.75rem" }} > <strong>[{posterResult.status}]</strong> {posterResult.message} </div> )} </form>  <div> <h4>Rate Limit Burst Test (429 Too Many Requests)</h4> <p className="muted"> Fires up to 35 rapid <code>PATCH</code> requests as the active owner/admin to verify the 30 req/min write throttle triggers <code>429</code>. </p> <button type="button" className="btn btn-outline" onClick={handleRateLimitBurst} disabled={burstRunning} > {burstRunning ? "Running burst..." : "Send 35 PATCH Requests"} </button>  {burstResult && ( <div role="status" className={`notice ${burstResult.ok ? "notice-success" : "notice-error"}`}
            style={{ marginTop: "0.75rem" }}
          >
            <strong>[{burstResult.status}]</strong> {burstResult.message}
          </div>
        )}
      </div>
    </section>
  );
}