import { z } from 'zod';

const IMAGE_URL_REGEX = /^(?:https?:\/\/|\/|data:image\/(?:png|jpeg|jpg|webp|svg\+xml);base64,)/i;

export const createManualOrderSchema = z.object({
  plan: z.enum(['basic', 'premium', 'exclusive']),
  paymentMethod: z.enum(['bank_transfer', 'qris', 'ewallet']),
  phone: z.string().regex(/^(?:\+?62|0)?8\d{8,12}$/, 'Masukkan nomor WhatsApp Indonesia yang valid'),
});

export const submitTransferSchema = z.object({
  amount: z.coerce.number().int().positive(),
  senderName: z.string().trim().min(2).max(120),
  reference: z.string().trim().min(3).max(120),
  transferDate: z.string().datetime(),
  proofImageUrl: z
    .string()
    .trim()
    .max(3_000_000, 'Ukuran gambar bukti bayar terlalu besar (maksimal ~2 MB)')
    .optional()
    .default('')
    .refine((value) => !value || IMAGE_URL_REGEX.test(value), {
      message: 'Bukti pembayaran harus berupa URL atau gambar PNG/JPG/WEBP.',
    }),
});

export const assignUserPackageSchema = z.object({
  plan: z.enum(['basic', 'premium', 'exclusive']),
});

export const refundSchema = z.object({
  refundAmount: z.coerce.number().int().nonnegative(),
  adminFee: z.coerce.number().int().nonnegative(),
  note: z.string().trim().min(3).max(500),
});

export const rejectOrderSchema = z.object({
  note: z.string().trim().min(3, 'Alasan penolakan minimal 3 karakter').max(500),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['user', 'admin']),
});

export const updatePaymentSettingsSchema = z
  .object({
    bankEnabled: z.boolean(),
    bankName: z.string().trim().max(80).default(''),
    bankAccountNumber: z.string().trim().max(60).default(''),
    bankAccountHolder: z.string().trim().max(120).default(''),
    qrisEnabled: z.boolean(),
    qrisLabel: z.string().trim().max(80).default('QRIS'),
    qrisMerchantName: z.string().trim().max(120).default(''),
    qrisImageUrl: z
      .string()
      .trim()
      .max(3_000_000, 'Ukuran gambar QRIS terlalu besar (maksimal ~2 MB)')
      .default('')
      .refine((value) => !value || IMAGE_URL_REGEX.test(value), {
        message: 'Gambar QRIS harus berupa URL http(s) atau file gambar PNG/JPG/WEBP/SVG.',
      }),
    ewalletEnabled: z.boolean().default(false),
    ewalletName: z.string().trim().max(80).default(''),
    ewalletNumber: z.string().trim().max(60).default(''),
    ewalletAccountHolder: z.string().trim().max(120).default(''),
  })
  .superRefine((data, ctx) => {
    if (data.bankEnabled) {
      if (!data.bankName) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['bankName'], message: 'Nama bank wajib diisi saat transfer bank aktif.' });
      }
      if (!data.bankAccountNumber || data.bankAccountNumber === '0000000000') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['bankAccountNumber'], message: 'Nomor rekening bank asli wajib diisi.' });
      }
      if (!data.bankAccountHolder) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['bankAccountHolder'], message: 'Nama pemilik rekening wajib diisi.' });
      }
    }
    if (data.qrisEnabled && !data.qrisImageUrl) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['qrisImageUrl'], message: 'Unggah atau masukkan gambar QRIS saat QRIS diaktifkan.' });
    }
    if (data.ewalletEnabled) {
      if (!data.ewalletName) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ewalletName'], message: 'Nama e-wallet wajib diisi saat e-wallet aktif.' });
      }
      if (!data.ewalletNumber) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ewalletNumber'], message: 'Nomor e-wallet wajib diisi.' });
      }
      if (!data.ewalletAccountHolder) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ewalletAccountHolder'], message: 'Nama pemilik e-wallet wajib diisi.' });
      }
    }
  });
