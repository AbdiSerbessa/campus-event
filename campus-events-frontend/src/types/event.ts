export type UserRole = "STUDENT" | "ORGANIZER" | "ADMIN";

export interface ActorProfile {
  userId: string;
  role: UserRole;
  label: string;
}

export const DEMO_ACTORS: ActorProfile[] = [
  { userId: "user-30", role: "STUDENT", label: "Student (user-30)" },
  { userId: "user-10", role: "ORGANIZER", label: "Organizer 1 (user-10)" },
  { userId: "user-20", role: "ORGANIZER", label: "Organizer 2 (user-20)" },
  { userId: "user-1", role: "ADMIN", label: "Admin (user-1)" },
];

export interface Event {
  id: string;
  organizerId?: string;
  ownerId?: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  category: string;
  isPublished: boolean;
}

export interface Session {
  id: string;
  eventId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  room: string;
}

export interface PaginatedEvents {
  items: Event[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Body sent to POST /api/events */
export type CreateEventInput = Omit<Event, "id" | "organizerId" | "ownerId">;

/** Body sent to PATCH /api/events/:id */
export type UpdateEventInput = Partial<CreateEventInput>;

/** Body sent to PATCH /api/events/:id/sessions/:sessionId */
export type UpdateSessionInput = Partial<Omit<Session, "id" | "eventId">>;

/** Query parameters supported by GET /api/events */
export interface EventQuery {
  category?: string;
  location?: string;
  isPublished?: string; // "true" | "false"
  sortBy?: string; // "eventDate" | "title"
  order?: string; // "asc" | "desc"
  page?: string;
  limit?: string;
}