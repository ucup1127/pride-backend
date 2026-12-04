import { Router } from 'express';
import { z } from 'zod';
import * as adminAuthController from '../controllers/admin-auth.controller.js';
import { requireAdmin } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';

const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
  securityCode: z.string().max(128).optional().default(''),
  totpCode: z.string().max(12).optional().default(''),
});

const enableTotpSchema = z.object({
  totpCode: z.string().trim().regex(/^\d{6}$/, 'Kode Authenticator harus 6 digit'),
});

const disableTotpSchema = z.object({
  password: z.string().min(1, 'Kata sandi wajib diisi'),
  totpCode: z.string().trim().regex(/^\d{6}$/, 'Kode Authenticator harus 6 digit'),
});

const strictAdminLoginLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 6,
  message: 'Terlalu banyak percobaan masuk admin dari alamat ini. Coba lagi dalam 15 menit.',
  keyGenerator: (req) => `admin-login:${req.ip || 'unknown'}`,
});

const router = Router();

router.get('/config', adminAuthController.getConfig);
router.post('/login', strictAdminLoginLimiter, validate(adminLoginSchema), adminAuthController.login);
router.get('/session', requireAdmin, adminAuthController.session);
router.post('/logout', requireAdmin, adminAuthController.logout);
router.post('/2fa/setup', requireAdmin, adminAuthController.setupTotp);
router.post('/2fa/enable', requireAdmin, validate(enableTotpSchema), adminAuthController.enableTotp);
router.post('/2fa/disable', requireAdmin, validate(disableTotpSchema), adminAuthController.disableTotp);

export default router;
