import { Router } from 'express';
import * as rsvpController from '../controllers/rsvp.controller.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { createRsvpSchema } from '../validators/rsvp.validator.js';

const router = Router();
const rsvpLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 12,
  message: 'Terlalu banyak pengiriman RSVP. Coba lagi sebentar lagi.',
});

router.get('/:undanganId', rsvpController.list);
router.post('/', rsvpLimiter, validate(createRsvpSchema), rsvpController.create);
export default router;
