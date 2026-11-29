export type UserRole = "student" | "organizer" | "admin";

export interface ActorProfile {
  userId: string;
  role: UserRole;
  label: string;
}

export const DEMO_ACTORS: ActorProfile[] = [
  { userId: "student-1", role: "student", label: "Student (student-1)" },
  { userId: "org-1", role: "organizer", label: "Organizer 1 (org-1)" },
  { userId: "org-2", role: "organizer", label: "Organizer 2 (org-2)" },
  { userId: "admin-1", role: "admin", label: "Admin (admin-1)" },
];

export interface Event {
  id: string;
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
export type CreateEventInput = Omit<Event, "id" | "ownerId">;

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