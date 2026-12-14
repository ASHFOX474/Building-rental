import { rateLimit } from 'express-rate-limit';
import { readAdminCredential } from '../services/dbService.js';
import { ADMIN_COOKIE, verifyAdminSession } from '../services/adminAuthService.js';

const trustedOrigins = () => [process.env.CLIENT_ORIGIN, process.env.RENDER_EXTERNAL_URL]
  .filter(Boolean)
  .map((value) => {
    try { return new URL(value).origin; } catch { return ''; }
  });

export function requestOrigin(req) {
  const host = req.get('host') || '';
  if (!/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::[0-9]+)?$/i.test(host)) return '';
  try {
    return new URL(`${req.secure ? 'https' : 'http'}://${host}`).origin;
  } catch {
    return '';
  }
}

export function isTrustedOrigin(origin, req) {
  return trustedOrigins().includes(origin) || Boolean(req && requestOrigin(req) === origin);
}

export function protectAdminAction(req, res, next) {
  const origin = req.get('origin');
  if (
    req.get('x-requested-with') !== 'MoniLodge' ||
    (origin && !isTrustedOrigin(origin, req))
  ) {
    return res.status(403).json({ ok: false, code: 'INVALID_ORIGIN', message: 'Request origin is not allowed.' });
  }
  next();
}

export function noStore(_req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  next();
}

export async function authenticatedCredential(req) {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (!token) return null;
  const { credential } = await readAdminCredential();
  return verifyAdminSession(token, credential) ? credential : null;
}

export async function requireAdmin(req, res, next) {
  try {
    req.adminCredential = await authenticatedCredential(req);
    if (!req.adminCredential) {
      return res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Admin authentication required.',
        messageBn: 'অনুগ্রহ করে অ্যাডমিন পিন দিয়ে লগইন করুন।',
      });
    }
    next();
  } catch (error) {
    next(error);
  }
}

function limit(options) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      ok: false,
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
      messageBn: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    },
    ...options,
  });
}

export function apiLimiter() {
  return limit({ windowMs: 60_000, limit: 300, identifier: 'api' });
}

export function mediaLimiter() {
  return limit({ windowMs: 60_000, limit: 180, identifier: 'media' });
}

export const loginIpLimiter = limit({
  windowMs: 15 * 60_000,
  limit: 8,
  identifier: 'admin-login-ip',
  skipSuccessfulRequests: true,
});

export const loginAccountLimiter = limit({
  windowMs: 15 * 60_000,
  limit: 30,
  identifier: 'admin-login-account',
  keyGenerator: () => 'owner',
  skipSuccessfulRequests: true,
});

export const driveWriteLimiter = limit({
  windowMs: 60_000,
  limit: 60,
  identifier: 'drive-admin',
  keyGenerator: () => 'owner',
});
