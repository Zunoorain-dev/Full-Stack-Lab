// Passwords: scrypt + random salt.
// Tokens: a small signed token (like a JWT) made with HMAC-SHA256:
//   base64url(payload) + "." + base64url(signature)
// The server keeps no session table; logging out bumps users.token_version,
// which makes every older token invalid.

import { randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';

const TOKEN_TTL_SECONDS = 2 * 60 * 60; // 2 hours

// In production set TOKEN_SECRET in the environment.
const SECRET = process.env.TOKEN_SECRET || 'kaarigar-dev-secret-change-me';

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const sign = (data) => createHmac('sha256', SECRET).update(data).digest('base64url');

export function createToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: user.id, role: user.role, ver: user.token_version, iat: now, exp: now + TOKEN_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return { token: `${body}.${sign(body)}`, expiresIn: TOKEN_TTL_SECONDS };
}

/** Returns the payload, or null if the token is forged, malformed or expired. */
export function readToken(token) {
  const [body, signature] = String(token).split('.');
  if (!body || !signature) return null;

  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
