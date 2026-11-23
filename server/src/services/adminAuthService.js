import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Convert Bangla numerals (০-৯) to ASCII digits (0-9) while preserving letters/symbols. */
export function toAsciiDigitsServer(value) {
  return String(value ?? '').replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/**
 * Derive a deterministic signing secret tied to server config + current Admin PIN.
 * - Remains stable across Render.com restarts/re-deploys (so installed Admin PWAs stay logged in)
 * - Automatically invalidates old tokens whenever the Admin PIN/password is changed
 */
function deriveSigningSecret(activePin) {
  const base =
    process.env.JWT_SECRET ||
    process.env.DATABASE_URL ||
    'moni-lodge-local-fallback-secret';
  return crypto
    .createHash('sha256')
    .update(`moni-lodge-admin-v1::${base}::${String(activePin || '').trim()}`)
    .digest('hex');
}

/** Compare user-entered PIN/password against stored Neon DB admin_pin (supporting Bangla digits). */
export function verifyPinMatch(enteredPin, storedPin) {
  const entered = String(enteredPin || '').trim();
  const stored = String(storedPin || '1234').trim();
  if (!entered || !stored) return false;
  return (
    entered === stored ||
    toAsciiDigitsServer(entered) === toAsciiDigitsServer(stored)
  );
}

/** Issue a persistent signed JWT for authenticated Admin sessions. */
export function signAdminToken(activePin) {
  return jwt.sign({ role: 'admin' }, deriveSigningSecret(activePin));
}

/** Validate a Bearer JWT against the currently active Admin PIN. */
export function verifyAdminToken(token, activePin) {
  if (!token || typeof token !== 'string') return false;
  try {
    const decoded = jwt.verify(token.trim(), deriveSigningSecret(activePin));
    return decoded?.role === 'admin';
  } catch {
    return false;
  }
}

/** Extract Bearer token from an Express request's Authorization header. */
export function extractBearerToken(req) {
  const header = String(req.headers?.authorization || '').trim();
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}
