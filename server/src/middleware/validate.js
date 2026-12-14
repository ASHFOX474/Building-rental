const resourceId = /^[a-z0-9_-]{1,100}$/i;
const driveId = /^[a-z0-9_-]{10,200}$/i;
const month = /^\d{4}-(0[1-9]|1[0-2])$/;
const date = /^\d{4}-\d{2}-\d{2}$/;
const phone = /^\+?[0-9 ().-]{0,24}$/;
const formatError = 'Please check the submitted fields.';
const blockedKeys = new Set(['__proto__', 'prototype', 'constructor']);

const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const boundedString = (max) => (value) => typeof value === 'string' && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
const match = (pattern) => (value) => typeof value === 'string' && pattern.test(value);
const optional = (validate) => (value) => value == null || value === '' || validate(value);
const money = (value) => (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) &&
  Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 2_147_483_647;
const bool = (value) => typeof value === 'boolean';
const array = (validate, max = 100) => (value) => Array.isArray(value) && value.length <= max && value.every(validate);
const shape = (fields) => (value) => object(value) &&
  Object.entries(fields).every(([key, validate]) => !Object.hasOwn(value, key) || validate(value[key]));

function parseSafeUrl(value) {
  if (typeof value !== 'string' || !/^(?:https?:\/\/|\/(?!\/))/i.test(value) || /[\\\u0000-\u0020]/.test(value)) return null;
  try {
    const url = new URL(value, 'https://app.invalid');
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

export function safeUrl(value) {
  return parseSafeUrl(value) ? value : '';
}

export function safeMapEmbed(value) {
  const url = parseSafeUrl(value);
  return url?.protocol === 'https:' &&
    ['www.google.com', 'maps.google.com'].includes(url.hostname) &&
    /^\/maps(?:\/|$)/.test(url.pathname) ? value : '';
}

const url = optional((value) => Boolean(safeUrl(value)));
const smallText = boundedString(512);
const video = shape({ driveVideoId: optional(match(driveId)), mainVideoUrl: url, mainVideoFileName: smallText });
const item = shape({
  driveFileId: optional(match(driveId)), driveFolderId: optional(match(driveId)),
  url, previewUrl: url, labelBn: smallText, fileName: smallText,
});
const sections = array(shape({
  driveFolderId: optional(match(driveId)), driveFolderUrl: url, titleBn: smallText, items: array(item, 500),
}));
const unit = shape({
  id: match(resourceId), unit_code: match(resourceId), monthly_rent: money, rent: money,
  is_to_let: bool, is_owner: bool, inclusiveBills: bool, bills_included: bool,
  tenant_name: smallText, renterNameBn: smallText, tenant_phone: match(phone), renterPhone: match(phone),
  availableFrom: smallText, available_from: smallText,
  drive_folder_id: optional(match(driveId)), driveFolderId: optional(match(driveId)),
  driveFolderUrl: url, main_video: optional(video), media_sections: sections,
  mediaSections: sections, driveVideoId: optional(match(driveId)), mainVideoUrl: url,
});
const location = shape({ mapLinkUrl: url, mapEmbedUrl: optional((value) => Boolean(safeMapEmbed(value))) });
const floor = shape({
  id: match(resourceId), code: match(resourceId), label: smallText, isVisible: bool,
  is_visible: bool, units: array(unit, 100),
});
const payment = shape({
  unit_code: match(resourceId), month_key: match(month), expected_amount: money,
  paid_amount: money, paid_date: optional(match(date)), payment_method: smallText, is_on_time: bool, note: boundedString(2000),
});
const expense = shape({
  month_key: match(month), caretaker_cost: money, electricity_bill: money,
  gas_bill: money, misc_cost: money, misc_note: boundedString(2000), update_defaults: bool,
});

function record(keyPattern, validate) {
  return (value) => object(value) && Object.entries(value).every(([key, entry]) =>
    keyPattern.test(key) && validate(entry));
}

const backupPayment = shape({
  expectedAmount: money, paidAmount: money, method: smallText,
  paymentDate: smallText, paidOnTime: bool, note: boundedString(2000),
});
const backup = shape({
  floors: array(floor, 100),
  paymentsByMonth: record(month, record(resourceId, backupPayment)),
  expensesByMonth: record(month, expense),
  defaultExpenses: expense,
  building: shape({
    location,
    contact: shape({ externalMediaUrl: url, phone: match(phone), phoneSecondary: match(phone), whatsapp: match(phone) }),
  }),
});

export const forms = {
  unit,
  payment: (value) => payment(value) && match(month)(value.month_key) && match(resourceId)(value.unit_code),
  expense: (value) => expense(value) && match(month)(value.month_key),
  floor,
  settings: shape({
    admin_pin: boundedString(32), adminPin: boundedString(32), phone: match(phone),
    phoneSecondary: match(phone), whatsapp: match(phone), whatsapp_number: match(phone),
    contact_phones: array(match(phone), 10), building_name: smallText, buildingName: smallText,
    building_meta: shape({ location, externalMediaUrl: url }),
  }),
  backup: (value) => object(value) && (Object.hasOwn(value, 'resetToDefaults')
    ? value.resetToDefaults === true && Object.keys(value).length === 1
    : backup(value) && Array.isArray(value.floors) && value.floors.length > 0),
  driveFolder: (value) => shape({ name: boundedString(255), unitFolderId: optional(match(driveId)) })(value)
    && typeof value.name === 'string' && value.name.trim().length > 0,
  driveSync: shape({ unitFolderId: optional(match(driveId)) }),
  driveFile: (value) => shape({ fileId: match(driveId) })(value) && match(driveId)(value.fileId),
  isUploadFormValid: (value) => shape({
    unitId: match(resourceId), unitFolderId: match(driveId), roomFolderId: match(driveId),
    roomName: boundedString(255), isMainVideo: match(/^(true|false)$/),
  })(value) && match(resourceId)(value.unitId) &&
    Object.keys(value).every((key) => ['unitId', 'unitFolderId', 'roomFolderId', 'roomName', 'isMainVideo'].includes(key)),
};

function safeJson(value, depth = 0) {
  if (depth > 20) return false;
  if (Array.isArray(value)) return value.length <= 2000 && value.every((entry) => safeJson(entry, depth + 1));
  if (!object(value)) return typeof value !== 'string' || boundedString(8192)(value);
  return Object.keys(value).length <= 2000 && Object.entries(value).every(([key, entry]) =>
    !blockedKeys.has(key) && safeJson(entry, depth + 1));
}

export function validateBody(validate) {
  return (req, res, next) => {
    if (!req.is('application/json') || !safeJson(req.body) || !validate(req.body)) {
      return res.status(400).json({ ok: false, code: 'INVALID_FIELDS', message: formatError, messageBn: 'দেওয়া তথ্যগুলো যাচাই করুন।' });
    }
    next();
  };
}

export function validateParam(name, pattern = resourceId) {
  return (req, res, next) => {
    if (!pattern.test(req.params[name])) {
      return res.status(400).json({ ok: false, code: 'INVALID_ID', message: formatError });
    }
    next();
  };
}

export function validateDriveParam(name) {
  return validateParam(name, driveId);
}

export function validateMonthParam(name) {
  return validateParam(name, month);
}

export function extractDriveMediaId(value) {
  const url = parseSafeUrl(value);
  if (!url) return '';
  if (value.startsWith('/')) return url.pathname.match(/^\/api\/drive\/(?:image|stream)\/([a-z0-9_-]+)$/i)?.[1] || '';
  if (url.hostname !== 'drive.google.com') return '';
  return url.pathname.match(/\/file\/d\/([a-z0-9_-]+)/i)?.[1] || url.searchParams.get('id') || '';
}
