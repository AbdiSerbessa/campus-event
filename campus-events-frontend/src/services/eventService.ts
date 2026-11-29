import type {
  ActorProfile,
  CreateEventInput,
  Event,
  EventQuery,
  PaginatedEvents,
  Session,
  UserRole,
} from "@/types/event";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000/api";

const ACTOR_STORAGE_KEY = "campus_events_actor";
const DEFAULT_ACTOR: ActorProfile = {
  userId: "student-1",
  role: "student",
  label: "Student (student-1)",
};

// Local dev fallback so POST requests pass ApiKeyGuard in local testing.
// Avoid placing sensitive production secrets in NEXT_PUBLIC_* client code.
const DEV_API_KEY =
  process.env.NEXT_PUBLIC_CLASSROOM_API_KEY ?? "campus-secret";

export interface ServerActor {
  userId: string;
  role: UserRole;
}

/** Error thrown for every failed API call. `status` is 0 when the server is unreachable. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** True when the API said the requested resource does not exist (or the id is malformed). */
export function isNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 404 || error.status === 400)
  );
}

/** True when the API rejected the request due to role or resource ownership (403). */
export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export function getActiveActor(): ActorProfile {
  if (typeof window === "undefined") {
    return DEFAULT_ACTOR;
  }

  try {
    const raw = window.localStorage.getItem(ACTOR_STORAGE_KEY);
    if (!raw) return DEFAULT_ACTOR;

    const parsed = JSON.parse(raw) as Partial<ActorProfile>;
    if (
      typeof parsed.userId === "string" &&
      parsed.userId.trim() !== "" &&
      (parsed.role === "student" ||
        parsed.role === "organizer" ||
        parsed.role === "admin")
    ) {
      return {
        userId: parsed.userId,
        role: parsed.role,
        label:
          typeof parsed.label === "string"
            ? parsed.label
            : `${parsed.role} (${parsed.userId})`,
      };
    }
  } catch {
    // Ignore malformed storage data and return default
  }

  return DEFAULT_ACTOR;
}

export function setActiveActor(actor: ActorProfile): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(ACTOR_STORAGE_KEY, JSON.stringify(actor));
    document.cookie = `campus_actor=${encodeURIComponent(
      JSON.stringify({ userId: actor.userId, role: actor.role })
    )}; path=/; max-age=86400; SameSite=Lax`;
    window.dispatchEvent(new Event("campus-actor-changed"));
  }
}

function buildHeaders(
  method: string,
  extraHeaders?: Record<string, string>,
  overrideRole?: UserRole,
  overrideUserId?: string
): Record<string, string> {
  const actor = getActiveActor();
  const headers: Record<string, string> = {
    "x-user-id": overrideUserId ?? actor.userId,
    "x-user-role": overrideRole ?? actor.role,
  };

  if (method !== "GET" && method !== "HEAD") {
    headers["x-api-key"] = DEV_API_KEY;
  }

  return {
    ...headers,
    ...extraHeaders,
  };
}

async function readErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const body = await response.json();
    // NestJS validation errors: { message: string | string[] }
    if (Array.isArray(body?.message)) return body.message.join(", ");
    if (typeof body?.message === "string") return body.message;
  } catch {
    // Response body was not JSON - use the fallback message.
  }
  return fallback;
}

/** Thin wrapper around the native fetch() that adds auth/role headers and error handling. */
async function request<T>(
  path: string,
  errorMessage: string,
  init?: RequestInit & {
    overrideRole?: UserRole;
    overrideUserId?: string;
    extraHeaders?: Record<string, string>;
  }
): Promise<T> {
  const method = init?.method ?? "GET";
  const mergedHeaders = buildHeaders(
    method,
    {
      ...(init?.extraHeaders ?? {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
    init?.overrideRole,
    init?.overrideUserId
  );

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      cache: "no-store",
      ...init,
      headers: mergedHeaders,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the Campus Events API. Check that the backend is running and that NEXT_PUBLIC_API_BASE_URL is correct.",
      0
    );
  }

  if (!response.ok) {
    throw new ApiError(
      await readErrorMessage(response, errorMessage),
      response.status
    );
  }

  return (await response.json()) as T;
}

/** Accepts a plain array or a wrapper object such as { items: [...] } / { data: [...] }. */
function toArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["items", "data", "results", "events", "sessions"]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

export async function getEvents(
  query: EventQuery = {},
  actor?: ServerActor
): Promise<PaginatedEvents> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, value);
  }
  const qs = params.toString();

  const data = await request<PaginatedEvents | Event[]>(
    `/events${qs ? `?${qs}` : ""}`,
    "Failed to fetch events",
    {
      overrideUserId: actor?.userId,
      overrideRole: actor?.role,
    }
  );

  if (Array.isArray(data)) {
    return {
      items: data,
      total: data.length,
      page: 1,
      limit: data.length,
      totalPages: 1,
    };
  }
  return data;
}

export async function getUpcomingEvents(
  actor?: ServerActor
): Promise<Event[]> {
  const data = await request<unknown>(
    "/events/upcoming",
    "Failed to fetch upcoming events",
    {
      overrideUserId: actor?.userId,
      overrideRole: actor?.role,
    }
  );
  return toArray<Event>(data);
}

export async function getEventById(
  id: string,
  actor?: ServerActor
): Promise<Event> {
  return request<Event>(
    `/events/${encodeURIComponent(id)}`,
    "Failed to fetch event",
    {
      overrideUserId: actor?.userId,
      overrideRole: actor?.role,
    }
  );
}

export async function getEventSessions(
  id: string,
  actor?: ServerActor
): Promise<Session[]> {
  const data = await request<unknown>(
    `/events/${encodeURIComponent(id)}/sessions`,
    "Failed to fetch sessions",
    {
      overrideUserId: actor?.userId,
      overrideRole: actor?.role,
    }
  );
  return toArray<Session>(data);
}

export async function getSessionById(
  eventId: string,
  sessionId: string,
  actor?: ServerActor
): Promise<Session> {
  return request<Session>(
    `/events/${encodeURIComponent(eventId)}/sessions/${encodeURIComponent(sessionId)}`,
    "Failed to fetch session",
    {
      overrideUserId: actor?.userId,
      overrideRole: actor?.role,
    }
  );
}

export async function createEvent(event: CreateEventInput): Promise<Event> {
  return request<Event>("/events", "Failed to create event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
  });
}

export async function createEventSession(
  eventId: string,
  session: Omit<Session, "id" | "eventId">
): Promise<Session> {
  return request<Session>(
    `/events/${encodeURIComponent(eventId)}/sessions`,
    "Failed to create session",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(session),
    }
  );
}