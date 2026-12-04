import { z } from 'zod';

export const createWishSchema = z.object({
  undanganId: z.string().trim().min(1, 'ID undangan wajib diisi'),
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
  kehadiran: z.enum(['hadir', 'tidak_hadir', 'ragu']),
  ucapan: z.string().trim().min(2, 'Ucapan minimal 2 karakter').max(500),
});
