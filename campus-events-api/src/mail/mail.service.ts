import { Injectable, Logger } from "@nestjs/common";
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

  constructor() {
    const host = process.env.SMTP_HOST ?? "localhost";
    const port = Number(process.env.SMTP_PORT ?? "1025");
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    this.fromAddress =
      process.env.SMTP_FROM ?? "no-reply@campus-events.local";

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