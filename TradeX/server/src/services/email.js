
import nodemailer from 'nodemailer';
import { env, isPlaceholder } from '../config/env.js';

const isProduction = env.isProd;

const smtpConfigured =
  !isPlaceholder(env.smtp.host) &&
  !isPlaceholder(env.smtp.user) &&
  !isPlaceholder(env.smtp.pass) &&
  !isPlaceholder(env.smtp.from);

let transporter = null;

// Never allow production to run without SMTP.
if (isProduction && !smtpConfigured) {
  throw new Error('SMTP configuration is required in production.');
}

if (smtpConfigured) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: Number(env.smtp.port) === 465,
    requireTLS: Number(env.smtp.port) === 587,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
}

export async function sendEmail({ to, subject, text }) {
  if (!transporter) {
    if (isProduction) {
      throw new Error('Email service is not configured.');
    }

    // Development-only fallback.
    console.log(
      `\n[email:dev] To: ${to}\n[email:dev] Subject: ${subject}\n[email:dev] ${text}\n`
    );

    return;
  }

  await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
  });
}
