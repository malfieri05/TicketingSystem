import "server-only";
import nodemailer from "nodemailer";

type EmailPayload = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type NotificationEmail = {
  to: string;
  subject: string;
  message: string;
  ticketUrl: string;
};

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT ?? 587);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM;

let warnedMissingConfig = false;

function canSendEmail() {
  return Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS && SMTP_FROM);
}

function getTransporter() {
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

export async function sendEmail(payload: EmailPayload) {
  if (!canSendEmail()) {
    if (!warnedMissingConfig) {
      warnedMissingConfig = true;
      console.warn("Email disabled: set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM to enable.");
    }
    return { sent: false };
  }

  const transporter = getTransporter();
  await transporter.sendMail({
    from: SMTP_FROM,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  });
  return { sent: true };
}

export async function sendNotificationEmails(items: NotificationEmail[]) {
  if (!items.length) return;
  await Promise.allSettled(
    items.map((item) =>
      sendEmail({
        to: item.to,
        subject: item.subject,
        text: `${item.message}\n\nOpen ticket: ${item.ticketUrl}`,
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.5;">
            <p>${item.message}</p>
            <p><a href="${item.ticketUrl}">Open ticket</a></p>
          </div>
        `,
      })
    )
  );
}
