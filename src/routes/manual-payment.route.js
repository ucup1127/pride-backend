import { Router } from 'express';
import * as controller from '../controllers/manual-payment.controller.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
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

router.get('/admin/summary', requireAdmin, controller.getAdminSummary);
router.get('/admin/orders', requireAdmin, controller.listAdminOrders);
router.post('/admin/orders/:id/approve', requireAdmin, controller.approveOrder);
router.post('/admin/orders/:id/reject', requireAdmin, validate(rejectOrderSchema), controller.rejectOrder);
router.post('/admin/orders/:id/refund', requireAdmin, validate(refundSchema), controller.refundOrder);

router.get('/admin/users', requireAdmin, controller.listAdminUsers);
router.patch('/admin/users/:id/role', requireAdmin, validate(updateUserRoleSchema), controller.updateAdminUserRole);
router.post('/admin/users/:id/reset-link', requireAdmin, controller.createAdminResetLink);
router.post('/admin/users/:id/package', requireAdmin, validate(assignUserPackageSchema), controller.assignAdminUserPackage);
router.get('/admin/invitations', requireAdmin, controller.listAdminInvitations);
router.get('/admin/payment-settings', requireAdmin, controller.getAdminPaymentSettings);
router.put('/admin/payment-settings', requireAdmin, validate(updatePaymentSettingsSchema), controller.updateAdminPaymentSettings);
router.get('/admin/audit-logs', requireAdmin, controller.listAuditLogs);

export default router;
