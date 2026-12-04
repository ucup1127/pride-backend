import { prisma } from '../config/database.js';
import { warn } from '../utils/logger.js';

export function extractRequestMeta(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  const ip = typeof forwarded === 'string'
    ? forwarded.split(',')[0].trim()
    : (req?.ip || '');
  const userAgent = typeof req?.headers?.['user-agent'] === 'string'
    ? req.headers['user-agent'].slice(0, 240)
    : '';
  return { ipAddress: ip || null, userAgent: userAgent || null };
}

export async function recordAdminAudit({ adminId = null, action, targetId = null, req = null, detail = '' }) {
  try {
    const meta = extractRequestMeta(req);
    await prisma.adminAuditLog.create({
      data: {
        adminId,
        action,
        targetId: targetId ? String(targetId) : null,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        detail: detail ? String(detail).slice(0, 500) : null,
      },
    });
  } catch (err) {
    warn('Gagal mencatat audit log admin:', err.message);
  }
}

export async function listAdminAuditLogs({ page = 1, pageSize = 20 } = {}) {
  const [logs, total] = await prisma.$transaction([
    prisma.adminAuditLog.findMany({
      include: {
        admin: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.adminAuditLog.count(),
  ]);

  return { logs, total, page, pageSize };
}
