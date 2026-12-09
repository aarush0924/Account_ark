# AccountArk

**“Your account may disappear. Your digital life shouldn’t.”**

AccountArk creates an independent, server-encrypted backup of your Google digital life—emails, Drive metadata, contacts, calendar events, and personal archive records—so your history stays searchable and downloadable even if your Google Account is suspended, locked, or deleted.

---

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons (`src/`).
- **Backend**: Node.js 22 + Express (`server.ts`, `server/`).
- **Authentication**:
  - Independent **AccountArk Email/Password** via Firebase Authentication (`auth`).
  - Separate **Google Workspace OAuth** connector (`googleConnectorApp`) strictly as a read-only data source.
  - **Recovery Mode**: Rate-limited email + one-time recovery code unlock (`scrypt` salted hash verification) that works without Google sign-in.
- **Database & Security**: Cloud Firestore (`users/{userId}` and isolated subcollections `vaultItems`, `backupRuns`, `securityLogs`) guarded by `firestore.rules`.
- **Encryption (`server/encryption.ts`)**:
  - Server-side **AES-256-GCM** encryption.
  - Per-user 256-bit key derivation via **HKDF-SHA256** (`ENCRYPTION_MASTER_KEY` + `userId`).
  - Unique 96-bit random IV per encrypted record + GCM authentication tag + SHA-256 integrity checksum.
  - Sensitive-data detection & automatic masking for passwords, API keys, auth tokens, credit-card digits, and government IDs.

---

## Real Google Workspace APIs vs. Demo Connectors

### Real Google APIs (when Google Account is connected)
- **Google Profile** (`userinfo.profile`, `userinfo.email`)
- **Gmail** (`gmail.readonly` — message metadata, headers, and snippets)
- **Google Drive** (`drive.metadata.readonly` — file metadata, MIME types, sizes, modified dates)
- **Google Contacts** (`contacts.readonly` — names, emails, phone numbers, organizations)
- **Google Calendar** (`calendar.events.readonly` — events, timestamps, locations)

### Clearly Labeled Demo Connectors
- **Google Photos** (simulated albums & photo metadata)
- **YouTube** (simulated saved playlists & watch items)
- **Google Maps** (simulated saved places & waypoints)
- **Chrome** (simulated bookmark folders)

When OAuth credentials or live Google authorization are not active, the **Try secure demo** flow initializes an isolated demo vault encrypted with the real server-side AES-256-GCM pipeline.

---

## Environment Variables

Configure these in your server runtime / Secrets panel (never expose `ENCRYPTION_MASTER_KEY` to the browser):

| Variable | Required | Description |
| --- | --- | --- |
| `ENCRYPTION_MASTER_KEY` | Recommended for persistence | 32+ character server-only secret used to derive per-user AES-256-GCM vault keys via HKDF-SHA256. Falls back to an ephemeral in-memory random key in preview if unset. |
| `GEMINI_API_KEY` | Optional | Standard AI Studio environment variable. |
| `APP_URL` | Optional | Hosted service URL injected by Cloud Run / AI Studio. |
| `PORT` | Optional | HTTP server port (defaults to `3000`). |

---

## Setup & Deployment

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Firebase Console Configuration**:
   - Ensure **Email/Password** and **Google** sign-in providers are enabled in Firebase Authentication.
   - Deploy Firestore security rules (`firestore.rules`).
3. **Google OAuth & APIs Configuration**:
   - Enable the **Gmail API**, **Google Drive API**, **Google People API**, and **Google Calendar API** in Google Cloud Console.
   - Configure the OAuth consent screen with read-only scopes (`userinfo.profile`, `userinfo.email`, `drive.metadata.readonly`, `gmail.readonly`, `contacts.readonly`, `calendar.events.readonly`).
4. **Run locally**:
   ```bash
   npm run dev
   ```
5. **Production build & start (Cloud Run compatible)**:
   ```bash
   npm run build
   npm start
   ```
