import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignUserPackageSchema,
  createManualOrderSchema,
  rejectOrderSchema,
  submitTransferSchema,
  updatePaymentSettingsSchema,
  updateUserRoleSchema,
} from '../src/validators/payment.validator.js';

test('createManualOrderSchema accepts bank_transfer, qris, and ewallet', () => {
  for (const paymentMethod of ['bank_transfer', 'qris', 'ewallet']) {
    const parsed = createManualOrderSchema.parse({
      plan: 'premium',
      paymentMethod,
      phone: '081234567890',
    });
    assert.equal(parsed.paymentMethod, paymentMethod);
  }
});

test('updatePaymentSettingsSchema rejects dummy 0000000000 bank account when bankEnabled is true', () => {
  const result = updatePaymentSettingsSchema.safeParse({
    bankEnabled: true,
    bankName: 'BCA',
    bankAccountNumber: '0000000000',
    bankAccountHolder: 'Admin Pride',
    qrisEnabled: false,
    qrisLabel: 'QRIS',
    qrisMerchantName: '',
    qrisImageUrl: '',
    ewalletEnabled: false,
    ewalletName: '',
    ewalletNumber: '',
    ewalletAccountHolder: '',
  });
  assert.equal(result.success, false);
});

test('updatePaymentSettingsSchema accepts valid bank account and base64 QRIS image', () => {
  const result = updatePaymentSettingsSchema.safeParse({
    bankEnabled: true,
    bankName: 'BCA',
    bankAccountNumber: '1234567890',
    bankAccountHolder: 'Luthfi Yusuf',
    qrisEnabled: true,
    qrisLabel: 'QRIS',
    qrisMerchantName: 'Pride Studio',
    qrisImageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    ewalletEnabled: false,
    ewalletName: '',
    ewalletNumber: '',
    ewalletAccountHolder: '',
  });
  assert.equal(result.success, true);
});

test('rejectOrderSchema and updateUserRoleSchema validate admin actions', () => {
  assert.equal(rejectOrderSchema.safeParse({ note: 'ok' }).success, false);
  assert.equal(rejectOrderSchema.safeParse({ note: 'Mutasi tidak ditemukan.' }).success, true);
  assert.equal(updateUserRoleSchema.safeParse({ role: 'admin' }).success, true);
  assert.equal(updateUserRoleSchema.safeParse({ role: 'superadmin' }).success, false);
  assert.equal(assignUserPackageSchema.safeParse({ plan: 'exclusive' }).success, true);
  assert.equal(assignUserPackageSchema.safeParse({ plan: 'enterprise' }).success, false);
});

test('submitTransferSchema accepts optional valid proofImageUrl and rejects invalid schemes', () => {
  assert.equal(
    submitTransferSchema.safeParse({
      amount: 79000,
      senderName: 'Budi Santoso',
      reference: 'QRIS-123456',
      transferDate: new Date().toISOString(),
      proofImageUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    }).success,
    true,
  );
  assert.equal(
    submitTransferSchema.safeParse({
      amount: 79000,
      senderName: 'Budi Santoso',
      reference: 'QRIS-123456',
      transferDate: new Date().toISOString(),
      proofImageUrl: 'javascript:alert(1)',
    }).success,
    false,
  );
});
