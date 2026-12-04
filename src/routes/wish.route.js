import { Router } from 'express';
import * as wishController from '../controllers/wish.controller.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { createWishSchema } from '../validators/wish.validator.js';

const router = Router();
const wishLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 12,
  message: 'Terlalu banyak pengiriman ucapan. Coba lagi sebentar lagi.',
});

router.get('/:undanganId', wishController.list);
router.post('/', wishLimiter, validate(createWishSchema), wishController.create);

export default router;
