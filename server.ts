import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import type {
  BackupRunRecord,
  DecryptedVaultItem,
  EncryptedVaultRecord,
  SecurityLogRecord,
  ServiceId,
  VaultUserProfile,
} from './src/types/accountark.ts';
import {
  generateAssistantReply,
  type ChatTurnInput,
  type MaskedVaultContextItem,
} from './server/assistant.ts';
import {
  applySensitiveDataProtection,
  decryptVaultPayload,
  encryptSensitiveString,
  encryptVaultPayload,
  generateOneTimeRecoveryCode,
  getEncryptionEnvironmentStatus,
} from './server/encryption.ts';
import { DEMO_GOOGLE_PROFILE } from './server/demoData.ts';
import { syncServiceData } from './server/googleConnectors.ts';
import {
  appendSecurityLogToMirror,
  checkRecoveryRateLimit,
  clearRecoveryFailures,
  deleteVaultBucket,
  getUserVaultBucket,
  issueSignedServerToken,
  recordRecoveryFailure,
  saveEncryptedRecordsToMirror,
  upsertUserVaultBucket,
  verifyRecoveryAccess,
  verifySignedServerToken,
} from './server/vaultStore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_SERVICES: ServiceId[] = [
  'gmail',
  'drive',
  'photos',
  'contacts',
  'calendar',
  'youtube',
  'maps',
  'chrome',
];

function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
      };
      if (cfg.projectId && cfg.projectId !== 'remixed-project-id') {
        return cfg.projectId;
      }
    }
  } catch {
    // Fallback below
  }
  return process.env.GOOGLE_CLOUD_PROJECT || '';
}

const projectId = loadFirebaseProjectId();
const adminApp =
  getApps().length > 0
    ? getApp()
    : projectId
      ? initializeApp({ projectId })
      : initializeApp();

interface AuthenticatedUser {
  uid: string;
  email: string;
  mode: 'firebase' | 'recovery' | 'demo';
}

type AuthedRequest = express.Request & { vaultAuth?: AuthenticatedUser };

