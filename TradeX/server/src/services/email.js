
import { env, isPlaceholder } from '../config/env.js';

const isProduction = env.isProd;
const apiKey = env.email.brevoApiKey;
const sender = env.email.from;

const emailConfigured =
  !isPlaceholder(apiKey) &&
  !isPlaceholder(sender) &&
  sender.includes('@');

if (isProduction && !emailConfigured) {
  throw new Error('Brevo email API configuration is required in production.');
}

export async function sendEmail({ to, subject, text }) {
  if (!emailConfigured) {
    if (isProduction) {
      throw new Error('Email service is not configured.');
    }

    console.log(
      `\n[email:dev] To: ${to}\n[email:dev] Subject: ${subject}\n[email:dev] ${text}\n`
    );
    return;
  }

  const match = sender.match(/^(.*?)\s*<([^<>]+)>$/);
  const senderName = match ? match[1].trim() : 'TradeX';
  const senderEmail = match ? match[2].trim() : sender.trim();

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('[email] Brevo API error:', {
      status: response.status,
      response: errorBody,
    });
    throw new Error(`Brevo email delivery failed (${response.status}).`);
  }

  const result = await response.json();
  console.log('[email] Email accepted by Brevo:', result.messageId);

  return result;
}
