export type UserRole = "ADMIN" | "ORGANIZER" | "STUDENT";

export interface CampusEvent {
  id: string;
  organizerId: string;
  ownerId?: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  category: string;
  isPublished: boolean;
  posterFile?: string;
}

export interface EventSession {
  id: string;
  eventId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  room: string;
}

export interface PaginatedEventsResult {
  items: CampusEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}