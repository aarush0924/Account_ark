import type {
  DecryptedVaultItem,
  RetentionPeriod,
  ServiceId,
  SurvivalFactor,
  SurvivalScoreBreakdown,
  VaultUserProfile,
} from '../types/accountark';

const RETENTION_SCORES: Record<RetentionPeriod, { pts: number; label: string }> = {
  permanent: { pts: 10, label: 'Permanent archive' },
  '1_year': { pts: 8, label: '1-year retention' },
  '90_days': { pts: 6, label: '90-day retention' },
  '30_days': { pts: 4, label: '30-day retention' },
};

export function calculateSurvivalScore(params: {
  profile: VaultUserProfile | null;
  items: DecryptedVaultItem[];
  integrityVerifiedCount: number;
  integrityFailedCount: number;
  sessionMode: 'none' | 'firebase' | 'recovery' | 'demo';
}): SurvivalScoreBreakdown {
  const { profile, items, integrityVerifiedCount, integrityFailedCount, sessionMode } = params;

  // 1. Backup freshness (20 pts)
  let freshnessPts = 0;
  let freshnessDetail = 'No backup completed yet';
  let freshnessStatus: SurvivalFactor['status'] = 'missing';
  if (profile?.lastBackupAt) {
    const ageHours = (Date.now() - new Date(profile.lastBackupAt).getTime()) / (1000 * 60 * 60);
    if (ageHours <= 24) {
      freshnessPts = 20;
      freshnessStatus = 'optimal';
      freshnessDetail = 'Backed up within the last 24 hours';
    } else if (ageHours <= 24 * 7) {
      freshnessPts = 14;
      freshnessStatus = 'partial';
      freshnessDetail = 'Backed up within the last 7 days';
    } else if (ageHours <= 24 * 30) {
      freshnessPts = 7;
      freshnessStatus = 'partial';
      freshnessDetail = 'Backup is over 7 days old';
    } else {
      freshnessPts = 3;
      freshnessStatus = 'partial';
      freshnessDetail = 'Backup is over 30 days old';
    }
  }

  // 2. Protected services coverage (20 pts)
  const coveredServices = new Set<ServiceId>(items.map((i) => i.sourceService));
  const serviceCount = coveredServices.size;
  const servicePts = Math.min(20, Math.round((serviceCount / 8) * 20));
  const serviceStatus: SurvivalFactor['status'] =
    serviceCount >= 6 ? 'optimal' : serviceCount > 0 ? 'partial' : 'missing';

  // 3. Recovery-code setup (15 pts)
  let recoveryPts = 0;
  let recoveryStatus: SurvivalFactor['status'] = 'missing';
  let recoveryDetail = 'One-time recovery code not configured';
  if (profile?.recoveryCodeHash && profile.recoveryCodeConfirmed) {
    recoveryPts = 15;
    recoveryStatus = 'optimal';
    recoveryDetail = 'Hashed recovery code saved & confirmed';
  } else if (profile?.recoveryCodeHash) {
    recoveryPts = 7;
    recoveryStatus = 'partial';
    recoveryDetail = 'Recovery code generated; confirmation pending';
  }

  // 4. Encryption status (15 pts)
  const encryptionPts = items.length > 0 ? 15 : 10;
  const encryptionStatus: SurvivalFactor['status'] = items.length > 0 ? 'optimal' : 'partial';

  // 5. Independent authentication (10 pts)
  const authPts = sessionMode === 'firebase' || sessionMode === 'recovery' ? 10 : sessionMode === 'demo' ? 8 : 0;
  const authStatus: SurvivalFactor['status'] =
    authPts === 10 ? 'optimal' : authPts > 0 ? 'partial' : 'missing';

  // 6. Backup integrity (10 pts)
  let integrityPts = 0;
  let integrityStatus: SurvivalFactor['status'] = 'missing';
  let integrityDetail = 'No encrypted records verified yet';
  if (integrityVerifiedCount > 0 && integrityFailedCount === 0) {
    integrityPts = 10;
    integrityStatus = 'optimal';
    integrityDetail = `${integrityVerifiedCount} records passed SHA-256 & GCM verification`;
  } else if (integrityVerifiedCount > 0) {
    integrityPts = 5;
    integrityStatus = 'partial';
    integrityDetail = `${integrityFailedCount} record(s) failed integrity verification`;
  }

  // 7. Retention configuration (10 pts)
  const ret = profile?.retentionPeriod ? RETENTION_SCORES[profile.retentionPeriod] : { pts: 4, label: 'Default retention' };
  const retentionStatus: SurvivalFactor['status'] =
    ret.pts >= 8 ? 'optimal' : 'partial';

  const factors: SurvivalFactor[] = [
    {
      id: 'freshness',
      label: 'Backup freshness',
      points: freshnessPts,
      maxPoints: 20,
      status: freshnessStatus,
      detail: freshnessDetail,
    },
    {
      id: 'services',
      label: 'Protected services',
      points: servicePts,
      maxPoints: 20,
      status: serviceStatus,
      detail: `${serviceCount} of 8 Google ecosystem nodes archived`,
    },
    {
      id: 'recovery',
      label: 'Recovery-code setup',
      points: recoveryPts,
      maxPoints: 15,
      status: recoveryStatus,
      detail: recoveryDetail,
    },
    {
      id: 'encryption',
      label: 'Encryption status',
      points: encryptionPts,
      maxPoints: 15,
      status: encryptionStatus,
      detail: 'AES-256-GCM with per-user HKDF keys and unique IVs',
    },
    {
      id: 'auth',
      label: 'Independent authentication',
      points: authPts,
      maxPoints: 10,
      status: authStatus,
      detail:
        sessionMode === 'demo'
          ? 'Isolated demo vault active (create an email/password account for permanent ownership)'
          : 'Vault login decoupled from Google Account credentials',
    },
    {
      id: 'integrity',
      label: 'Backup integrity',
      points: integrityPts,
      maxPoints: 10,
      status: integrityStatus,
      detail: integrityDetail,
    },
    {
      id: 'retention',
      label: 'Retention configuration',
      points: ret.pts,
      maxPoints: 10,
      status: retentionStatus,
      detail: `${ret.label}${profile?.dailyBackupEnabled ? ' · Daily schedule enabled' : ''}`,
    },
  ];

  const totalScore = factors.reduce((sum, f) => sum + f.points, 0);
  return { totalScore, factors };
}
