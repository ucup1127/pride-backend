import jwt from 'jsonwebtoken';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { fail } from '../utils/response.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return fail(res, 401, 'Token tidak ada');
  try {
    req.user = jwt.verify(token, env.JWT_SECRET);
    next();
  } catch {
    return fail(res, 401, 'Token tidak valid / kadaluarsa');
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return fail(res, 403, 'Akses ditolak');
    next();
  };
}

export async function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return fail(res, 401, 'Sesi admin diperlukan. Silakan masuk melalui portal admin.');

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { audience: 'pride-admin' });
  } catch {
    return fail(res, 401, 'Sesi admin tidak valid atau telah kedaluwarsa.');
  }

  if (payload?.tokenType !== 'admin' || !payload?.sub) {
    return fail(res, 403, 'Token ini tidak memiliki otorisasi admin.');
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        adminTokenVersion: true,
        adminLockedUntil: true,
        adminTotpEnabled: true,
        createdAt: true,
      },
    });

    if (!user || user.role !== 'admin') {
      return fail(res, 403, 'Akses pemilik/admin tidak aktif pada akun ini.');
    }
    if (user.adminTokenVersion !== payload.tv) {
      return fail(res, 401, 'Sesi admin telah dicabut. Silakan masuk kembali.');
    }
    if (user.adminLockedUntil && user.adminLockedUntil > new Date()) {
      return fail(res, 423, 'Akun admin terkunci sementara karena terlalu banyak percobaan gagal.');
    }

    req.user = {
      sub: user.id,
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      totpEnabled: Boolean(user.adminTotpEnabled),
      createdAt: user.createdAt,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}
