import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BackupRunRecord,
  EncryptedVaultRecord,
  SecurityLogRecord,
  VaultUserProfile,
} from '../src/types/accountark.ts';
import { verifyRecoveryCodeHash } from './encryption.ts';

interface StoredVaultBucket {
  profile: VaultUserProfile;
  items: Record<string, EncryptedVaultRecord>;
  backupRuns: BackupRunRecord[];
  securityLogs: SecurityLogRecord[];
}

interface StoreData {
  usersByUid: Record<string, StoredVaultBucket>;
  uidByEmail: Record<string, string>;
}

const STORE_PATH = '/tmp/accountark-vault-store.json';

let sessionSigningKey: Buffer | null = null;
function getSessionSigningKey(): Buffer {
  const envMaster = process.env.ENCRYPTION_MASTER_KEY?.trim();
  if (envMaster && envMaster !== 'MY_ENCRYPTION_MASTER_KEY' && envMaster.length >= 16) {
    return crypto.createHash('sha256').update(`session:${envMaster}`).digest();
  }
  if (!sessionSigningKey) {
    sessionSigningKey = crypto.randomBytes(32);
  }
  return sessionSigningKey;
}

const store: StoreData = loadStoreFromDisk();

function loadStoreFromDisk(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreData;
      if (parsed && parsed.usersByUid && parsed.uidByEmail) {
        return parsed;
      }
    }
  } catch {
    // Start fresh if file unreadable
  }
  return { usersByUid: {}, uidByEmail: {} };
}

function persistStore(): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store), 'utf8');
  } catch {
    // Non-fatal in ephemeral containers
  }
}

export function upsertUserVaultBucket(profile: VaultUserProfile): StoredVaultBucket {
  const existing = store.usersByUid[profile.uid];
  const bucket: StoredVaultBucket = existing
    ? { ...existing, profile }
    : {
        profile,
        items: {},
        backupRuns: [],
        securityLogs: [],
      };
  store.usersByUid[profile.uid] = bucket;
  store.uidByEmail[profile.email.trim().toLowerCase()] = profile.uid;
  persistStore();
  return bucket;
}

export function getUserVaultBucket(uid: string): StoredVaultBucket | null {
  return store.usersByUid[uid] ?? null;
}

export function getUserBucketByEmail(email: string): StoredVaultBucket | null {
  const uid = store.uidByEmail[email.trim().toLowerCase()];
  if (!uid) return null;
  return store.usersByUid[uid] ?? null;
}

export function saveEncryptedRecordsToMirror(
  uid: string,
  records: EncryptedVaultRecord[],
  run?: BackupRunRecord,
  log?: SecurityLogRecord
): void {
  const bucket = store.usersByUid[uid];
  if (!bucket) return;
  for (const rec of records) {
    bucket.items[rec.id] = rec;
  }
  if (run) {
    bucket.backupRuns = [run, ...bucket.backupRuns].slice(0, 50);
  }
  if (log) {
    bucket.securityLogs = [log, ...bucket.securityLogs].slice(0, 100);
  }
  persistStore();
}

export function appendSecurityLogToMirror(uid: string, log: SecurityLogRecord): void {
  const bucket = store.usersByUid[uid];
  if (!bucket) return;
  bucket.securityLogs = [log, ...bucket.securityLogs].slice(0, 100);
  persistStore();
}

export function deleteVaultBucket(uid: string): void {
  const bucket = store.usersByUid[uid];
  if (bucket) {
    delete store.uidByEmail[bucket.profile.email.trim().toLowerCase()];
  }
  delete store.usersByUid[uid];
  persistStore();
}

// Rate limiter for recovery code verification
interface RateLimitEntry {
  failures: number;
  windowStart: number;
  lockedUntil: number;
}
const recoveryAttempts = new Map<string, RateLimitEntry>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function checkRecoveryRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = recoveryAttempts.get(key);
  if (!entry) return { allowed: true, retryAfterSeconds: 0 };

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  if (now - entry.windowStart > WINDOW_MS) {
    recoveryAttempts.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordRecoveryFailure(key: string): void {
  const now = Date.now();
  const entry = recoveryAttempts.get(key);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    recoveryAttempts.set(key, { failures: 1, windowStart: now, lockedUntil: 0 });
    return;
  }
  const failures = entry.failures + 1;
  recoveryAttempts.set(key, {
    failures,
    windowStart: entry.windowStart,
    lockedUntil: failures >= MAX_ATTEMPTS ? now + WINDOW_MS : 0,
  });
}

export function clearRecoveryFailures(key: string): void {
  recoveryAttempts.delete(key);
}

export function verifyRecoveryAccess(
  email: string,
  code: string
): { ok: true; bucket: StoredVaultBucket } | { ok: false; reason: string } {
  const bucket = getUserBucketByEmail(email);
  if (!bucket || !bucket.profile.recoveryCodeHash) {
    return { ok: false, reason: 'Invalid email or recovery code.' };
  }
  const valid = verifyRecoveryCodeHash(code, bucket.profile.recoveryCodeHash);
  if (!valid) {
    return { ok: false, reason: 'Invalid email or recovery code.' };
  }
  return { ok: true, bucket };
}

export interface SignedSessionPayload {
  uid: string;
  email: string;
  mode: 'recovery' | 'demo';
  exp: number;
}

export function issueSignedServerToken(payload: SignedSessionPayload): string {
  const prefix = payload.mode === 'recovery' ? 'ark_rec_' : 'ark_demo_';
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(body)
    .digest('base64url');
  return `${prefix}${body}.${sig}`;
}

export function verifySignedServerToken(token: string): SignedSessionPayload | null {
  let bodyWithSig = '';
  if (token.startsWith('ark_rec_')) {
    bodyWithSig = token.slice('ark_rec_'.length);
  } else if (token.startsWith('ark_demo_')) {
    bodyWithSig = token.slice('ark_demo_'.length);
  } else {
    return null;
  }

  const parts = bodyWithSig.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedSessionPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
