# Building Rental Management (মনি লজ)

A two-part system for a single residential building — **মনি লজ (Moni Lodge)**, Noakhali:

1. **Public To-Let Showcase** — Bangla, no login. Hand-drawn building view → floor blueprint → room-by-room photos/videos (Google Drive) + rent details.
2. **Owner Admin Panel** — elderly-friendly, 4-digit PIN. Rent ledger & income, To-Let switch + Drive uploader, dynamic floors/flats.

Full specifications: [`docs/public_page_specification.txt`](docs/public_page_specification.txt) and [`docs/admin_panel_specification.txt`](docs/admin_panel_specification.txt).

## Tech Stack

| Layer    | Choice                                             |
| -------- | -------------------------------------------------- |
| Frontend | React + Vite (one app: public routes + `/admin`)   |
| Backend  | Node.js + Express                                  |
| Database | PostgreSQL                                         |
| Media    | Google Drive API v3 (OAuth2 refresh token)         |

## Folder Structure

```
.
├── docs/                    # Project specifications
├── database/
│   ├── migrations/          # SQL schema (run in order)
│   └── seeds/               # Sample data (5 floors × 2 flats)
├── server/                  # Express API
│   └── src/
│       ├── config/          # env, db pool, Google Drive client
│       ├── routes/          # public + admin route definitions
│       ├── controllers/     # request handlers
│       ├── services/        # business logic (rent status, Drive upload)
│       ├── middleware/      # PIN auth, error handler, upload
│       └── db/              # query helpers
└── client/                  # React (Vite) frontend
    └── src/
        ├── api/             # fetch wrappers
        ├── assets/svg/      # roof, blueprint illustrations
        ├── components/      # shared UI (badges, buttons, lightbox)
        ├── lib/             # Bangla numerals / dates helpers
        ├── pages/public/    # Home, FloorMap, FlatDetails
        ├── pages/admin/     # PinLogin, Ledger, ToLet, Floors
        └── styles/          # Terracotta & Chuna theme variables
```

## Getting Started

```bash
# 1. Database
createdb building_rental
psql building_rental -f database/migrations/001_initial_schema.sql
psql building_rental -f database/seeds/001_sample_building.sql

# 2. Server
cd server && cp .env.example .env && npm install && npm run dev

# 3. Client
cd client && npm install && npm run dev
```

## Security rollout

Run `npm --prefix server test` and `npm run build` before deployment.

For an existing Render installation, confirm the service has a private
`DATABASE_URL`, a unique `JWT_SECRET` of at least 32 bytes, and the Drive
credentials and rental root folder configured in Render. Keep a Neon restore
point before deploying and test the build with an isolated copy first. Render
only starts this build when the frontend bundle, database and admin credential
are ready. If `JWT_SECRET` is missing or shorter than 32 bytes, existing Neon
installations derive a separate session signing key from their private database
credential so a service restart can still preserve admin sessions.

The first successful login with an existing custom PIN upgrades the credential
in place with scrypt. It changes only the `admin_pin` setting. Open admin tabs
will need a reload and one new sign-in. The previous build expects a plaintext
credential, so after the upgrade a rollback to that build requires a separately
planned credential recovery. Rent records, expenses, floors and units do not
participate in the credential upgrade.

A fresh database or a database using the old default PIN needs a private
`ADMIN_PIN_HASH` bootstrap credential. Generate one locally by running this
from the repository root and entering a new PIN or password at the hidden prompt.
Copy the resulting hash into Render's secret environment settings.

```bash
node --input-type=module <<'NODE'
import { execFileSync } from 'node:child_process';
import { hashAdminPin, normalizePin } from './server/src/services/adminAuthService.js';

const input = execFileSync('/bin/bash', [
  '-c',
  'read -rsp "New admin PIN or password: " pin </dev/tty; printf "%s" "$pin"',
], { encoding: 'utf8' });
const pin = normalizePin(input);
if (!pin || pin === '1234') {
  console.error('\nChoose a different PIN or password with 4–32 characters.');
  process.exit(1);
}

console.log('\n' + await hashAdminPin(pin));
NODE
```

Once the admin has signed in, the PostgreSQL hash takes precedence. Backups
exported from the app contain private tenant and rent records. Keep them private.

Google Drive sync and upload leave Drive sharing permissions alone. The app
serves rental media through its API for available units on visible floors.
Existing Drive links retain their Drive sharing settings.
