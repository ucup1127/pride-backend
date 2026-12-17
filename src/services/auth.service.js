import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { sendPasswordResetEmail } from './email.service.js';

const err = (msg, status) => Object.assign(new Error(msg), { status });
const googleClient = new OAuth2Client();

function createSession(user) {
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN },
  );

  return {
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}

function hashToken(rawToken) {
  return createHash('sha256').update(rawToken).digest('hex');
}

function resolveFrontendOrigin() {
  const configured = env.APP_URL || env.CORS_ORIGIN.split(',')[0] || 'http://localhost:5173';
  return configured.trim().replace(/\/+$/, '');
}

export async function register({ email, password, name }) {
  const normalizedEmail = email.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (exists) throw err('Email sudah terdaftar', 400);

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email: normalizedEmail, password: hash, name: name.trim() },
    select: { id: true, email: true, name: true, role: true },
  });
  return createSession(user);
}

export async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true, role: true, password: true },
  });
  if (!user) throw err('Email atau password salah', 401);

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) throw err('Email atau password salah', 401);

  return createSession(user);
}

export async function googleLogin(credential) {
  if (!env.GOOGLE_CLIENT_ID) throw err('Login Google belum dikonfigurasi', 503);

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch (verificationError) {
    if (verificationError.response || verificationError.code) throw verificationError;
    throw err('Token Google tidak valid atau sudah kedaluwarsa', 401);
  }

  const profile = ticket.getPayload();
  if (!profile?.email || profile.email_verified !== true) {
    throw err('Akun Google harus memiliki email terverifikasi', 401);
  }

  const email = profile.email.toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, role: true },
  });
  if (existing) {
    return createSession(existing);
  }

  const password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      password,
      name: profile.name || null,
    },
    select: { id: true, email: true, name: true, role: true },
  });

  return createSession(user);
}

export async function getProfile(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });
  if (!user) throw err('User tidak ditemukan', 404);
  return user;
}

export async function requestPasswordReset(email) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    return { sent: true };
  }

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({
      where: {
        userId: user.id,
        OR: [{ usedAt: { not: null } }, { expiresAt: { lte: new Date() } }],
      },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  const resetUrl = `${resolveFrontendOrigin()}/reset-sandi?token=${encodeURIComponent(rawToken)}`;
  await sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl,
  });

  return { sent: true };
}

export async function verifyResetToken(token) {
  if (!token || typeof token !== 'string' || token.trim().length < 16) {
    throw err('Tautan reset kata sandi tidak valid.', 400);
  }
  const tokenHash = hashToken(token.trim());
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { email: true } } },
  });

  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw err('Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.', 400);
  }

  return { valid: true, email: record.user.email, expiresAt: record.expiresAt };
}

export async function resetPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw err('Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.', 400);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { password: passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { reset: true };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw err('User tidak ditemukan', 404);

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) throw err('Kata sandi saat ini tidak sesuai.', 400);

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { password: passwordHash },
  });

  return { changed: true };
}
