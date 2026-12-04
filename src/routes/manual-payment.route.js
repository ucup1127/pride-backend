import { Router } from 'express';
import * as controller from '../controllers/manual-payment.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  assignUserPackageSchema,
  createManualOrderSchema,
  refundSchema,
  rejectOrderSchema,
  submitTransferSchema,
  updatePaymentSettingsSchema,
  updateUserRoleSchema,
} from '../validators/payment.validator.js';

const router = Router();

router.get('/options', controller.getPaymentOptions);
router.post('/orders', requireAuth, validate(createManualOrderSchema), controller.createOrder);
router.get('/orders/:id', requireAuth, controller.getOrder);
router.post('/orders/:id/cancel', requireAuth, controller.cancelOrder);
router.post('/orders/:id/transfer', requireAuth, validate(submitTransferSchema), controller.submitTransfer);
router.get('/access', requireAuth, controller.getAccess);

router.get('/admin/summary', requireAuth, requireRole('admin'), controller.getAdminSummary);
router.get('/admin/orders', requireAuth, requireRole('admin'), controller.listAdminOrders);
router.post('/admin/orders/:id/approve', requireAuth, requireRole('admin'), controller.approveOrder);
router.post('/admin/orders/:id/reject', requireAuth, requireRole('admin'), validate(rejectOrderSchema), controller.rejectOrder);
router.post('/admin/orders/:id/refund', requireAuth, requireRole('admin'), validate(refundSchema), controller.refundOrder);

router.get('/admin/users', requireAuth, requireRole('admin'), controller.listAdminUsers);
router.patch('/admin/users/:id/role', requireAuth, requireRole('admin'), validate(updateUserRoleSchema), controller.updateAdminUserRole);
router.post('/admin/users/:id/reset-link', requireAuth, requireRole('admin'), controller.createAdminResetLink);
router.post('/admin/users/:id/package', requireAuth, requireRole('admin'), validate(assignUserPackageSchema), controller.assignAdminUserPackage);
router.get('/admin/invitations', requireAuth, requireRole('admin'), controller.listAdminInvitations);
router.get('/admin/payment-settings', requireAuth, requireRole('admin'), controller.getAdminPaymentSettings);
router.put('/admin/payment-settings', requireAuth, requireRole('admin'), validate(updatePaymentSettingsSchema), controller.updateAdminPaymentSettings);

export default router;
