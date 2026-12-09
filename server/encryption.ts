import crypto from 'node:crypto';
import type {
  NormalizedBackupPayload,
  SensitiveFinding,
} from '../src/types/accountark.ts';

let ephemeralMasterKey: Buffer | null = null;

function resolveMasterKey(): { key: Buffer; configured: boolean } {
  const raw = process.env.ENCRYPTION_MASTER_KEY?.trim();
  if (raw && raw !== 'MY_ENCRYPTION_MASTER_KEY' && raw.length >= 16) {
    // Derive a normalized 32-byte master buffer from the configured secret
    const normalized = crypto.createHash('sha256').update(raw, 'utf8').digest();
    return { key: normalized, configured: true };
  }
  if (!ephemeralMasterKey) {
    ephemeralMasterKey = crypto.randomBytes(32);
  }
  return { key: ephemeralMasterKey, configured: false };
}

export function getEncryptionEnvironmentStatus(): {
  algorithm: 'aes-256-gcm';
  keyDerivation: 'hkdf-sha256';
  masterKeyConfigured: boolean;
} {
  const { configured } = resolveMasterKey();
  return {
    algorithm: 'aes-256-gcm',
    keyDerivation: 'hkdf-sha256',
    masterKeyConfigured: configured,
  };
}

export function deriveUserKey(userId: string): Buffer {
  if (!userId || typeof userId !== 'string') {
    throw new Error('Valid userId required for per-user key derivation');
  }
  const { key } = resolveMasterKey();
  const derived = crypto.hkdfSync(
    'sha256',
    key,
    Buffer.from(userId, 'utf8'),
    Buffer.from('accountark-vault-v1', 'utf8'),
    32
  );
  return Buffer.from(derived);
}

export function encryptVaultPayload(
  userId: string,
  payload: NormalizedBackupPayload
): {
  ciphertext: string;
  iv: string;
  authTag: string;
  checksum: string;
  sizeBytes: number;
  algorithm: 'aes-256-gcm';
  keyVersion: number;
} {
  const userKey = deriveUserKey(userId);
  const iv = crypto.randomBytes(12);
  const plaintext = JSON.stringify(payload);
  const sizeBytes = Buffer.byteLength(plaintext, 'utf8');

  const cipher = crypto.createCipheriv('aes-256-gcm', userKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  const ciphertextB64 = encrypted.toString('base64');
  const checksum = crypto
    .createHash('sha256')
    .update(ciphertextB64, 'utf8')
    .digest('hex');

  return {
    ciphertext: ciphertextB64,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    checksum,
    sizeBytes,
    algorithm: 'aes-256-gcm',
    keyVersion: 1,
  };
}

export function decryptVaultPayload(
  userId: string,
  record: {
    ciphertext: string;
    iv: string;
    authTag: string;
    checksum?: string;
  }
): NormalizedBackupPayload {
  if (record.checksum) {
    const computed = crypto
      .createHash('sha256')
      .update(record.ciphertext, 'utf8')
      .digest('hex');
    if (computed !== record.checksum) {
      throw new Error('Vault integrity checksum mismatch');
    }
  }

  const userKey = deriveUserKey(userId);
  const iv = Buffer.from(record.iv, 'base64');
  const authTag = Buffer.from(record.authTag, 'base64');
  const encrypted = Buffer.from(record.ciphertext, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', userKey, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString('utf8');

  return JSON.parse(decrypted) as NormalizedBackupPayload;
}

export function encryptSensitiveString(userId: string, plaintext: string): {
  ciphertext: string;
  iv: string;
  authTag: string;
} {
  const userKey = deriveUserKey(userId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', userKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
  };
}

export function generateOneTimeRecoveryCode(): {
  plaintextCode: string;
  hash: string;
} {
  const raw = crypto.randomBytes(8).toString('hex').toUpperCase();
  const plaintextCode = `ARK-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
  const hash = hashRecoveryCode(plaintextCode);
  return { plaintextCode, hash };
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.trim().toUpperCase();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyRecoveryCodeHash(code: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const normalized = code.trim().toUpperCase();
  const derived = crypto.scryptSync(normalized, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface PatternRule {
  category: SensitiveFinding['category'];
  regex: RegExp;
  mask: (match: string) => string;
}

const SENSITIVE_PATTERNS: PatternRule[] = [
  {
    category: 'api_key',
    regex: /\b(?:AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z\-_]{16,}|ghp_[0-9A-Za-z]{20,}|xoxb-[0-9A-Za-z\-]{16,})\b/g,
    mask: (val) => `${val.slice(0, 4)}••••••••${val.slice(-4)}`,
  },
  {
    category: 'token',
    regex: /\b(?:Bearer\s+[A-Za-z0-9\-_.]{16,}|(?:auth|access|refresh|session)_?token\s*[:=]\s*["']?[A-Za-z0-9\-_.]{12,}["']?)/gi,
    mask: (val) => {
      const idx = val.search(/[:=\s]/);
      if (idx > 0) {
        return `${val.slice(0, idx + 1)} [REDACTED TOKEN ••••${val.slice(-4)}]`;
      }
      return `[REDACTED TOKEN ••••${val.slice(-4)}]`;
    },
  },
  {
    category: 'password',
    regex: /\b(?:password|passcode|secret_?key|pin)\s*[:=]\s*["']?[^\s,;'"<>]{4,40}["']?/gi,
    mask: (val) => {
      const idx = val.search(/[:=]/);
      return idx > 0 ? `${val.slice(0, idx + 1)} ••••••••` : '••••••••';
    },
  },
  {
    category: 'credit_card',
    regex: /\b(?:\d{4}[-\s]){3}\d{4}\b/g,
    mask: (val) => `••••-••••-••••-${val.slice(-4)}`,
  },
  {
    category: 'gov_id',
    regex: /\b\d{3}-\d{2}-\d{4}\b|\b(?:passport|national\s*id|ssn)\s*[:=#]?\s*[A-Z0-9\-]{6,12}\b/gi,
    mask: (val) => `•••-••-${val.slice(-4)}`,
  },
];

function sanitizeText(
  text: string,
  field: string,
  revealSensitive: boolean,
  findings: SensitiveFinding[]
): string {
  let output = text;
  for (const rule of SENSITIVE_PATTERNS) {
    output = output.replace(rule.regex, (matched) => {
      const maskedPreview = rule.mask(matched);
      findings.push({
        field,
        category: rule.category,
        maskedPreview,
        ...(revealSensitive ? { originalValue: matched } : {}),
      });
      return revealSensitive ? matched : maskedPreview;
    });
  }
  return output;
}

export function applySensitiveDataProtection(
  payload: NormalizedBackupPayload,
  revealSensitive: boolean
): {
  safePayload: NormalizedBackupPayload;
  findings: SensitiveFinding[];
} {
  const findings: SensitiveFinding[] = [];
  const safeMetadata: Record<string, string | number | boolean> = {};

  for (const [k, v] of Object.entries(payload.metadata)) {
    if (typeof v === 'string') {
      safeMetadata[k] = sanitizeText(v, `metadata.${k}`, revealSensitive, findings);
    } else {
      safeMetadata[k] = v;
    }
  }

  const safePayload: NormalizedBackupPayload = {
    ...payload,
    title: sanitizeText(payload.title, 'title', revealSensitive, findings),
    subtitle: sanitizeText(payload.subtitle, 'subtitle', revealSensitive, findings),
    summary: sanitizeText(payload.summary, 'summary', revealSensitive, findings),
    body: sanitizeText(payload.body, 'body', revealSensitive, findings),
    metadata: safeMetadata,
  };

  return { safePayload, findings };
}
