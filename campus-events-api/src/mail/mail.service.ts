import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly fromAddress: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>("SMTP_HOST") ?? "localhost";
    const port = Number(this.configService.get<string>("SMTP_PORT") ?? "1025");
    const user = this.configService.get<string>("SMTP_USER");
    const pass = this.configService.get<string>("SMTP_PASS");

    this.fromAddress =
      this.configService.get<string>("SMTP_FROM") ??
      "no-reply@campus-events.local";

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  async sendEventUpdated(to: string, eventTitle: string): Promise<void> {
    if (!to) return;

    const safeTitle = escapeHtml(eventTitle);

    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to,
        subject: `Event updated: ${eventTitle}`,
        text: `An administrator updated your event "${eventTitle}".`,
        html: `<p>An administrator updated your event <strong>${safeTitle}</strong>.</p>`,
      });
    } catch (error) {
      this.logger.error(
        `Failed to send event update email to ${to} for "${eventTitle}"`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}