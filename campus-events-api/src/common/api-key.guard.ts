import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Request } from "express";

@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const requiredKey = process.env.CLASSROOM_API_KEY || "campus-secret";

    const request = context.switchToHttp().getRequest<Request>();
    const rawKey = request.headers["x-api-key"];
    const providedKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;

    if (!providedKey || providedKey !== requiredKey) {
      throw new UnauthorizedException("Invalid API key");
    }

    return true;
  }
}