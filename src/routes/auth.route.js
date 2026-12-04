import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import adminAuthRoute from './admin-auth.route.js';
import { requireAuth } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleLoginSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.validator.js';

const router = Router();
const authLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: 'Terlalu banyak percobaan autentikasi. Tunggu 1 menit lalu coba lagi.',
});
const resetLimiter = createRateLimiter({
  windowMs: 5 * 60_000,
  max: 5,
  message: 'Terlalu banyak permintaan reset kata sandi. Tunggu beberapa menit.',
});

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/google', authLimiter, validate(googleLoginSchema), authController.googleLogin);
router.post('/forgot-password', resetLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.get('/reset-password/verify', resetLimiter, authController.verifyResetToken);
router.post('/reset-password', resetLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.post('/change-password', requireAuth, authLimiter, validate(changePasswordSchema), authController.changePassword);
router.get('/me', requireAuth, authController.me);
router.use('/admin', adminAuthRoute);

export default router;
