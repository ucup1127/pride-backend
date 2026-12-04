import 'dotenv/config';
import { z } from 'zod';

const paymentSetting = (fallback = '') =>
  z.string().optional().default(fallback).transform((value) => value.trim() || fallback);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('7d'),
  ADMIN_JWT_EXPIRES_IN: z.string().default('4h'),
  ADMIN_SECURITY_CODE: z.string().optional().default(''),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  APP_URL: z.string().optional().default(''),
  RESEND_API_KEY: z.string().optional().default(''),
  MAIL_FROM: z.string().optional().default('Pride Digital Invitation <no-reply@bypride.studio>'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: z.string().optional().default('true').transform((v) => v !== 'false'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  WHATSAPP_PROVIDER: z.enum(['console', 'custom']).default('console'),
  WHATSAPP_API_URL: z.string().optional().default(''),
  WHATSAPP_API_KEY: z.string().optional().default(''),
  WHATSAPP_SENDER: z.string().optional().default(''),
  OTP_TTL_MINUTES: z.coerce.number().default(5),
  XENDIT_SECRET_KEY: z.string().optional().default(''),
  XENDIT_WEBHOOK_TOKEN: z.string().optional().default(''),
  PAYMENT_BANK_NAME: paymentSetting(''),
  PAYMENT_BANK_ACCOUNT_NUMBER: paymentSetting(''),
  PAYMENT_BANK_ACCOUNT_HOLDER: paymentSetting(''),
  PAYMENT_QRIS_LABEL: paymentSetting('QRIS'),
  PAYMENT_QRIS_MERCHANT_NAME: paymentSetting(''),
  PAYMENT_QRIS_IMAGE_URL: paymentSetting(''),
  PAYMENT_EWALLET_NAME: paymentSetting(''),
  PAYMENT_EWALLET_NUMBER: paymentSetting(''),
  PAYMENT_EWALLET_ACCOUNT_HOLDER: paymentSetting(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('ENV tidak valid:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}
export const env = parsed.data;