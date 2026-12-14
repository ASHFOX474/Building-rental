import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auth, drive } from '@googleapis/drive';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ROOT = path.resolve(__dirname, '../..');

const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'];

/** Resolve the Service Account JSON key path safely inside the server directory. */
export function resolveKeyFilePath() {
  const configured = process.env.GOOGLE_APPLICATION_CREDENTIALS || './drive-service-account.json';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(SERVER_ROOT, configured);
}

/**
 * Parse raw JSON string from process.env.GOOGLE_SERVICE_ACCOUNT_JSON (for cloud hosting
 * such as Render/Railway where secret files are injected as environment variables).
 */
export function parseServiceAccountEnvCredentials() {
  const raw = (process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.type !== 'service_account' || typeof parsed.client_email !== 'string' ||
        typeof parsed.private_key !== 'string') {
      throw new Error('Expected a service account key.');
    }
    return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, '\n') };
  } catch {
    throw Object.assign(new Error('Invalid Google Drive service account configuration.'), { status: 503 });
  }
}

/** Determine active authentication mode: 'oauth2' if full OAuth env vars exist, else 'service-account'. */
export function getDriveAuthMode() {
  if (
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  ) {
    return 'oauth2';
  }
  return 'service-account';
}

export function getRootFolderId() {
  const rootId = (process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim();
  if (!rootId) {
    throw Object.assign(new Error('Google Drive rental folder is unavailable.'), { status: 503 });
  }
  return rootId;
}

/**
 * Create an authenticated Google Drive v3 client.
 * Priority:
 *  1. OAuth2 env credentials (GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET + GOOGLE_REFRESH_TOKEN)
 *  2. GOOGLE_SERVICE_ACCOUNT_JSON env var (raw JSON string for Render/Railway deployment)
 *  3. Local Service Account JSON key file on disk (./drive-service-account.json)
 */
export function getDriveClient() {
  if (getDriveAuthMode() === 'oauth2') {
    const oauth2Client = new auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );
    oauth2Client.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });
    return drive({ version: 'v3', auth: oauth2Client });
  }

  const envCredentials = parseServiceAccountEnvCredentials();
  if (envCredentials) {
    const clientAuth = new auth.GoogleAuth({
      credentials: envCredentials,
      scopes: DRIVE_SCOPES,
    });
    return drive({ version: 'v3', auth: clientAuth });
  }

  const keyFile = resolveKeyFilePath();
  if (!fs.existsSync(keyFile)) {
    throw Object.assign(new Error('Google Drive credentials are unavailable.'), { status: 503 });
  }

  const clientAuth = new auth.GoogleAuth({
    credentials: JSON.parse(fs.readFileSync(keyFile, 'utf8')),
    scopes: DRIVE_SCOPES,
  });
  return drive({ version: 'v3', auth: clientAuth });
}

/** Read non-sensitive service account metadata (only client_email, never private key). */
export function getServiceAccountEmail() {
  try {
    const envCredentials = parseServiceAccountEnvCredentials();
    if (envCredentials?.client_email) return envCredentials.client_email;

    const keyFile = resolveKeyFilePath();
    if (!fs.existsSync(keyFile)) return null;
    const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
    return parsed.client_email || null;
  } catch {
    return null;
  }
}
