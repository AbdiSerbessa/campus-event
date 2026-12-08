import { Module } from "@nestjs/common";
import { RolesGuard } from "../common/roles.guard.js";
import { EventsController } from "./events.controller.js";
import { EventsService } from "./events.service.js";
import { EventPolicy } from "./policies/event.policy.js";
import { MailModule } from "../mail/mail.module.js";
import { EventsGateway } from "./events.gateway.js";

@Module({
  imports: [MailModule],
  controllers: [EventsController],
  providers: [EventsService, EventPolicy, RolesGuard,EventsGateway],
  exports: [EventsService, EventPolicy],
})
export class EventsModule {}