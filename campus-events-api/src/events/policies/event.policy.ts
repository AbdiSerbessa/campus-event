import { Injectable } from "@nestjs/common";
import type { CampusEvent, UserRole } from "../entities/event.entity.js";

export interface AuthActor {
  id: string;
  role: UserRole;
}

@Injectable()
export class EventPolicy {
  canView(actor: AuthActor, event: CampusEvent): boolean {
    if (actor.role === "ADMIN") {
      return true;
    }
    if (event.isPublished) {
      return true;
    }
    if (actor.role === "ORGANIZER" && event.organizerId === actor.id) {
      return true;
    }
    return false;
  }

  canManage(actor: AuthActor, event: CampusEvent): boolean {
    if (actor.role === "ADMIN") {
      return true;
    }
    if (actor.role === "ORGANIZER" && event.organizerId === actor.id) {
      return true;
    }
    return false;
  }
}