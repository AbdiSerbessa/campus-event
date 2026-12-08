"use client";

import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";

export interface SessionMutationPayload {
  eventId: string;
  session: unknown;
}

export interface EventDeletedPayload {
  id: string;
}

export interface UseEventsSocketHandlers {
  onEventCreated?: (event: unknown) => void;
  onEventUpdated?: (event: unknown) => void;
  onEventDeleted?: (payload: EventDeletedPayload) => void;
  onSessionCreated?: (payload: SessionMutationPayload) => void;
  onSessionUpdated?: (payload: SessionMutationPayload) => void;
}

const DEFAULT_SOCKET_URL =
  process.env.NEXT_PUBLIC_WS_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:3000";

export function useEventsSocket(handlers: UseEventsSocketHandlers) {
  const handlersRef = useRef<UseEventsSocketHandlers>(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const socket: Socket = io(`${DEFAULT_SOCKET_URL}/events`, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("event:created", (event: unknown) => {
      handlersRef.current.onEventCreated?.(event);
    });

    socket.on("event:updated", (event: unknown) => {
      handlersRef.current.onEventUpdated?.(event);
    });

    socket.on("event:deleted", (payload: EventDeletedPayload) => {
      handlersRef.current.onEventDeleted?.(payload);
    });

    socket.on("session:created", (payload: SessionMutationPayload) => {
      handlersRef.current.onSessionCreated?.(payload);
    });

    socket.on("session:updated", (payload: SessionMutationPayload) => {
      handlersRef.current.onSessionUpdated?.(payload);
    });

    return () => {
      socket.off("event:created");
      socket.off("event:updated");
      socket.off("event:deleted");
      socket.off("session:created");
      socket.off("session:updated");
      socket.disconnect();
    };
  }, []);
}