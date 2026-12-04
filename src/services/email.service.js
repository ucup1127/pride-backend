import { env } from '../config/env.js';
import { info, warn } from '../utils/logger.js';

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV !== 'production') {
      info(`[DEV RESET PASSWORD -> ${to}] ${resetUrl}`);
      return { delivered: false, provider: 'console', simulated: true };
    }
    warn(`RESEND_API_KEY belum dikonfigurasi; email reset sandi ke ${to} tidak terkirim.`);
    return { delivered: false, provider: 'none' };
  }

  const greeting = name ? `Halo ${name},` : 'Halo,';
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #2a2926;">
      <h2 style="margin-bottom: 8px;">Reset Kata Sandi Akun Pride</h2>
      <p>${greeting}</p>
      <p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Pride Anda.</p>
      <p>
        <a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#8a6d3b;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">
          Atur Ulang Kata Sandi
        </a>
      </p>
      <p>Tautan ini berlaku selama 30 menit dan hanya dapat digunakan satu kali.</p>
      <p>Jika Anda tidak merasa meminta reset kata sandi, abaikan email ini.</p>
    </div>
  `;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [to],
      subject: 'Reset Kata Sandi Akun Pride',
      html,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    warn('Gagal mengirim email reset kata sandi via Resend:', response.status, body);
    return { delivered: false, provider: 'resend' };
  }

  return { delivered: true, provider: 'resend' };
}
