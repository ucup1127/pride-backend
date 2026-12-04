import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export const googleLoginSchema = z.object({
  credential: z.string().min(1, 'Token Google wajib diisi'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Token reset tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Kata sandi saat ini wajib diisi'),
  newPassword: z.string().min(6, 'Kata sandi baru minimal 6 karakter').max(128),
});
