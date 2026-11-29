import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import type { Response } from "express";
import { TimingInterceptor } from "../common/timing.interceptor";
import { CreateEventDto } from "./dto/create-event.dto";
import { FindEventsQueryDto } from "./dto/find-events-query.dto";
import { EventsService } from "./events.service";
import { CreateSessionDto } from "./dto/create-session.dto";
import { ApiKeyGuard } from "../common/api-key.guard";
import type { UserRole } from "./entities/event.entity";

function parseRole(rawRole?: string): UserRole {
  if (rawRole === "admin" || rawRole === "organizer" || rawRole === "student") {
    return rawRole;
  }
  return "student";
}

@UseInterceptors(TimingInterceptor)
@Controller("events")
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  findAll(
    @Query() query: FindEventsQueryDto,
    @Headers("x-user-id") userId: string | undefined,
    @Headers("x-user-role") rawRole: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const role = parseRole(rawRole);
    const result = this.eventsService.findAll(query, role, userId);
    res.setHeader("X-Total-Count", String(result.total));
    return result;
  }

  @Get("upcoming")
  findUpcoming(
    @Headers("x-user-id") userId?: string,
    @Headers("x-user-role") rawRole?: string,
  ) {
    return this.eventsService.findUpcoming(parseRole(rawRole), userId);
  }

  @Get("published")
  findPublished() {
    return this.eventsService.findPublished();
  }

  @Get("example")
  findPage(@Query("page", ParseIntPipe) page: number) {
    return {
      page,
      message: "Page received successfully",
    };
  }

  @Get(":id")
  findOne(
    @Param("id") id: string,
    @Headers("x-user-id") userId?: string,
    @Headers("x-user-role") rawRole?: string,
  ) {
    return this.eventsService.findOne(id, parseRole(rawRole), userId);
  }

  @Get(":id/sessions")
  findSessions(
    @Param("id") id: string,
    @Headers("x-user-id") userId?: string,
    @Headers("x-user-role") rawRole?: string,
  ) {
    return this.eventsService.findSessionsByEventId(id, parseRole(rawRole), userId);
  }

  @Get(":id/sessions/:sessionId")
  findOneSession(
    @Param("id") id: string,
    @Param("sessionId") sessionId: string,
    @Headers("x-user-id") userId?: string,
    @Headers("x-user-role") rawRole?: string,
  ) {
    return this.eventsService.findOneSession(
      id,
      sessionId,
      parseRole(rawRole),
      userId,
    );
  }

  @Post()
  @UseGuards(ApiKeyGuard)
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() body: CreateEventDto,
    @Headers("x-user-id") userId?: string,
    @Headers("x-user-role") rawRole?: string,
  ) {
    const role = parseRole(rawRole);
    if (role !== "admin" && role !== "organizer") {
      throw new ForbiddenException("Only organizers or admins can create events");
    }
    const ownerId = userId?.trim() || (role === "admin" ? "admin-1" : "org-1");
    return this.eventsService.create(body, ownerId);
  }

  @Post(":id/sessions")
  @UseGuards(ApiKeyGuard)
  @HttpCode(HttpStatus.CREATED)
  createSession(
    @Param("id") id: string,
    @Body() body: CreateSessionDto,
    @Headers("x-user-id") userId?: string,
    @Headers("x-user-role") rawRole?: string,
  ) {
    const role = parseRole(rawRole);
    if (role !== "admin" && role !== "organizer") {
      throw new ForbiddenException("Only event owners or admins can add sessions");
    }
    const actorId = userId?.trim() || (role === "admin" ? "admin-1" : "org-1");
    return this.eventsService.createSession(id, body, role, actorId);
  }
}