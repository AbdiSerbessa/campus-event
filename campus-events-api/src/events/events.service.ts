import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as fs from "node:fs";
import * as fsp from "node:fs/promises";
import * as path from "node:path";
import { MailService } from "../mail/mail.service.js";
import { CreateEventDto } from "./dto/create-event.dto.js";
import { CreateSessionDto } from "./dto/create-session.dto.js";
import { FindEventsQueryDto } from "./dto/find-events-query.dto.js";
import { UpdateEventDto } from "./dto/update-event.dto.js";
import { UpdateSessionDto } from "./dto/update-session.dto.js";
import { EventsGateway } from "./events.gateway.js";
import {
  CampusEvent,
  EventSession,
  PaginatedEventsResult,
} from "./entities/event.entity.js";
import { AuthActor, EventPolicy } from "./policies/event.policy.js";

const DEFAULT_ACTOR: AuthActor = {
  id: "user-30",
  role: "STUDENT",
};

@Injectable()
export class EventsService {
  private readonly organizerEmails = new Map<string, string>([
    ["user-10", "organizer10@example.test"],
    ["user-20", "organizer20@example.test"],
  ]);

  private readonly seedEvents: CampusEvent[] = [
    {
      id: "evt-101",
      organizerId: "user-10",
      ownerId: "user-10",
      title: "Intro to Cloud Computing",
      description:
        "A beginner-friendly campus workshop covering containers, cloud fundamentals, and deployment.",
      location: "Engineering Block, Room 2",
      eventDate: "2026-12-04T09:00:00.000Z",
      category: "technology",
      isPublished: true,
    },
    {
      id: "evt-102",
      organizerId: "user-20",
      ownerId: "user-20",
      title: "Full-Stack TypeScript & NestJS Bootcamp",
      description:
        "Hands-on session building modular backends and connecting modern web frontends.",
      location: "Computing Lab 1, Main Campus",
      eventDate: "2026-12-10T14:00:00.000Z",
      category: "workshop",
      isPublished: true,
    },
    {
      id: "evt-103",
      organizerId: "user-20",
      ownerId: "user-20",
      title: "Tech Career & Internship Fair",
      description:
        "Meet engineering leads, review portfolios, and explore student internships.",
      location: "Student Union Auditorium",
      eventDate: "2026-12-18T10:30:00.000Z",
      category: "career",
      isPublished: true,
    },
    {
      id: "evt-104",
      organizerId: "user-1",
      ownerId: "user-1",
      title: "Cybersecurity & Network Defense Seminar",
      description:
        "Practical talk on application security, JWT token hygiene, and incident response.",
      location: "Engineering Block, Hall B",
      eventDate: "2027-01-12T13:00:00.000Z",
      category: "seminar",
      isPublished: true,
    },
    {
      id: "evt-105",
      organizerId: "user-10",
      ownerId: "user-10",
      title: "Spring Hackathon & Innovation Showcase",
      description:
        "Draft planning event for 24-hour student teams building campus solutions.",
      location: "Innovation Hub, Floor 3",
      eventDate: "2026-05-15T08:00:00.000Z",
      category: "technology",
      isPublished: false,
    },
  ];

  private readonly seedSessions: EventSession[] = [
    {
      id: "ses-201",
      eventId: "evt-101",
      title: "Cloud Architecture & Virtualization Basics",
      startsAt: "2026-12-04T09:00:00.000Z",
      endsAt: "2026-12-04T10:45:00.000Z",
      room: "Engineering Block, Room 2",
    },
    {
      id: "ses-202",
      eventId: "evt-101",
      title: "Deploying Services & Environment Config",
      startsAt: "2026-12-04T11:00:00.000Z",
      endsAt: "2026-12-04T12:30:00.000Z",
      room: "Engineering Block, Room 2",
    },
    {
      id: "ses-203",
      eventId: "evt-102",
      title: "NestJS Modules, Controllers & DTO Validation",
      startsAt: "2026-12-10T14:00:00.000Z",
      endsAt: "2026-12-10T15:45:00.000Z",
      room: "Computing Lab 1",
    },
    {
      id: "ses-204",
      eventId: "evt-102",
      title: "Connecting Frontend Clients via Fetch API",
      startsAt: "2026-12-10T16:00:00.000Z",
      endsAt: "2026-12-10T17:30:00.000Z",
      room: "Computing Lab 1",
    },
  ];

