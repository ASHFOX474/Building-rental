import { isDbConfigured } from '../config/db.js';
import {
  getHydratedState,
  readAdminCredential,
  upgradeAdminCredential,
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
  clearAdminSession,
  hashAdminPin,
  isStoredPinHash,
  normalizePin,
  setAdminSession,
  verifyAdminPin,
} from '../services/adminAuthService.js';

function sendDbError(res, err) {
  if (err?.code === 'DB_NOT_CONFIGURED' || !isDbConfigured()) {
    return res.status(503).json({
      ok: false,
      code: 'DB_NOT_CONFIGURED',
      message: 'Database service is unavailable.',
      messageBn: 'ডাটাবেজ সংযোগ পাওয়া যাচ্ছে না।',
    });
  }

  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error('[db route error]', err?.code || err?.name || 'unknown');
  return res.status(status).json({
    ok: false,
    code: 'DB_ERROR',
    message: status < 500 ? err.message : 'Database request failed.',
    messageBn: err?.messageBn || '⚠️ ইন্টারনেট সংযোগ চেক করুন, ডাটা সেভ হয়নি',
  });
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

export async function getAdminState(_req, res) {
  try {
    const state = await getHydratedState();
    return res.json({ ok: true, connected: true, scope: 'admin', ...state });
  } catch (err) {
    return sendDbError(res, err);
  }
}

export async function postAdminLogin(req, res) {
  try {
    const pin = normalizePin(req.body?.pin);
    const { stored, credential } = await readAdminCredential();
    if (!credential) {
      return res.status(503).json({
        ok: false,
        code: 'ADMIN_SETUP_REQUIRED',
        messageBn: 'অ্যাডমিন লগইন এখনো সেটআপ করা হয়নি।',
      });
    }

    if (!await verifyAdminPin(pin, credential)) {
      return res.status(401).json({
        ok: false,
        code: 'INVALID_PIN',
        message: 'Invalid Admin PIN or password.',
        messageBn: 'পিন বা পাসওয়ার্ড সঠিক নয়।',
      });
    }

    let nextCredential = credential;
    if (!isStoredPinHash(stored)) {
      nextCredential = await hashAdminPin(pin);
      if (!await upgradeAdminCredential(stored, nextCredential)) {
        const current = await readAdminCredential();
        if (!await verifyAdminPin(pin, current.credential)) {
          return res.status(409).json({ ok: false, message: 'Please sign in again.' });
        }
        nextCredential = current.credential;
      }
    }

    const state = await getHydratedState();
    setAdminSession(req, res, nextCredential);
    return res.json({ ok: true, connected: true, scope: 'admin', ...state });
  } catch (err) {
    return sendDbError(res, err);
  }
}

export function postAdminLogout(req, res) {
  clearAdminSession(req, res);
  res.status(204).end();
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
    const { state, nextCredential } = await updateSettingsInDb(req.body || {}, req.adminCredential);
    if (nextCredential) setAdminSession(req, res, nextCredential);
    res.json({ ok: true, ...state });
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
