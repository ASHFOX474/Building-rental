import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import {
  getAdminCredential, hashAdminPin, normalizePin, setAdminSession, verifyAdminPin, verifyAdminSession,
} from '../src/services/adminAuthService.js';

test('legacy PINs are normalized and new hashes do not expose the PIN', async () => {
  const pin = normalizePin(' ৭৫৯১ ');
  const credential = await hashAdminPin(pin);
  assert.equal(pin, '7591');
  assert.notEqual(credential, pin);
  assert.equal(await verifyAdminPin(pin, credential), true);
  assert.equal(await verifyAdminPin('8852', credential), false);
  assert.equal(await verifyAdminPin('1234', await hashAdminPin('1234')), false);
  assert.equal(getAdminCredential(credential), credential);
});

test('admin cookie is HttpOnly and sessions are bound to the current credential', () => {
  let session;
  setAdminSession({ secure: true }, {
    cookie(name, value, options) {
      assert.equal(name, 'moni_lodge_admin_session');
      assert.equal(options.httpOnly, true);
      assert.equal(options.secure, true);
      assert.equal(options.sameSite, 'strict');
      assert.ok(options.maxAge > 0);
      session = value;
    },
  }, 'first-credential');
  assert.equal(verifyAdminSession(session, 'first-credential'), true);
  assert.equal(verifyAdminSession(session, 'changed-credential'), false);
});

test('admin sessions survive a restart with a strong Neon credential and no JWT_SECRET', () => {
  const authModule = JSON.stringify(new URL('../src/services/adminAuthService.js', import.meta.url).href);
  const environment = {
    DATABASE_URL: 'postgresql://test:synthetic-database-credential@test.neon.tech/app',
  };
  const cookie = execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { setAdminSession } from ${authModule};
    setAdminSession({ secure: true }, {
      cookie(_name, value) { process.stdout.write(value); },
    }, 'test-credential');
  `], { env: environment, encoding: 'utf8' });
  const verified = execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { verifyAdminSession } from ${authModule};
    process.stdout.write(String(verifyAdminSession(process.env.TEST_SESSION, 'test-credential')));
  `], { env: { ...environment, TEST_SESSION: cookie }, encoding: 'utf8' });
  assert.equal(verified, 'true');
});

test('private routes reject guests before accessing the database or Drive', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const action = { 'X-Requested-With': 'MoniLodge', Origin: base };
    const routes = [
      ['GET', '/api/db/admin/state'],
      ['PATCH', '/api/db/units/A1'],
      ['PUT', '/api/db/payments'],
      ['DELETE', '/api/db/payments/A1/2026-04'],
      ['PUT', '/api/db/expenses'],
      ['POST', '/api/db/floors'],
      ['PATCH', '/api/db/floors/1'],
      ['DELETE', '/api/db/floors/1'],
      ['PATCH', '/api/db/settings'],
      ['POST', '/api/db/restore'],
      ['GET', '/api/drive/status'],
      ['POST', '/api/drive/sync-all'],
      ['POST', '/api/drive/sync/A1'],
      ['POST', '/api/drive/units/A1/folders'],
      ['PATCH', '/api/drive/folders/test-folder-id'],
      ['POST', '/api/drive/upload'],
      ['DELETE', '/api/drive/files/test-file-id'],
      ['POST', '/api/drive/inspect-media'],
    ];
    for (const [method, path] of routes) {
      const response = await fetch(base + path, { method, headers: action });
      assert.equal(response.status, 401, `${method} ${path}`);
    }
    const crossOrigin = await fetch(base + '/api/db/admin/login', {
      method: 'POST',
      headers: { ...action, Origin: 'https://untrusted.invalid' },
    });
    assert.equal(crossOrigin.status, 403);
    assert.equal(crossOrigin.headers.get('access-control-allow-origin'), null);
  } finally {
    server.close();
    await once(server, 'close');
  }
});
