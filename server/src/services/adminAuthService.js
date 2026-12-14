import { createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const deriveKey = promisify(scrypt);
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const hashPattern = /^scrypt:([a-f0-9]{32}):([a-f0-9]{64})$/;
const bcryptPattern = /^\$2[aby]\$(?:1[0-6])\$[./A-Za-z0-9]{53}$/;
const sessionLifetime = 30 * 24 * 60 * 60;
const fallbackSessionKey = randomBytes(32);
const banglaDigits = '০১২৩৪৫৬৭৮৯';
let warnedAboutSessionKey = false;

export const ADMIN_COOKIE = 'moni_lodge_admin_session';

export function normalizePin(value) {
  if (typeof value !== 'string') return '';
  const normalized = value.trim().replace(/[০-৯]/g, (digit) => String(banglaDigits.indexOf(digit)));
  return normalized.length >= 4 && normalized.length <= 32 ? normalized : '';
}

export function getAdminCredential(stored) {
  if (typeof stored === 'string' && hashPattern.test(stored)) return stored;
  const legacy = normalizePin(stored);
  if (legacy && legacy !== '1234') return legacy;
  const bootstrap = process.env.ADMIN_PIN_HASH?.trim() || '';
  return hashPattern.test(bootstrap) || bcryptPattern.test(bootstrap) ? bootstrap : '';
}

export async function hashAdminPin(pin) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(pin, salt, 32, scryptOptions);
  return `scrypt:${salt}:${key.toString('hex')}`;
}

export async function verifyAdminPin(pin, credential) {
  if (!pin || pin === '1234' || !credential) return false;
  const match = hashPattern.exec(credential);
  if (match) {
    const actual = await deriveKey(pin, match[1], 32, scryptOptions);
    return timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
  }
  if (bcryptPattern.test(credential)) {
    return Buffer.byteLength(pin) <= 72 && await bcrypt.compare(pin, credential);
  }

  const actual = Buffer.from(pin);
  const expected = Buffer.from(credential);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isStoredPinHash(value) {
  return typeof value === 'string' && hashPattern.test(value);
}

function databaseSessionKey() {
  try {
    const url = new URL(process.env.DATABASE_URL || '');
    const password = decodeURIComponent(url.password);
    if (url.hostname.endsWith('.neon.tech') && Buffer.byteLength(password) >= 16) {
      return Buffer.from(hkdfSync('sha256', password, url.hostname, 'moni-lodge-session-v1', 32));
    }
  } catch {
    // Database configuration is validated by the database layer.
  }
  return null;
}

function sessionKey() {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && Buffer.byteLength(configured) >= 32) return configured;
  const derived = databaseSessionKey();
  if (derived) return derived;
  if (!warnedAboutSessionKey) {
    warnedAboutSessionKey = true;
    console.warn('[auth] Using a process-local session key. Configure a unique JWT_SECRET of at least 32 bytes for persistent sessions.');
  }
  return fallbackSessionKey;
}

function credentialVersion(key, credential) {
  return createHmac('sha256', key).update('moni-lodge-credential:').update(credential).digest('hex');
}

function cookieOptions(req) {
  return { httpOnly: true, secure: req.secure || Boolean(process.env.RENDER), sameSite: 'strict', path: '/api' };
}

export function setAdminSession(req, res, credential) {
  const key = sessionKey();
  const token = jwt.sign({ version: credentialVersion(key, credential) }, key, {
    algorithm: 'HS256',
    issuer: 'moni-lodge',
    audience: 'moni-lodge-admin',
    expiresIn: sessionLifetime,
  });
  res.cookie(ADMIN_COOKIE, token, { ...cookieOptions(req), maxAge: sessionLifetime * 1000 });
}

export function clearAdminSession(req, res) {
  res.clearCookie(ADMIN_COOKIE, cookieOptions(req));
}

export function verifyAdminSession(token, credential) {
  if (!token || !credential) return false;
  try {
    const key = sessionKey();
    const payload = jwt.verify(token, key, {
      algorithms: ['HS256'],
      issuer: 'moni-lodge',
      audience: 'moni-lodge-admin',
    });
    return payload.version === credentialVersion(key, credential);
  } catch {
    return false;
  }
}
