import nodemailer from 'nodemailer';
import { env, isPlaceholder } from '../config/env.js';

let transporter = null;
if (!isPlaceholder(env.smtp.host)) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    auth: !isPlaceholder(env.smtp.user) ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
}

// With no SMTP configured (default in development) the email is printed to the server console,
// so you can copy the OTP / reset code from your terminal.
export async function sendEmail({ to, subject, text }) {
  if (!transporter) {
    console.log(`\n[email:dev] To: ${to}\n[email:dev] Subject: ${subject}\n[email:dev] ${text}\n`);
    return;
  }
  await transporter.sendMail({ from: env.smtp.from, to, subject, text });
}
