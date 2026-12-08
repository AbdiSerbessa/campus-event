import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import * as fs from "node:fs";
import * as path from "node:path";
import { diskStorage } from "multer";
import { Roles } from "../common/roles.decorator.js";
import { resolveActor, RolesGuard } from "../common/roles.guard.js";
import { TimingInterceptor } from "../common/timing.interceptor.js";
import { CreateEventDto } from "./dto/create-event.dto.js";
import { CreateSessionDto } from "./dto/create-session.dto.js";
import { FindEventsQueryDto } from "./dto/find-events-query.dto.js";
import { UpdateEventDto } from "./dto/update-event.dto.js";
import { UpdateSessionDto } from "./dto/update-session.dto.js";
import { EventsService } from "./events.service.js";

const ALLOWED_POSTER_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

const posterStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dest = path.resolve(process.cwd(), "uploads");
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_POSTER_MIME_TO_EXT[file.mimetype] ?? ".bin";
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, unique);
  },
});

@UseInterceptors(TimingInterceptor)
@Controller("events")
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  findAll(
    @Query() query: FindEventsQueryDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const actor = resolveActor(req);
    const result = this.eventsService.findAll(query, actor);
    res.setHeader("X-Total-Count", String(result.total));
    return result;
  }

  @Get("upcoming")
  findUpcoming(@Req() req: Request) {
    return this.eventsService.findUpcoming(resolveActor(req));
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
  findOne(@Param("id") id: string, @Req() req: Request) {
    return this.eventsService.findOne(id, resolveActor(req));
  }

  @Get(":id/poster")
  getPoster(
    @Param("id") id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const filePath = this.eventsService.getPosterPath(id, resolveActor(req));
    return res.sendFile(filePath);
  }

  @Get(":id/sessions")
  findSessions(@Param("id") id: string, @Req() req: Request) {
    return this.eventsService.findSessionsByEventId(id, resolveActor(req));
  }

  @Get(":id/sessions/:sessionId")
  findOneSession(
    @Param("id") id: string,
    @Param("sessionId") sessionId: string,
    @Req() req: Request,
  ) {
    return this.eventsService.findOneSession(id, sessionId, resolveActor(req));
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles("ADMIN", "ORGANIZER")
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @HttpCode(HttpStatus.CREATED)
  create(@Body() body: CreateEventDto, @Req() req: Request) {
    return this.eventsService.create(body, resolveActor(req));
  }

  @Post(":id/poster")
  @UseGuards(RolesGuard)
  @Roles("ADMIN", "ORGANIZER")
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor("file", {
      storage: posterStorage,
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_POSTER_MIME_TO_EXT[file.mimetype]) {
          cb(
            new BadRequestException(
              "Only image/jpeg and image/png files are allowed",
            ),
            false,
          );
          return;
        }
        cb(null, true);
      },
    }),
  )
  async uploadPoster(
    @Param("id") id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException("Poster file is required");
    }
    return this.eventsService.setPosterFile(
      id,
      file.filename,
      file.path,
      resolveActor(req),
    );
  }

  @Post(":id/sessions")
  @UseGuards(RolesGuard)
  @Roles("ADMIN", "ORGANIZER")
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @HttpCode(HttpStatus.CREATED)
  createSession(
    @Param("id") id: string,
    @Body() body: CreateSessionDto,
    @Req() req: Request,
  ) {
    return this.eventsService.createSession(id, body, resolveActor(req));
  }

  @Patch(":id")
  @UseGuards(RolesGuard)
  @Roles("ADMIN", "ORGANIZER")
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  update(
    @Param("id") id: string,
    @Body() body: UpdateEventDto,
    @Req() req: Request,
  ) {
    return this.eventsService.update(id, body, resolveActor(req));
  }

  @Patch(":id/sessions/:sessionId")
  @UseGuards(RolesGuard)
  @Roles("ADMIN", "ORGANIZER")
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  updateSession(
    @Param("id") id: string,
    @Param("sessionId") sessionId: string,
    @Body() body: UpdateSessionDto,
    @Req() req: Request,
  ) {
    return this.eventsService.updateSession(
      id,
      sessionId,
      body,
      resolveActor(req),
    );
  }

  @Delete(":id")
  @UseGuards(RolesGuard)
  @Roles("ADMIN", "ORGANIZER")
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async remove(@Param("id") id: string, @Req() req: Request) {
    return this.eventsService.remove(id, resolveActor(req));
  }
}