async function authenticateRequest(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }

  // Check server-issued Recovery or Demo Bearer tokens first
  if (token.startsWith('ark_rec_') || token.startsWith('ark_demo_')) {
    const parsed = verifySignedServerToken(token);
    if (!parsed) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    req.vaultAuth = {
      uid: parsed.uid,
      email: parsed.email,
      mode: parsed.mode,
    };
    next();
    return;
  }

  // Verify Firebase Auth ID token (works on any Firebase project without IAM)
  try {
    const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
    req.vaultAuth = {
      uid: decoded.uid,
      email: decoded.email || '',
      mode: 'firebase',
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function sanitizeServices(input: unknown): ServiceId[] {
  if (!Array.isArray(input)) return [...VALID_SERVICES];
  const filtered = input.filter(
    (s): s is ServiceId => typeof s === 'string' && VALID_SERVICES.includes(s as ServiceId)
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : [...VALID_SERVICES];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      encryption: getEncryptionEnvironmentStatus(),
    });
  });

  // Generate one-time recovery code and scrypt hash on server
  app.post('/api/recovery-code/generate', authenticateRequest, (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { plaintextCode, hash } = generateOneTimeRecoveryCode();
    const bucket = getUserVaultBucket(authUser.uid);
    if (bucket) {
      bucket.profile.recoveryCodeHash = hash;
      upsertUserVaultBucket(bucket.profile);
      appendSecurityLogToMirror(authUser.uid, {
        id: makeId('log'),
        ownerId: authUser.uid,
        action: 'recovery_code_generated',
        summary: 'Generated a new one-time recovery code (salted scrypt hash stored).',
        createdAtIso: new Date().toISOString(),
      });
    }
    // Plaintext returned ONLY once here; never stored on server or DB
    res.json({ plaintextCode, recoveryCodeHash: hash });
  });

  // Sync AccountArk user profile into server-side encrypted mirror for Recovery Mode
  app.post('/api/vault/sync-profile', authenticateRequest, (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const body = req.body as Partial<VaultUserProfile>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid profile payload.' });
      return;
    }
    if (body.uid && body.uid !== authUser.uid) {
      res.status(403).json({ error: 'Forbidden: ownership mismatch.' });
      return;
    }

    const existing = getUserVaultBucket(authUser.uid)?.profile;
    const profile: VaultUserProfile = {
      uid: authUser.uid,
      email: typeof body.email === 'string' && body.email ? body.email.slice(0, 256) : authUser.email,
      displayName:
        typeof body.displayName === 'string' && body.displayName
          ? body.displayName.slice(0, 120)
          : existing?.displayName || 'Vault Owner',
      recoveryCodeHash:
        typeof body.recoveryCodeHash === 'string'
          ? body.recoveryCodeHash.slice(0, 256)
          : existing?.recoveryCodeHash || '',
      recoveryCodeConfirmed: Boolean(body.recoveryCodeConfirmed ?? existing?.recoveryCodeConfirmed),
      retentionPeriod:
        body.retentionPeriod === '30_days' ||
        body.retentionPeriod === '90_days' ||
        body.retentionPeriod === '1_year' ||
        body.retentionPeriod === 'permanent'
          ? body.retentionPeriod
          : existing?.retentionPeriod || '1_year',
      dailyBackupEnabled: Boolean(body.dailyBackupEnabled ?? existing?.dailyBackupEnabled ?? true),
      selectedServices: sanitizeServices(body.selectedServices ?? existing?.selectedServices),
      connectedGoogleEmail:
        typeof body.connectedGoogleEmail === 'string'
          ? body.connectedGoogleEmail.slice(0, 256)
          : existing?.connectedGoogleEmail || '',
      connectedGoogleName:
        typeof body.connectedGoogleName === 'string'
          ? body.connectedGoogleName.slice(0, 120)
          : existing?.connectedGoogleName || '',
      googleConnected: Boolean(body.googleConnected ?? existing?.googleConnected ?? false),
      lastBackupAt:
        typeof body.lastBackupAt === 'string'
          ? body.lastBackupAt.slice(0, 64)
          : existing?.lastBackupAt || '',
      nextBackupAt:
        typeof body.nextBackupAt === 'string'
          ? body.nextBackupAt.slice(0, 64)
          : existing?.nextBackupAt || '',
    };

    upsertUserVaultBucket(profile);
    res.json({ ok: true, profile });
  });

  // Encrypt OAuth session metadata envelope server-side (never returns raw token)
  app.post('/api/vault/encrypt-token', authenticateRequest, (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { tokenValue } = req.body as { tokenValue?: string };
    if (typeof tokenValue !== 'string' || tokenValue.length < 8) {
      res.status(400).json({ error: 'Valid token payload required.' });
      return;
    }
    const envelope = encryptSensitiveString(authUser.uid, tokenValue);
    res.json({
      encrypted: true,
      algorithm: 'aes-256-gcm',
      iv: envelope.iv,
      authTag: envelope.authTag,
      byteLength: Buffer.byteLength(envelope.ciphertext, 'utf8'),
    });
  });

  // Execute functional backup: fetch Google/Demo data -> normalize -> AES-256-GCM encrypt -> persist mirror
  app.post('/api/vault/backup', authenticateRequest, async (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const body = req.body as {
      services?: ServiceId[];
      useDemoFallback?: boolean;
      mode?: 'manual' | 'scheduled' | 'demo';
    };
    const services = sanitizeServices(body?.services);
    const useDemoFallback = Boolean(body?.useDemoFallback || authUser.mode === 'demo');
    const googleAccessTokenHeader = req.headers['x-google-access-token'];
    const googleAccessToken =
      typeof googleAccessTokenHeader === 'string' ? googleAccessTokenHeader.trim() : undefined;

    const runId = makeId('run');
    const encryptedRecords: EncryptedVaultRecord[] = [];
    const serviceSummaries: Array<{
      service: ServiceId;
      status: 'connected' | 'demo' | 'warning';
      itemCount: number;
      sizeBytes: number;
      message: string;
    }> = [];

    let totalSizeBytes = 0;

    for (const service of services) {
      const syncResult = await syncServiceData(service, {
        googleAccessToken,
        useDemoFallback,
      });

      let serviceBytes = 0;
      for (const rawItem of syncResult.items) {
        const enc = encryptVaultPayload(authUser.uid, rawItem.payload);
        const safeId = rawItem.externalId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
        const rec: EncryptedVaultRecord = {
          id: safeId,
          ownerId: authUser.uid,
          sourceService: rawItem.sourceService,
          itemType: rawItem.itemType,
          sizeBytes: enc.sizeBytes,
          itemDate: rawItem.itemDate,
          backupRunId: runId,
          isDemoData: rawItem.isDemoData,
          algorithm: enc.algorithm,
          keyVersion: enc.keyVersion,
          ciphertext: enc.ciphertext,
          iv: enc.iv,
          authTag: enc.authTag,
          checksum: enc.checksum,
          createdAtIso: new Date().toISOString(),
        };
        encryptedRecords.push(rec);
        serviceBytes += enc.sizeBytes;
        totalSizeBytes += enc.sizeBytes;
      }

      serviceSummaries.push({
        service,
        status: syncResult.status,
        itemCount: syncResult.items.length,
        sizeBytes: serviceBytes,
        message: syncResult.message,
      });
    }

    const nowIso = new Date().toISOString();
    const nextIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const backupRun: BackupRunRecord = {
      id: runId,
      ownerId: authUser.uid,
      itemCount: encryptedRecords.length,
      totalSizeBytes,
      status: encryptedRecords.length > 0 ? 'completed' : 'partial',
      servicesBackedUp: services,
      mode: authUser.mode === 'demo' ? 'demo' : body?.mode || 'manual',
      createdAtIso: nowIso,
    };

    const securityLog: SecurityLogRecord = {
      id: makeId('log'),
      ownerId: authUser.uid,
      action: 'backup_completed',
      summary: `Encrypted ${encryptedRecords.length} items across ${services.length} services using AES-256-GCM.`,
      createdAtIso: nowIso,
    };

    const bucket = getUserVaultBucket(authUser.uid);
    if (bucket) {
      bucket.profile.lastBackupAt = nowIso;
      if (bucket.profile.dailyBackupEnabled) {
        bucket.profile.nextBackupAt = nextIso;
      }
      upsertUserVaultBucket(bucket.profile);
    }
    saveEncryptedRecordsToMirror(authUser.uid, encryptedRecords, backupRun, securityLog);

    res.json({
      runId,
      lastBackupAt: nowIso,
      nextBackupAt: nextIso,
      serviceSummaries,
      encryptedRecords,
      backupRun,
      securityLog,
    });
  });

  // Decrypt vault records strictly inside authenticated endpoint for owner
  app.post('/api/vault/decrypt', authenticateRequest, (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const body = req.body as {
      records?: EncryptedVaultRecord[];
      revealItemId?: string;
    };

    let sourceRecords: EncryptedVaultRecord[] = [];
    if (Array.isArray(body?.records) && body.records.length > 0) {
      for (const rec of body.records) {
        if (rec.ownerId !== authUser.uid) {
          res.status(403).json({ error: 'Forbidden: cross-user access denied.' });
          return;
        }
      }
      sourceRecords = body.records;
    } else {
      const bucket = getUserVaultBucket(authUser.uid);
      if (bucket) {
        sourceRecords = Object.values(bucket.items);
      }
    }

    const items: DecryptedVaultItem[] = [];
    let verifiedCount = 0;
    let failedCount = 0;

    for (const rec of sourceRecords) {
      try {
        const decryptedPayload = decryptVaultPayload(authUser.uid, rec);
        const revealThis = Boolean(body?.revealItemId && body.revealItemId === rec.id);
        const { safePayload, findings } = applySensitiveDataProtection(
          decryptedPayload,
          revealThis
        );
        items.push({
          id: rec.id,
          ownerId: rec.ownerId,
          sourceService: rec.sourceService,
          itemType: rec.itemType,
          sizeBytes: rec.sizeBytes,
          itemDate: rec.itemDate,
          backupRunId: rec.backupRunId,
          isDemoData: rec.isDemoData,
          checksum: rec.checksum,
          payload: safePayload,
          sensitiveFindings: findings,
          hasSensitiveData: findings.length > 0,
        });
        verifiedCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    let revealLog: SecurityLogRecord | undefined;
    if (body?.revealItemId) {
      revealLog = {
        id: makeId('log'),
        ownerId: authUser.uid,
        action: 'sensitive_value_revealed',
        summary: `Owner deliberately revealed masked sensitive fields for record ${body.revealItemId}.`,
        createdAtIso: new Date().toISOString(),
      };
      appendSecurityLogToMirror(authUser.uid, revealLog);
    }

    res.json({
      items,
      integrity: { verifiedCount, failedCount },
      ...(revealLog ? { securityLog: revealLog } : {}),
    });
  });

  // Export decrypted archive or single item for Recovery Centre / Settings
  app.post('/api/vault/export', authenticateRequest, (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const body = req.body as {
      records?: EncryptedVaultRecord[];
      itemId?: string;
    };

    const bucket = getUserVaultBucket(authUser.uid);
    const sourceRecords =
      Array.isArray(body?.records) && body.records.length > 0
        ? body.records
        : bucket
          ? Object.values(bucket.items)
          : [];

    for (const rec of sourceRecords) {
      if (rec.ownerId !== authUser.uid) {
        res.status(403).json({ error: 'Forbidden: cross-user export denied.' });
        return;
      }
    }

    const targetRecords = body?.itemId
      ? sourceRecords.filter((r) => r.id === body.itemId)
      : sourceRecords;

    const exportedItems = targetRecords.flatMap((rec) => {
      try {
        const payload = decryptVaultPayload(authUser.uid, rec);
        const { safePayload } = applySensitiveDataProtection(payload, false);
        return [
          {
            id: rec.id,
            sourceService: rec.sourceService,
            itemType: rec.itemType,
            itemDate: rec.itemDate,
            sizeBytes: rec.sizeBytes,
            isDemoData: rec.isDemoData,
            checksum: rec.checksum,
            payload: safePayload,
          },
        ];
      } catch {
        return [];
      }
    });

    appendSecurityLogToMirror(authUser.uid, {
      id: makeId('log'),
      ownerId: authUser.uid,
      action: body?.itemId ? 'item_exported' : 'vault_exported',
      summary: body?.itemId
        ? `Exported single archive item (${body.itemId}).`
        : `Exported complete independent archive (${exportedItems.length} items).`,
      createdAtIso: new Date().toISOString(),
    });

    res.json({
      exportedAt: new Date().toISOString(),
      accountArkUid: authUser.uid,
      accountArkEmail: authUser.email,
      encryptionAlgorithm: 'aes-256-gcm',
      itemCount: exportedItems.length,
      items: exportedItems,
    });
  });

  // Rate-limited Recovery Mode unlock (email + one-time recovery code, no Google Auth needed)
  app.post('/api/recovery/unlock', (req, res) => {
    const { email, recoveryCode } = req.body as {
      email?: string;
      recoveryCode?: string;
    };

    if (typeof email !== 'string' || typeof recoveryCode !== 'string' || !email.trim() || !recoveryCode.trim()) {
      res.status(400).json({ error: 'AccountArk email and recovery code are required.' });
      return;
    }

    const rateKey = `${req.ip || 'unknown'}:${email.trim().toLowerCase()}`;
    const limitStatus = checkRecoveryRateLimit(rateKey);
    if (!limitStatus.allowed) {
      res.status(429).json({
        error: `Too many failed recovery attempts. Try again in ${limitStatus.retryAfterSeconds} seconds.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      });
      return;
    }

    const verification = verifyRecoveryAccess(email, recoveryCode);
    if (!verification.ok) {
      recordRecoveryFailure(rateKey);
      res.status(401).json({ error: verification.reason });
      return;
    }

    clearRecoveryFailures(rateKey);
    const { bucket } = verification;
    const token = issueSignedServerToken({
      uid: bucket.profile.uid,
      email: bucket.profile.email,
      mode: 'recovery',
      exp: Date.now() + 2 * 60 * 60 * 1000,
    });

    const log: SecurityLogRecord = {
      id: makeId('log'),
      ownerId: bucket.profile.uid,
      action: 'recovery_mode_unlocked',
      summary: 'Vault unlocked in independent Recovery Mode using verified recovery code.',
      createdAtIso: new Date().toISOString(),
    };
    appendSecurityLogToMirror(bucket.profile.uid, log);

    res.json({
      token,
      profile: bucket.profile,
      encryptedRecords: Object.values(bucket.items),
      backupRuns: bucket.backupRuns,
      securityLogs: bucket.securityLogs,
    });
  });

  // Start isolated fictional Demo Account with real AES-256-GCM server encryption
  app.post('/api/demo/start', async (_req, res) => {
    const demoUid = `demo_${crypto.randomBytes(6).toString('hex')}`;
    const { plaintextCode, hash } = generateOneTimeRecoveryCode();
    const nowIso = new Date().toISOString();
    const nextIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const profile: VaultUserProfile = {
      uid: demoUid,
      email: 'elena.vance.demo@accountark.example',
      displayName: 'Elena Vance (Demo)',
      recoveryCodeHash: hash,
      recoveryCodeConfirmed: true,
      retentionPeriod: '1_year',
      dailyBackupEnabled: true,
      selectedServices: [...VALID_SERVICES],
      connectedGoogleEmail: DEMO_GOOGLE_PROFILE.email,
      connectedGoogleName: DEMO_GOOGLE_PROFILE.name,
      googleConnected: true,
      lastBackupAt: nowIso,
      nextBackupAt: nextIso,
    };

    upsertUserVaultBucket(profile);

    const runId = makeId('run');
    const encryptedRecords: EncryptedVaultRecord[] = [];
    let totalSizeBytes = 0;

    for (const service of VALID_SERVICES) {
      const result = await syncServiceData(service, { useDemoFallback: true });
      for (const rawItem of result.items) {
        const enc = encryptVaultPayload(demoUid, rawItem.payload);
        encryptedRecords.push({
          id: rawItem.externalId,
          ownerId: demoUid,
          sourceService: rawItem.sourceService,
          itemType: rawItem.itemType,
          sizeBytes: enc.sizeBytes,
          itemDate: rawItem.itemDate,
          backupRunId: runId,
          isDemoData: true,
          algorithm: enc.algorithm,
          keyVersion: enc.keyVersion,
          ciphertext: enc.ciphertext,
          iv: enc.iv,
          authTag: enc.authTag,
          checksum: enc.checksum,
          createdAtIso: nowIso,
        });
        totalSizeBytes += enc.sizeBytes;
      }
    }

    const backupRun: BackupRunRecord = {
      id: runId,
      ownerId: demoUid,
      itemCount: encryptedRecords.length,
      totalSizeBytes,
      status: 'completed',
      servicesBackedUp: [...VALID_SERVICES],
      mode: 'demo',
      createdAtIso: nowIso,
    };

    const securityLog: SecurityLogRecord = {
      id: makeId('log'),
      ownerId: demoUid,
      action: 'demo_vault_initialized',
      summary: `Initialized isolated demo vault with ${encryptedRecords.length} AES-256-GCM encrypted records.`,
      createdAtIso: nowIso,
    };

    saveEncryptedRecordsToMirror(demoUid, encryptedRecords, backupRun, securityLog);

    const token = issueSignedServerToken({
      uid: demoUid,
      email: profile.email,
      mode: 'demo',
      exp: Date.now() + 6 * 60 * 60 * 1000,
    });

    res.json({
      token,
      profile,
      demoRecoveryCode: plaintextCode,
      encryptedRecords,
      backupRuns: [backupRun],
      securityLogs: [securityLog],
    });
  });

  // Delete server-side vault bucket
  app.delete('/api/vault', authenticateRequest, (req: AuthedRequest, res) => {
    const authUser = req.vaultAuth;
    if (!authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    deleteVaultBucket(authUser.uid);
    res.json({ ok: true });
  });

  // Server-side AI Vault Assistant (uses gemini-4-hydrogen; never exposes GEMINI_API_KEY or unmasked secrets)
  app.post('/api/assistant/chat', async (req: AuthedRequest, res) => {
    const body = req.body as {
      message?: string;
      history?: ChatTurnInput[];
      survivalScore?: number;
      accountLossSimulated?: boolean;
      records?: EncryptedVaultRecord[];
    };

    if (!body || typeof body.message !== 'string' || !body.message.trim()) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    const cleanMessage = body.message.trim().slice(0, 2000);
    const cleanHistory: ChatTurnInput[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is ChatTurnInput =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.text === 'string'
          )
          .slice(-10)
      : [];

    // Resolve optional caller authentication strictly
    let authUser: AuthenticatedUser | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token.startsWith('ark_rec_') || token.startsWith('ark_demo_')) {
        const parsed = verifySignedServerToken(token);
        if (parsed) {
          authUser = { uid: parsed.uid, email: parsed.email, mode: parsed.mode };
        }
      } else if (token) {
        try {
          const decoded = await getAdminAuth(adminApp).verifyIdToken(token);
          authUser = { uid: decoded.uid, email: decoded.email || '', mode: 'firebase' };
        } catch {
          authUser = null;
        }
      }
    }

    const maskedItems: MaskedVaultContextItem[] = [];
    if (authUser) {
      const bucket = getUserVaultBucket(authUser.uid);
      const sourceRecords =
        Array.isArray(body.records) && body.records.length > 0
          ? body.records.filter((r) => r.ownerId === authUser!.uid)
          : bucket
            ? Object.values(bucket.items)
            : [];

      for (const rec of sourceRecords.slice(0, 40)) {
        try {
          const decrypted = decryptVaultPayload(authUser.uid, rec);
          const { safePayload } = applySensitiveDataProtection(decrypted, false);
          maskedItems.push({
            sourceService: rec.sourceService,
            itemType: rec.itemType,
            itemDate: rec.itemDate,
            title: safePayload.title,
            subtitle: safePayload.subtitle,
            summary: safePayload.summary,
            isDemoData: rec.isDemoData,
          });
        } catch {
          // Skip unreadable records
        }
      }
    }

    try {
      const reply = await generateAssistantReply({
        message: cleanMessage,
        history: cleanHistory,
        authenticated: Boolean(authUser),
        userEmail: authUser?.email,
        survivalScore: typeof body.survivalScore === 'number' ? body.survivalScore : undefined,
        accountLossSimulated: Boolean(body.accountLossSimulated),
        maskedItems,
      });
      res.json({ reply });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate assistant response.';
      res.status(502).json({ error: message });
    }
  });

  // Vite middleware for dev, static dist for production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`AccountArk server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AccountArk server:', err);
  process.exit(1);
});
