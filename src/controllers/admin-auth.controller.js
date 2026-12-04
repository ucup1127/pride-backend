import * as adminAuthService from '../services/admin-auth.service.js';
import { ok } from '../utils/response.js';

export function getConfig(_req, res) {
  return ok(res, adminAuthService.getAdminAuthConfig());
}

export async function login(req, res, next) {
  try {
    const result = await adminAuthService.adminLogin(req.body, req);
    return ok(res, result, result.requiresTotp ? 'Verifikasi 2FA diperlukan' : 'Login admin berhasil');
  } catch (error) {
    next(error);
  }
}

export async function session(req, res, next) {
  try {
    return ok(res, await adminAuthService.getAdminSession(req.user.sub));
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res, next) {
  try {
    return ok(res, await adminAuthService.adminLogout(req.user.sub, req), 'Sesi admin diakhiri');
  } catch (error) {
    next(error);
  }
}

export async function setupTotp(req, res, next) {
  try {
    return ok(res, await adminAuthService.setupAdminTotp(req.user.sub), 'Rahasia 2FA dibuat');
  } catch (error) {
    next(error);
  }
}

export async function enableTotp(req, res, next) {
  try {
    return ok(res, await adminAuthService.enableAdminTotp(req.user.sub, req.body.totpCode, req), '2FA berhasil diaktifkan');
  } catch (error) {
    next(error);
  }
}

export async function disableTotp(req, res, next) {
  try {
    return ok(res, await adminAuthService.disableAdminTotp(req.user.sub, req.body, req), '2FA dinonaktifkan');
  } catch (error) {
    next(error);
  }
}
