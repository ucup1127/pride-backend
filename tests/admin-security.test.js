import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateTotpCode,
  generateTotpSecret,
  safeCompareStrings,
  verifyTotpToken,
} from '../src/utils/totp.js';
import { requireAdmin } from '../src/middlewares/auth.js';
import { env } from '../src/config/env.js';

test('TOTP secret generation, AES-GCM encryption, and RFC 6238 code verification work reliably', () => {
  const secret = generateTotpSecret();
  assert.equal(secret.length, 32);
  assert.match(secret, /^[A-Z2-7]+$/);

  const encrypted = encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted), secret);

  const now = Date.now();
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpToken(secret, code, { timeMs: now }), true);
  assert.equal(verifyTotpToken(secret, '000000', { timeMs: now, window: 0 }), code === '000000');

  const uri = buildOtpAuthUri({ secret, email: 'owner@bypride.studio' });
  assert.match(uri, /^otpauth:\/\/totp\//);
  assert.match(uri, /owner%40bypride\.studio/);

  assert.equal(safeCompareStrings('abc123', 'abc123'), true);
  assert.equal(safeCompareStrings('abc123', 'abc124'), false);
  assert.equal(safeCompareStrings('abc', 'abcd'), false);
});

test('requireAdmin rejects standard customer JWT even if role claim is admin', async () => {
  const customerToken = jwt.sign(
    { sub: 'user-1', email: 'user@example.com', role: 'admin' },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );

  let statusCode = null;
  let body = null;
  let nextCalled = false;

  const req = { headers: { authorization: `Bearer ${customerToken}` } };
  const res = {
    status(code) {
      statusCode = code;
      return {
        json(payload) {
          body = payload;
          return payload;
        },
      };
    },
  };

  await requireAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.equal(body.success, false);
});
