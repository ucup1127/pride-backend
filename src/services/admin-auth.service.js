import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateTotpSecret,
  safeCompareStrings,
  verifyTotpToken,
} from '../utils/totp.js';
import { recordAdminAudit } from './audit.service.js';

const err = (msg, status) => Object.assign(new Error(msg), { status });
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function signAdminSession(user) {
  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      tv: user.adminTokenVersion,
      tokenType: 'admin',
    },
    env.JWT_SECRET,
    {
      expiresIn: env.ADMIN_JWT_EXPIRES_IN,
      audience: 'pride-admin',
    },
  );

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      totpEnabled: Boolean(user.adminTotpEnabled),
    },
  };
}

async function registerFailure(user, req, reason) {
  if (!user || user.role !== 'admin') return;

  const nextAttempts = (user.adminFailedAttempts || 0) + 1;
  const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      adminFailedAttempts: nextAttempts,
      ...(shouldLock ? { adminLockedUntil: new Date(Date.now() + LOCK_DURATION_MS) } : {}),
    },
  });

  await recordAdminAudit({
    adminId: user.id,
    action: shouldLock ? 'ADMIN_LOGIN_LOCKED' : 'ADMIN_LOGIN_FAILED',
    req,
    detail: `${reason} (percobaan ke-${nextAttempts})`,
  });
}

export function getAdminAuthConfig() {
  return {
    requiresSecurityCode: Boolean(env.ADMIN_SECURITY_CODE),
  };
}

export async function adminLogin({ email, password, securityCode = '', totpCode = '' }, req) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  if (!user || user.role !== 'admin') {
    await recordAdminAudit({
      adminId: null,
      action: 'ADMIN_LOGIN_DENIED',
      targetId: normalizedEmail,
      req,
      detail: 'Percobaan login admin dari akun non-admin atau tidak terdaftar.',
    });
    throw err('Kredensial admin tidak valid.', 401);
  }

  if (user.adminLockedUntil && user.adminLockedUntil > new Date()) {
    const minutesLeft = Math.max(1, Math.ceil((user.adminLockedUntil.getTime() - Date.now()) / 60_000));
    throw err(`Akun admin terkunci sementara untuk keamanan. Coba lagi dalam ${minutesLeft} menit.`, 423);
  }

  const passwordValid = await bcrypt.compare(password, user.password);
  if (!passwordValid) {
    await registerFailure(user, req, 'Kata sandi salah');
    throw err('Kredensial admin tidak valid.', 401);
  }

  if (env.ADMIN_SECURITY_CODE && !safeCompareStrings(securityCode.trim(), env.ADMIN_SECURITY_CODE.trim())) {
    await registerFailure(user, req, 'Kode keamanan admin salah');
    throw err('Kredensial atau kode keamanan admin tidak valid.', 401);
  }

  if (user.adminTotpEnabled) {
    if (!totpCode) {
      return {
        requiresTotp: true,
        message: 'Masukkan kode 6 digit dari aplikasi Authenticator Anda.',
      };
    }

    const secret = decryptSecret(user.adminTotpSecret);
    if (!secret || !verifyTotpToken(secret, totpCode)) {
      await registerFailure(user, req, 'Kode TOTP 2FA tidak valid');
      throw err('Kode Authenticator 6 digit tidak valid.', 401);
    }
  }

  const needsReset = (user.adminFailedAttempts || 0) > 0 || user.adminLockedUntil !== null;
  const auditPromise = recordAdminAudit({
    adminId: user.id,
    action: 'ADMIN_LOGIN_SUCCESS',
    req,
    detail: user.adminTotpEnabled ? 'Login admin dengan 2FA TOTP' : 'Login admin terverifikasi',
  });

  const [updated] = needsReset
    ? await Promise.all([
        prisma.user.update({
          where: { id: user.id },
          data: {
            adminFailedAttempts: 0,
            adminLockedUntil: null,
          },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            adminTokenVersion: true,
            adminTotpEnabled: true,
          },
        }),
        auditPromise,
      ])
    : [user, await auditPromise];

  return signAdminSession(updated);
}

export async function getAdminSession(adminId) {
  const user = await prisma.user.findUnique({
    where: { id: adminId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      adminTotpEnabled: true,
      createdAt: true,
    },
  });
  if (!user || user.role !== 'admin') throw err('Akses admin tidak valid', 403);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    totpEnabled: Boolean(user.adminTotpEnabled),
    createdAt: user.createdAt,
  };
}

export async function adminLogout(adminId, req) {
  await prisma.user.update({
    where: { id: adminId },
    data: { adminTokenVersion: { increment: 1 } },
  });
  await recordAdminAudit({
    adminId,
    action: 'ADMIN_LOGOUT_ALL',
    req,
    detail: 'Seluruh sesi token admin dicabut.',
  });
  return { loggedOut: true };
}

export async function setupAdminTotp(adminId) {
  const user = await prisma.user.findUnique({
    where: { id: adminId },
    select: { id: true, email: true, role: true },
  });
  if (!user || user.role !== 'admin') throw err('Akses admin ditolak', 403);

  const secret = generateTotpSecret();
  await prisma.user.update({
    where: { id: adminId },
    data: {
      adminTotpSecret: encryptSecret(secret),
    },
  });

  return {
    secret,
    otpAuthUri: buildOtpAuthUri({ secret, email: user.email }),
  };
}

export async function enableAdminTotp(adminId, totpCode, req) {
  const user = await prisma.user.findUnique({
    where: { id: adminId },
    select: { id: true, role: true, adminTotpSecret: true },
  });
  if (!user || user.role !== 'admin') throw err('Akses admin ditolak', 403);

  const secret = decryptSecret(user.adminTotpSecret);
  if (!secret) {
    throw err('Silakan buat kode rahasia 2FA terlebih dahulu.', 400);
  }
  if (!verifyTotpToken(secret, totpCode)) {
    throw err('Kode 6 digit Authenticator tidak sesuai. Pastikan jam perangkat sinkron.', 400);
  }

  await prisma.user.update({
    where: { id: adminId },
    data: { adminTotpEnabled: true },
  });

  await recordAdminAudit({
    adminId,
    action: 'ADMIN_2FA_ENABLED',
    req,
    detail: 'Autentikasi dua faktor (TOTP) diaktifkan.',
  });

  return { totpEnabled: true };
}

export async function disableAdminTotp(adminId, { password, totpCode }, req) {
  const user = await prisma.user.findUnique({ where: { id: adminId } });
  if (!user || user.role !== 'admin') throw err('Akses admin ditolak', 403);
  if (!user.adminTotpEnabled) throw err('2FA belum aktif.', 400);

  const passwordValid = await bcrypt.compare(password, user.password);
  if (!passwordValid) throw err('Kata sandi tidak sesuai.', 401);

  const secret = decryptSecret(user.adminTotpSecret);
  if (!secret || !verifyTotpToken(secret, totpCode)) {
    throw err('Kode 6 digit Authenticator tidak valid.', 401);
  }

  await prisma.user.update({
    where: { id: adminId },
    data: {
      adminTotpEnabled: false,
      adminTotpSecret: null,
    },
  });

  await recordAdminAudit({
    adminId,
    action: 'ADMIN_2FA_DISABLED',
    req,
    detail: 'Autentikasi dua faktor (TOTP) dinonaktifkan.',
  });

  return { totpEnabled: false };
}
