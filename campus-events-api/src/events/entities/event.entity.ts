export type UserRole = "admin" | "organizer" | "student";

export interface CampusEvent {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  category: string;
  isPublished: boolean;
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