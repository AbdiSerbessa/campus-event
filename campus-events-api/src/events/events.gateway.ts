import { Logger } from "@nestjs/common";
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";

export interface EventDeletedPayload {
  id: string;
}

@WebSocketGateway({
  namespace: "events",
  cors: {
    origin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3001",
    credentials: true,
  },
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    this.logger.log(`WebSocket client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`WebSocket client disconnected: ${client.id}`);
  }
emitEventCreated(event: unknown) {
    this.server.emit("event:created", event);
  }

  emitEventUpdated(event: unknown) {
    this.server.emit("event:updated", event);
  }

  emitEventDeleted(payload: EventDeletedPayload) {
    this.server.emit("event:deleted", payload);
  }

  emitSessionCreated(eventId: string, session: unknown) {
    this.server.emit("session:created", { eventId, session });
  }

  emitSessionUpdated(eventId: string, session: unknown) {
    this.server.emit("session:updated", { eventId, session });
  }
}