import { isDbConfigured } from '../config/db.js';
import {
  getHydratedState,
  sanitizeStateForPublic,
  updateUnitInDb,
  upsertPaymentInDb,
  deletePaymentInDb,
  createFloorInDb,
  updateFloorInDb,
  deleteFloorInDb,
  updateSettingsInDb,
  restoreFullStateInDb,
  upsertMonthlyExpenseInDb,
} from '../services/dbService.js';
import {
  extractBearerToken,
  signAdminToken,
  verifyAdminToken,
  verifyPinMatch,
} from '../services/adminAuthService.js';

function sendDbError(res, err) {
  if (err?.code === 'DB_NOT_CONFIGURED' || !isDbConfigured()) {
    return res.status(503).json({
      ok: false,
      code: 'DB_NOT_CONFIGURED',
      message: 'DATABASE_URL is not configured in server/.env',
      messageBn: 'ডাটাবেজ সংযোগ (DATABASE_URL) কনফিগার করা নেই।',
    });
  }

  const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
  console.error('[db route error]', err?.message || err);
  return res.status(status).json({
    ok: false,
    code: err?.code || 'DB_ERROR',
    message: err?.message || 'Database error',
    messageBn: err?.messageBn || '⚠️ ইন্টারনেট সংযোগ চেক করুন, ডাটা সেভ হয়নি',
  });
}

/**
 * Public-safe state endpoint (`GET /api/db/state`):
 * - Always strips occupied/owner unit rents, tenant details, ledger payments, expenses, and adminPin
 *   for unauthenticated visitors so nothing private appears in DevTools / Network tab.
 * - If a valid Admin Bearer token is provided, returns the full unredacted state.
 */
export async function getState(req, res) {
  try {
    const fullState = await getHydratedState();
    const token = extractBearerToken(req);
    if (token && verifyAdminToken(token, fullState.settings?.adminPin)) {
      return res.json({ ok: true, connected: true, scope: 'admin', ...fullState });
    }
    return res.json({
      ok: true,
      connected: true,
      scope: 'public',
      ...(token ? { adminTokenInvalid: true } : {}),
      ...sanitizeStateForPublic(fullState),
    });
  } catch (err) {
    return sendDbError(res, err);
  }
}

/** Strictly sanitized public building state (`GET /api/db/public-state`). */
export async function getPublicState(_req, res) {
  try {
    const fullState = await getHydratedState();
    return res.json({
      ok: true,
      connected: true,
      scope: 'public',
      ...sanitizeStateForPublic(fullState),
    });
  } catch (err) {
    return sendDbError(res, err);
  }
}

/** Authenticated Admin state endpoint (`GET /api/db/admin/state`) returning all unit rents & ledgers. */
export async function getAdminState(req, res) {
  try {
    const fullState = await getHydratedState();
    const token = extractBearerToken(req);
    if (!token || !verifyAdminToken(token, fullState.settings?.adminPin)) {
      return res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        message: 'Admin authentication required.',
        messageBn: 'অনুগ্রহ করে অ্যাডমিন পিন দিয়ে লগইন করুন।',
      });
    }
    return res.json({ ok: true, connected: true, scope: 'admin', ...fullState });
  } catch (err) {
    return sendDbError(res, err);
  }
}

/** Verify Admin PIN/password against Neon DB (`POST /api/db/admin/login`) and return signed token + full state. */
export async function postAdminLogin(req, res) {
  try {
    const enteredPin = String(req.body?.pin ?? '').trim();
    const fullState = await getHydratedState();
    const activePin = fullState.settings?.adminPin || '1234';

    if (!verifyPinMatch(enteredPin, activePin)) {
      return res.status(401).json({
        ok: false,
        code: 'INVALID_PIN',
        message: 'Invalid Admin PIN or password.',
        messageBn: '❌ পিন বা পাসওয়ার্ড সঠিক নয়! অনুগ্রহ করে আবার চেষ্টা করুন।',
      });
    }

    const token = signAdminToken(activePin);
    return res.json({
      ok: true,
      connected: true,
      scope: 'admin',
      token,
      ...fullState,
    });
  } catch (err) {
    return sendDbError(res, err);
  }
}

export async function patchUnit(req, res) {
  try {
    const { unitCode } = req.params;
    const unit = await updateUnitInDb(unitCode, req.body || {});
    res.json({ ok: true, unit });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function putPayment(req, res) {
  try {
    const payment = await upsertPaymentInDb(req.body || {});
    res.json({ ok: true, payment });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function deletePayment(req, res) {
  try {
    const { unitCode, monthKey } = req.params;
    const result = await deletePaymentInDb(unitCode, monthKey);
    res.json({ ok: true, ...result });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function postFloor(req, res) {
  try {
    const floor = await createFloorInDb(req.body || {});
    res.status(201).json({ ok: true, floor });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function patchFloor(req, res) {
  try {
    const { floorId } = req.params;
    const floor = await updateFloorInDb(floorId, req.body || {});
    res.json({ ok: true, floor });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function deleteFloor(req, res) {
  try {
    const { floorId } = req.params;
    const result = await deleteFloorInDb(floorId);
    res.json({ ok: true, ...result });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function patchSettings(req, res) {
  try {
    const state = await updateSettingsInDb(req.body || {});
    const pinChanged = req.body?.admin_pin !== undefined || req.body?.adminPin !== undefined;
    const token = pinChanged ? signAdminToken(state.settings?.adminPin) : undefined;
    res.json({
      ok: true,
      ...(token ? { token } : {}),
      ...state,
    });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function postRestore(req, res) {
  try {
    const state = await restoreFullStateInDb(req.body || {});
    res.json({ ok: true, ...state });
  } catch (err) {
    sendDbError(res, err);
  }
}

export async function putExpense(req, res) {
  try {
    const result = await upsertMonthlyExpenseInDb(req.body || {});
    res.json({ ok: true, ...result });
  } catch (err) {
    sendDbError(res, err);
  }
}
