import { Router } from 'express';
import { prisma } from '../config/database.js';
import { ok } from '../utils/response.js';

const router = Router();
router.get('/', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok(res, { uptime: process.uptime(), database: 'connected' }, 'Server sehat');
  } catch (error) {
    next(Object.assign(new Error('Koneksi database gagal'), { status: 503 }));
  }
});

export default router;