  private readonly eventsStore = new Map<string, CampusEvent>();
  private readonly sessionsStore = new Map<string, EventSession>();
  private nextEventCounter = 106;
  private nextSessionCounter = 205;

  constructor(
    private readonly eventPolicy: EventPolicy,
    private readonly mailService: MailService,
    private readonly eventsGateway: EventsGateway,
  ) {
    for (const evt of this.seedEvents) {
      this.eventsStore.set(evt.id, { ...evt });
    }
    for (const ses of this.seedSessions) {
      this.sessionsStore.set(ses.id, { ...ses });
    }
  }

  private getEventOrThrowNotFound(id: string): CampusEvent {
    const event = this.eventsStore.get(id);
    if (!event) {
      throw new NotFoundException(`Event with id "${id}" not found`);
    }
    return event;
  }

  private assertCanManageOrNotFound(actor: AuthActor, event: CampusEvent): void {
    if (!this.eventPolicy.canManage(actor, event)) {
      throw new NotFoundException(`Event with id "${event.id}" not found`);
    }
  }

  findAll(
    query: FindEventsQueryDto,
    actor: AuthActor = DEFAULT_ACTOR,
  ): PaginatedEventsResult {
    const visibleEvents = Array.from(this.eventsStore.values()).filter((event) =>
      this.eventPolicy.canView(actor, event),
    );

    const rawIsPublished: unknown = query.isPublished;
    const isPublishedFilter =
      typeof rawIsPublished === "boolean"
        ? rawIsPublished
        : rawIsPublished === "true"
          ? true
          : rawIsPublished === "false"
            ? false
            : undefined;

    const filtered = visibleEvents.filter((event) => {
      if (query.category && query.category.trim() !== "") {
        if (
          event.category.toLowerCase() !== query.category.trim().toLowerCase()
        ) {
          return false;
        }
      }

      if (query.location && query.location.trim() !== "") {
        if (
          !event.location
            .toLowerCase()
            .includes(query.location.trim().toLowerCase())
        ) {
          return false;
        }
      }

      if (typeof isPublishedFilter === "boolean") {
        if (event.isPublished !== isPublishedFilter) {
          return false;
        }
      }

      if (query.search && query.search.trim() !== "") {
        const needle = query.search.trim().toLowerCase();
        if (!event.title.toLowerCase().includes(needle)) {
          return false;
        }
      }

      if (query.dateFrom) {
        if (
          new Date(event.eventDate).getTime() < new Date(query.dateFrom).getTime()
        ) {
          return false;
        }
      }

      if (query.dateTo) {
        if (
          new Date(event.eventDate).getTime() > new Date(query.dateTo).getTime()
        ) {
          return false;
        }
      }

      return true;
    });

    const sortBy = query.sortBy ?? "eventDate";
    const order = query.order ?? "asc";
    const direction = order === "desc" ? -1 : 1;

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === "title") {
        return a.title.localeCompare(b.title) * direction;
      }
      return (
        (new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()) *
        direction
      );
    });

    const page = query.page ?? 1;
    const limit = query.limit ?? 5;
    const total = sorted.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const offset = (page - 1) * limit;
    const items = sorted.slice(offset, offset + limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  findUpcoming(actor: AuthActor = DEFAULT_ACTOR): CampusEvent[] {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const threshold = startOfToday.getTime();

    return [...Array.from(this.eventsStore.values())]
      .filter(
        (event) =>
          this.eventPolicy.canView(actor, event) &&
          new Date(event.eventDate).getTime() >= threshold,
      )
      .sort(
        (a, b) =>
          new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime(),
      );
  }

  findPublished(): CampusEvent[] {
    return [...Array.from(this.eventsStore.values())]
      .filter((event) => event.isPublished)
      .sort(
        (a, b) =>
          new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime(),
      );
  }

  findOne(id: string, actor: AuthActor = DEFAULT_ACTOR): CampusEvent {
    const event = this.getEventOrThrowNotFound(id);
    if (!this.eventPolicy.canView(actor, event)) {
      throw new NotFoundException(`Event with id "${id}" not found`);
    }
    return event;
  }

  findSessionsByEventId(
    eventId: string,
    actor: AuthActor = DEFAULT_ACTOR,
  ): EventSession[] {
    this.findOne(eventId, actor);
    return Array.from(this.sessionsStore.values()).filter(
      (session) => session.eventId === eventId,
    );
  }

  findOneSession(
    eventId: string,
    sessionId: string,
    actor: AuthActor = DEFAULT_ACTOR,
  ): EventSession {
    this.findOne(eventId, actor);
    const session = this.sessionsStore.get(sessionId);
    if (!session || session.eventId !== eventId) {
      throw new NotFoundException(
        `Session "${sessionId}" not found for event "${eventId}"`,
      );
    }
    return session;
  }

  create(dto: CreateEventDto, actor: AuthActor): CampusEvent {
    const id = `evt-${this.nextEventCounter++}`;
    const newEvent: CampusEvent = {
      id,
      organizerId: actor.id,
      ownerId: actor.id,
      title: dto.title,
      description: dto.description,
      location: dto.location,
      eventDate: new Date(dto.eventDate).toISOString(),
      category: dto.category,
      isPublished: dto.isPublished ?? false,
    };

    this.eventsStore.set(id, newEvent);
    this.eventsGateway.emitEventCreated(newEvent);
    return newEvent;
  }

  update(id: string, dto: UpdateEventDto, actor: AuthActor): CampusEvent {
    const event = this.getEventOrThrowNotFound(id);
    this.assertCanManageOrNotFound(actor, event);

    const updatedEvent: CampusEvent = {
      ...event,
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.location !== undefined ? { location: dto.location } : {}),
      ...(dto.eventDate !== undefined
        ? { eventDate: new Date(dto.eventDate).toISOString() }
        : {}),
      ...(dto.category !== undefined ? { category: dto.category } : {}),
      ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
      id: event.id,
      organizerId: event.organizerId,
      ownerId: event.organizerId,
    };

    this.eventsStore.set(id, updatedEvent);

    if (actor.role === "ADMIN" && actor.id !== event.organizerId) {
      const organizerEmail = this.organizerEmails.get(event.organizerId);
      if (organizerEmail) {
        void this.mailService.sendEventUpdated(
          organizerEmail,
          updatedEvent.title,
        );
      }
    }

    this.eventsGateway.emitEventUpdated(updatedEvent);
    return updatedEvent;
  }

  createSession(
    eventId: string,
    dto: CreateSessionDto,
    actor: AuthActor,
  ): EventSession {
    const event = this.getEventOrThrowNotFound(eventId);
    this.assertCanManageOrNotFound(actor, event);

    const startDate = new Date(dto.startsAt);
    const endDate = new Date(dto.endsAt);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new BadRequestException("startsAt and endsAt must be valid dates");
    }

    if (endDate.getTime() <= startDate.getTime()) {
      throw new BadRequestException("endsAt must be after startsAt");
    }

    const id = `ses-${this.nextSessionCounter++}`;
    const newSession: EventSession = {
      id,
      eventId,
      title: dto.title,
      startsAt: startDate.toISOString(),
      endsAt: endDate.toISOString(),
      room: dto.room,
    };

    this.sessionsStore.set(id, newSession);
    this.eventsGateway.emitSessionCreated(eventId, newSession);
    return newSession;
  }

  updateSession(
    eventId: string,
    sessionId: string,
    dto: UpdateSessionDto,
    actor: AuthActor,
  ): EventSession {
    const event = this.getEventOrThrowNotFound(eventId);
    const session = this.sessionsStore.get(sessionId);
    if (!session || session.eventId !== event.id) {
      throw new NotFoundException(
        `Session "${sessionId}" not found for event "${eventId}"`,
      );
    }

    this.assertCanManageOrNotFound(actor, event);

    const nextStartsAt =
      dto.startsAt !== undefined ? new Date(dto.startsAt) : new Date(session.startsAt);
    const nextEndsAt =
      dto.endsAt !== undefined ? new Date(dto.endsAt) : new Date(session.endsAt);

    if (
      Number.isNaN(nextStartsAt.getTime()) ||
      Number.isNaN(nextEndsAt.getTime())
    ) {
      throw new BadRequestException("startsAt and endsAt must be valid dates");
    }

    if (nextEndsAt.getTime() <= nextStartsAt.getTime()) {
      throw new BadRequestException("endsAt must be after startsAt");
    }

    const updatedSession: EventSession = {
      ...session,
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.startsAt !== undefined
        ? { startsAt: nextStartsAt.toISOString() }
        : {}),
      ...(dto.endsAt !== undefined ? { endsAt: nextEndsAt.toISOString() } : {}),
      ...(dto.room !== undefined ? { room: dto.room } : {}),
      id: session.id,
      eventId: event.id,
    };

    this.sessionsStore.set(sessionId, updatedSession);
    this.eventsGateway.emitSessionUpdated(eventId, updatedSession);
    return updatedSession;
  }

  async setPosterFile(
    eventId: string,
    fileName: string,
    tempFilePath: string,
    actor: AuthActor,
  ): Promise<{ id: string; posterFile: string }> {
    const event = this.getEventOrThrowNotFound(eventId);

    if (!this.eventPolicy.canManage(actor, event)) {
      if (tempFilePath) {
        await removePosterFileIfExists(
          path.dirname(tempFilePath),
          path.basename(tempFilePath),
        );
      }
      throw new NotFoundException(`Event with id "${eventId}" not found`);
    }

    const previousPoster = event.posterFile;
    const uploadsDir = path.resolve(process.cwd(), "uploads");

    const updatedEvent: CampusEvent = {
      ...event,
      posterFile: fileName,
    };
    this.eventsStore.set(eventId, updatedEvent);

    await removePosterFileIfExists(uploadsDir, previousPoster);

    return {
      id: updatedEvent.id,
      posterFile: fileName,
    };
  }

  async remove(
    id: string,
    actor: AuthActor,
  ): Promise<{ deleted: true; id: string }> {
    const event = this.getEventOrThrowNotFound(id);
    this.assertCanManageOrNotFound(actor, event);

    const existingPoster = event.posterFile;
    const uploadsDir = path.resolve(process.cwd(), "uploads");

    this.eventsStore.delete(id);
    for (const [sessionId, session] of this.sessionsStore.entries()) {
      if (session.eventId === id) {
        this.sessionsStore.delete(sessionId);
      }
    }

    await removePosterFileIfExists(uploadsDir, existingPoster);

    this.eventsGateway.emitEventDeleted({ id });
    return { deleted: true, id };
  }

  getPosterPath(eventId: string, actor: AuthActor): string {
    const event = this.findOne(eventId, actor);
    if (!event.posterFile) {
      throw new NotFoundException(`Poster not found for event "${eventId}"`);
    }
    const fullPath = path.resolve(
      process.cwd(),
      "uploads",
      path.basename(event.posterFile),
    );
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException(`Poster file not found on disk`);
    }
    return fullPath;
  }
}

export async function removePosterFileIfExists(
  uploadsDir: string,
  posterFile?: string | null,
): Promise<void> {
  if (!posterFile) return;

  const safeName = path.basename(posterFile);
  const fullPath = path.join(uploadsDir, safeName);

  try {
    await fsp.unlink(fullPath);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") {
      throw err;
    }
  }
}