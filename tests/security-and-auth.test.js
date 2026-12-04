import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../src/validators/auth.validator.js';
import { createWishSchema } from '../src/validators/wish.validator.js';
import { createRateLimiter } from '../src/middlewares/rateLimit.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';

test('auth validators normalize email to lowercase and validate password reset payloads', () => {
  const reg = registerSchema.parse({
    email: '  User.Test@Example.COM ',
    password: 'password123',
    name: '  User Test ',
  });
  assert.equal(reg.email, 'user.test@example.com');
  assert.equal(reg.name, 'User Test');

  const login = loginSchema.parse({
    email: 'USER@EXAMPLE.COM',
    password: 'secret',
  });
  assert.equal(login.email, 'user@example.com');

  assert.equal(forgotPasswordSchema.safeParse({ email: 'not-an-email' }).success, false);
  assert.equal(resetPasswordSchema.safeParse({ token: 'short', password: '123' }).success, false);
  assert.equal(
    resetPasswordSchema.safeParse({
      token: 'a1b2c3d4e5f6a1b2c3d4e5f6',
      password: 'newpassword123',
    }).success,
    true,
  );

  assert.equal(changePasswordSchema.safeParse({ currentPassword: '', newPassword: '123' }).success, false);
  assert.equal(
    changePasswordSchema.safeParse({
      currentPassword: 'oldpassword',
      newPassword: 'newpassword123',
    }).success,
    true,
  );
});

test('createWishSchema validates wish payload strictly', () => {
  assert.equal(createWishSchema.safeParse({}).success, false);
  assert.equal(
    createWishSchema.safeParse({
      undanganId: 'und-1',
      nama: 'Budi',
      kehadiran: 'hadir',
      ucapan: 'Selamat berbahagia selalu!',
    }).success,
    true,
  );
  assert.equal(
    createWishSchema.safeParse({
      undanganId: 'und-1',
      nama: 'Budi',
      kehadiran: 'invalid_status',
      ucapan: 'Selamat!',
    }).success,
    false,
  );
});

test('createRateLimiter blocks requests after max threshold', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2, message: 'Terlalu cepat' });
  let nextCount = 0;
  let lastStatus = null;
  let lastBody = null;

  const req = { ip: '127.0.0.1' };
  const res = {
    status(code) {
      lastStatus = code;
      return {
        json(body) {
          lastBody = body;
          return body;
        },
      };
    },
  };

  limiter(req, res, () => { nextCount += 1; });
  limiter(req, res, () => { nextCount += 1; });
  limiter(req, res, () => { nextCount += 1; });

  assert.equal(nextCount, 2);
  assert.equal(lastStatus, 429);
  assert.equal(lastBody.message, 'Terlalu cepat');
});

test('errorHandler preserves explicit status error messages', () => {
  let capturedStatus = null;
  let capturedBody = null;
  const res = {
    status(code) {
      capturedStatus = code;
      return {
        json(body) {
          capturedBody = body;
          return body;
        },
      };
    },
  };

  const err = Object.assign(new Error('Pesanan tidak ditemukan'), { status: 404 });
  errorHandler(err, {}, res, () => {});
  assert.equal(capturedStatus, 404);
  assert.equal(capturedBody.message, 'Pesanan tidak ditemukan');
});
