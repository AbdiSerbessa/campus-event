import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import type { UserRole } from "../events/entities/event.entity.js";
import { ROLES_KEY } from "./roles.decorator.js";

export function resolveActor(req: Request): { id: string; role: UserRole } {
  const user = (req as Request & { user?: { id?: string; role?: string } }).user;
  const rawRole = (user?.role ?? req.headers["x-user-role"]) as
    | string
    | undefined;
  const normalizedRole = rawRole?.toUpperCase();

  const role: UserRole =
    normalizedRole === "ADMIN" ||
    normalizedRole === "ORGANIZER" ||
    normalizedRole === "STUDENT"
      ? normalizedRole
      : "STUDENT";

  const headerId = req.headers["x-user-id"];
  const rawId =
    user?.id ?? (Array.isArray(headerId) ? headerId[0] : headerId) ?? "";
  const defaultId =
    role === "ADMIN" ? "user-1" : role === "ORGANIZER" ? "user-10" : "user-30";

  return {
    id: rawId.trim() || defaultId,
    role,
  };
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const actor = resolveActor(request);

    if (!requiredRoles.includes(actor.role)) {
      throw new ForbiddenException("Insufficient role permissions");
    }

    return true;
  }
}