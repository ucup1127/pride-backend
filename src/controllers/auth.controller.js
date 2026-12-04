import * as authService from '../services/auth.service.js';
import { ok, created } from '../utils/response.js';

export async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    return created(res, result, 'Registrasi berhasil');
  } catch (e) { next(e); }
}

export async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    return ok(res, result, 'Login berhasil');
  } catch (e) { next(e); }
}

export async function googleLogin(req, res, next) {
  try {
    const result = await authService.googleLogin(req.body.credential);
    return ok(res, result, 'Login Google berhasil');
  } catch (e) { next(e); }
}

export async function me(req, res, next) {
  try { return ok(res, await authService.getProfile(req.user.sub)); }
  catch (e) { next(e); }
}

export async function forgotPassword(req, res, next) {
  try {
    await authService.requestPasswordReset(req.body.email);
    return ok(
      res,
      { requested: true },
      'Jika email terdaftar, tautan reset kata sandi telah dikirim ke email Anda.',
    );
  } catch (e) { next(e); }
}

export async function verifyResetToken(req, res, next) {
  try {
    return ok(res, await authService.verifyResetToken(req.query.token));
  } catch (e) { next(e); }
}

export async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body);
    return ok(res, { reset: true }, 'Kata sandi berhasil diperbarui. Silakan masuk.');
  } catch (e) { next(e); }
}

export async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.user.sub, req.body);
    return ok(res, { changed: true }, 'Kata sandi akun berhasil diperbarui.');
  } catch (e) { next(e); }
}
