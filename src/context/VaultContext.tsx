import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  clearGoogleAccessToken,
  connectGoogleDataSource,
  db,
  disconnectGoogleDataSource,
  getGoogleAccessToken,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import { calculateSurvivalScore } from '../lib/survivalScore';
import type {
  BackupRunRecord,
  DecryptedVaultItem,
  EncryptedVaultRecord,
  RetentionPeriod,
  SecurityLogRecord,
  ServiceId,
  SurvivalScoreBreakdown,
  VaultUserProfile,
} from '../types/accountark';

export type SessionMode = 'none' | 'firebase' | 'recovery' | 'demo';

export interface BackupProgressState {
  running: boolean;
  currentService: ServiceId | null;
  completedServices: ServiceId[];
  totalServices: ServiceId[];
  results: Array<{
    service: ServiceId;
    status: 'connected' | 'demo' | 'warning';
    itemCount: number;
    sizeBytes: number;
    message: string;
  }>;
}

interface VaultContextValue {
  authReady: boolean;
  sessionMode: SessionMode;
  firebaseUser: User | null;
  profile: VaultUserProfile | null;
  encryptedRecords: EncryptedVaultRecord[];
  decryptedItems: DecryptedVaultItem[];
  backupRuns: BackupRunRecord[];
  securityLogs: SecurityLogRecord[];
  integrity: { verifiedCount: number; failedCount: number };
  survivalScore: SurvivalScoreBreakdown;
  googleTokenAvailable: boolean;
  accountLossSimulated: boolean;
  loading: boolean;
  backupProgress: BackupProgressState;
  encryptionEnv: {
    algorithm: string;
    keyDerivation: string;
    masterKeyConfigured: boolean;
  };
  errorMessage: string | null;
  clearError: () => void;
  createAccountArkAccount: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<VaultUserProfile>;
  signInAccountArk: (email: string, password: string) => Promise<void>;
  unlockWithRecoveryCode: (email: string, recoveryCode: string) => Promise<void>;
  startDemoMode: () => Promise<{ demoRecoveryCode: string }>;
  generateRecoveryCode: () => Promise<{ plaintextCode: string; recoveryCodeHash: string }>;
  confirmRecoveryCodeSaved: (hash: string) => Promise<void>;
  connectGoogleAccount: () => Promise<{ email: string; displayName: string }>;
  disconnectGoogleAccount: () => Promise<void>;
  runManualBackup: (options?: {
    services?: ServiceId[];
    useDemoFallback?: boolean;
  }) => Promise<void>;
  revealSensitiveItem: (itemId: string) => Promise<void>;
  hideSensitiveItems: () => Promise<void>;
  updateVaultSettings: (patch: {
    retentionPeriod?: RetentionPeriod;
    dailyBackupEnabled?: boolean;
    selectedServices?: ServiceId[];
  }) => Promise<void>;
  exportVaultArchive: (itemId?: string) => Promise<void>;
  deleteAccountArkVault: () => Promise<void>;
  toggleAccountLossSimulation: (active: boolean) => void;
  signOutVault: () => Promise<void>;
  askAssistant: (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; text: string }>
  ) => Promise<string>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

const ALL_SERVICE_IDS: ServiceId[] = [
  'gmail',
  'drive',
  'photos',
  'contacts',
  'calendar',
  'youtube',
  'maps',
  'chrome',
];

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [sessionMode, setSessionMode] = useState<SessionMode>('none');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [serverBearerToken, setServerBearerToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<VaultUserProfile | null>(null);
  const [encryptedRecords, setEncryptedRecords] = useState<EncryptedVaultRecord[]>([]);
  const [decryptedItems, setDecryptedItems] = useState<DecryptedVaultItem[]>([]);
  const [backupRuns, setBackupRuns] = useState<BackupRunRecord[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityLogRecord[]>([]);
  const [integrity, setIntegrity] = useState({ verifiedCount: 0, failedCount: 0 });
  const [googleTokenAvailable, setGoogleTokenAvailable] = useState(false);
  const [accountLossSimulated, setAccountLossSimulated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [encryptionEnv, setEncryptionEnv] = useState({
    algorithm: 'aes-256-gcm',
    keyDerivation: 'hkdf-sha256',
    masterKeyConfigured: false,
  });
  const [backupProgress, setBackupProgress] = useState<BackupProgressState>({
    running: false,
    currentService: null,
    completedServices: [],
    totalServices: [],
    results: [],
  });

  const clearError = useCallback(() => setErrorMessage(null), []);

  const getApiToken = useCallback(async (): Promise<string> => {
    if (serverBearerToken) return serverBearerToken;
    if (auth.currentUser) {
      return auth.currentUser.getIdToken();
    }
    throw new Error('Authentication session required.');
  }, [serverBearerToken]);

  const decryptRecordsOnServer = useCallback(
    async (
      records: EncryptedVaultRecord[],
      tokenOverride?: string,
      revealItemId?: string
    ) => {
      if (records.length === 0) {
        setDecryptedItems([]);
        setIntegrity({ verifiedCount: 0, failedCount: 0 });
        return;
      }
      const token = tokenOverride || (await getApiToken());
      const res = await fetch('/api/vault/decrypt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ records, revealItemId }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Failed to decrypt vault archive.');
      }
      const data = (await res.json()) as {
        items: DecryptedVaultItem[];
        integrity: { verifiedCount: number; failedCount: number };
        securityLog?: SecurityLogRecord;
      };
      setDecryptedItems(data.items);
      setIntegrity(data.integrity);
      if (data.securityLog) {
        setSecurityLogs((prev) => [data.securityLog!, ...prev]);
      }
    },
    [getApiToken]
  );

  const loadFirebaseVaultData = useCallback(
    async (user: User) => {
      const uid = user.uid;
      const userDocPath = `users/${uid}`;
      try {
        const userSnap = await getDoc(doc(db, 'users', uid));
        let loadedProfile: VaultUserProfile | null = null;
        if (userSnap.exists()) {
          const d = userSnap.data();
          loadedProfile = {
            uid: d.uid,
            email: d.email,
            displayName: d.displayName,
            recoveryCodeHash: d.recoveryCodeHash || '',
            recoveryCodeConfirmed: Boolean(d.recoveryCodeConfirmed),
            retentionPeriod: d.retentionPeriod || '1_year',
            dailyBackupEnabled: Boolean(d.dailyBackupEnabled),
            selectedServices: Array.isArray(d.selectedServices)
              ? d.selectedServices
              : ALL_SERVICE_IDS,
            connectedGoogleEmail: d.connectedGoogleEmail || '',
            connectedGoogleName: d.connectedGoogleName || '',
            googleConnected: Boolean(d.googleConnected),
            lastBackupAt: d.lastBackupAt || '',
            nextBackupAt: d.nextBackupAt || '',
          };
          setProfile(loadedProfile);
        }

        const itemsPath = `users/${uid}/vaultItems`;
        const itemsSnap = await getDocs(
          query(
            collection(db, itemsPath),
            where('ownerId', '==', uid),
            limit(100)
          )
        );
        const encRecords: EncryptedVaultRecord[] = itemsSnap.docs.map((docSnap) => {
          const x = docSnap.data();
          return {
            id: x.id,
            ownerId: x.ownerId,
            sourceService: x.sourceService,
            itemType: x.itemType,
            sizeBytes: x.sizeBytes,
            itemDate: x.itemDate,
            backupRunId: x.backupRunId,
            isDemoData: Boolean(x.isDemoData),
            algorithm: x.algorithm,
            keyVersion: x.keyVersion,
            ciphertext: x.ciphertext,
            iv: x.iv,
            authTag: x.authTag,
            checksum: x.checksum,
          };
        });
        setEncryptedRecords(encRecords);

        const runsPath = `users/${uid}/backupRuns`;
        const runsSnap = await getDocs(
          query(
            collection(db, runsPath),
            where('ownerId', '==', uid),
            limit(20)
          )
        );
        const runs: BackupRunRecord[] = runsSnap.docs
          .map((r) => {
            const x = r.data();
            const ts = x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : new Date().toISOString();
            return {
              id: x.id,
              ownerId: x.ownerId,
              itemCount: x.itemCount,
              totalSizeBytes: x.totalSizeBytes,
              status: x.status,
              servicesBackedUp: x.servicesBackedUp || [],
              mode: x.mode,
              createdAtIso: ts,
            };
          })
          .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
        setBackupRuns(runs);

        const logsPath = `users/${uid}/securityLogs`;
        const logsSnap = await getDocs(
          query(
            collection(db, logsPath),
            where('ownerId', '==', uid),
            limit(30)
          )
        );
        const logs: SecurityLogRecord[] = logsSnap.docs
          .map((l) => {
            const x = l.data();
            const ts = x.createdAt?.toDate ? x.createdAt.toDate().toISOString() : new Date().toISOString();
            return {
              id: x.id,
              ownerId: x.ownerId,
              action: x.action,
              summary: x.summary,
              createdAtIso: ts,
            };
          })
          .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
        setSecurityLogs(logs);

        const token = await user.getIdToken();
        if (loadedProfile) {
          await fetch('/api/vault/sync-profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(loadedProfile),
          });
        }
        await decryptRecordsOnServer(encRecords, token);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userDocPath);
      }
    },
    [decryptRecordsOnServer]
  );

  // Startup health + Firestore connection test + Auth state listener
  useEffect(() => {
    void testFirestoreConnection();
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { encryption?: typeof encryptionEnv }) => {
        if (d.encryption) setEncryptionEnv(d.encryption);
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setServerBearerToken(null);
        setSessionMode('firebase');
        try {
          await loadFirebaseVaultData(user);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to load your encrypted vault.'
          );
        }
      } else {
        setSessionMode((prev) => (prev === 'recovery' || prev === 'demo' ? prev : 'none'));
      }
      setAuthReady(true);
    });

    return unsub;
  }, [loadFirebaseVaultData]);

  const createAccountArkAccount = useCallback(
    async (email: string, password: string, displayName: string): Promise<VaultUserProfile> => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }

        const safeDisplayName = (displayName.trim() || email.split('@')[0] || 'Vault Owner').slice(0, 120);
        const newProfile: VaultUserProfile = {
          uid: cred.user.uid,
          email: (cred.user.email || email.trim()).slice(0, 256),
          displayName: safeDisplayName,
          recoveryCodeHash: '',
          recoveryCodeConfirmed: false,
          retentionPeriod: '1_year',
          dailyBackupEnabled: true,
          selectedServices: [...ALL_SERVICE_IDS],
          connectedGoogleEmail: '',
          connectedGoogleName: '',
          googleConnected: false,
          lastBackupAt: '',
          nextBackupAt: '',
        };

        try {
          await setDoc(doc(db, 'users', cred.user.uid), {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const logId = `log_${Date.now()}`;
          await setDoc(doc(db, `users/${cred.user.uid}/securityLogs`, logId), {
            id: logId,
            ownerId: cred.user.uid,
            action: 'account_created',
            summary: 'Independent AccountArk vault account created.',
            createdAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.CREATE, `users/${cred.user.uid}`);
        }

        const token = await cred.user.getIdToken();
        await fetch('/api/vault/sync-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(newProfile),
        });

        setProfile(newProfile);
        setSessionMode('firebase');
        setAccountLossSimulated(false);
        return newProfile;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Account creation failed.';
        setErrorMessage(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const signInAccountArk = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setAccountLossSimulated(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setErrorMessage(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const unlockWithRecoveryCode = useCallback(
    async (email: string, recoveryCode: string) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetch('/api/recovery/unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), recoveryCode: recoveryCode.trim() }),
        });
        const data = (await res.json()) as {
          error?: string;
          token?: string;
          profile?: VaultUserProfile;
          encryptedRecords?: EncryptedVaultRecord[];
          backupRuns?: BackupRunRecord[];
          securityLogs?: SecurityLogRecord[];
        };
        if (!res.ok || !data.token || !data.profile) {
          throw new Error(data.error || 'Recovery verification failed.');
        }

        setServerBearerToken(data.token);
        setSessionMode('recovery');
        setProfile(data.profile);
        setEncryptedRecords(data.encryptedRecords || []);
        setBackupRuns(data.backupRuns || []);
        setSecurityLogs(data.securityLogs || []);
        setAccountLossSimulated(true);
        await decryptRecordsOnServer(data.encryptedRecords || [], data.token);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Recovery access failed.';
        setErrorMessage(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [decryptRecordsOnServer]
  );

  const startDemoMode = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/demo/start', { method: 'POST' });
      const data = (await res.json()) as {
        token: string;
        profile: VaultUserProfile;
        demoRecoveryCode: string;
        encryptedRecords: EncryptedVaultRecord[];
        backupRuns: BackupRunRecord[];
        securityLogs: SecurityLogRecord[];
      };
      if (!res.ok || !data.token) {
        throw new Error('Could not initialize secure demo vault.');
      }

      setServerBearerToken(data.token);
      setSessionMode('demo');
      setProfile(data.profile);
      setEncryptedRecords(data.encryptedRecords);
      setBackupRuns(data.backupRuns);
      setSecurityLogs(data.securityLogs);
      setGoogleTokenAvailable(false);
      setAccountLossSimulated(false);
      await decryptRecordsOnServer(data.encryptedRecords, data.token);
      return { demoRecoveryCode: data.demoRecoveryCode };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Demo initialization failed.';
      setErrorMessage(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [decryptRecordsOnServer]);

  const generateRecoveryCode = useCallback(async () => {
    const token = await getApiToken();
    const res = await fetch('/api/recovery-code/generate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error('Failed to generate recovery code.');
    }
    const data = (await res.json()) as {
      plaintextCode: string;
      recoveryCodeHash: string;
    };

    if (sessionMode === 'firebase' && firebaseUser) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          recoveryCodeHash: data.recoveryCodeHash,
          recoveryCodeConfirmed: false,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }

    setProfile((prev) =>
      prev
        ? { ...prev, recoveryCodeHash: data.recoveryCodeHash, recoveryCodeConfirmed: false }
        : prev
    );
    return data;
  }, [firebaseUser, getApiToken, sessionMode]);

  const confirmRecoveryCodeSaved = useCallback(
    async (hash: string) => {
      if (sessionMode === 'firebase' && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            recoveryCodeHash: hash,
            recoveryCodeConfirmed: true,
            updatedAt: serverTimestamp(),
          });
          const logId = `log_${Date.now()}`;
          await setDoc(doc(db, `users/${firebaseUser.uid}/securityLogs`, logId), {
            id: logId,
            ownerId: firebaseUser.uid,
            action: 'recovery_code_confirmed',
            summary: 'One-time recovery code downloaded and confirmed by owner.',
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }

      const nextProfile = profile
        ? { ...profile, recoveryCodeHash: hash, recoveryCodeConfirmed: true }
        : null;
      if (nextProfile) {
        setProfile(nextProfile);
        const token = await getApiToken();
        await fetch('/api/vault/sync-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(nextProfile),
        });
      }
    },
    [firebaseUser, getApiToken, profile, sessionMode]
  );

  const connectGoogleAccount = useCallback(async () => {
    setErrorMessage(null);
    const result = await connectGoogleDataSource();
    setGoogleTokenAvailable(true);

    const token = await getApiToken();
    // Encrypt session token metadata envelope server-side
    await fetch('/api/vault/encrypt-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tokenValue: result.accessToken.slice(0, 24) }),
    });

    if (sessionMode === 'firebase' && firebaseUser) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          connectedGoogleEmail: result.email,
          connectedGoogleName: result.displayName,
          googleConnected: true,
          updatedAt: serverTimestamp(),
        });
        const logId = `log_${Date.now()}`;
        await setDoc(doc(db, `users/${firebaseUser.uid}/securityLogs`, logId), {
          id: logId,
          ownerId: firebaseUser.uid,
          action: 'google_connected',
          summary: `Connected Google Account (${result.email}) as read-only data source.`,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }

    const updatedProfile = profile
      ? {
          ...profile,
          connectedGoogleEmail: result.email,
          connectedGoogleName: result.displayName,
          googleConnected: true,
        }
      : null;
    if (updatedProfile) {
      setProfile(updatedProfile);
      await fetch('/api/vault/sync-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updatedProfile),
      });
    }

    setAccountLossSimulated(false);
    return { email: result.email, displayName: result.displayName };
  }, [firebaseUser, getApiToken, profile, sessionMode]);

  const disconnectGoogleAccount = useCallback(async () => {
    await disconnectGoogleDataSource();
    setGoogleTokenAvailable(false);
    if (sessionMode === 'firebase' && firebaseUser) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          connectedGoogleEmail: '',
          connectedGoogleName: '',
          googleConnected: false,
          updatedAt: serverTimestamp(),
        });
        const logId = `log_${Date.now()}`;
        await setDoc(doc(db, `users/${firebaseUser.uid}/securityLogs`, logId), {
          id: logId,
          ownerId: firebaseUser.uid,
          action: 'google_disconnected',
          summary: 'Disconnected live Google Account source. Encrypted vault preserved.',
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
    const updatedProfile = profile
      ? {
          ...profile,
          connectedGoogleEmail: '',
          connectedGoogleName: '',
          googleConnected: false,
        }
      : null;
    if (updatedProfile) {
      setProfile(updatedProfile);
      const token = await getApiToken();
      await fetch('/api/vault/sync-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updatedProfile),
      });
    }
  }, [firebaseUser, getApiToken, profile, sessionMode]);

  const runManualBackup = useCallback(
    async (options?: { services?: ServiceId[]; useDemoFallback?: boolean }) => {
      if (!profile) return;
      const targetServices =
        options?.services && options.services.length > 0
          ? options.services
          : profile.selectedServices.length > 0
            ? profile.selectedServices
            : ALL_SERVICE_IDS;

      setErrorMessage(null);
      setBackupProgress({
        running: true,
        currentService: targetServices[0] || null,
        completedServices: [],
        totalServices: targetServices,
        results: [],
      });

      try {
        const token = await getApiToken();
        const googleToken = getGoogleAccessToken();
        const useDemoFallback = Boolean(
          options?.useDemoFallback || sessionMode === 'demo' || !googleToken
        );

        // Animate service-by-service progress smoothly while server fetches & encrypts
        for (let i = 0; i < targetServices.length; i++) {
          setBackupProgress((prev) => ({
            ...prev,
            currentService: targetServices[i],
            completedServices: targetServices.slice(0, i),
          }));
          await new Promise((r) => setTimeout(r, 140));
        }

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        };
        if (googleToken && !useDemoFallback) {
          headers['x-google-access-token'] = googleToken;
        }

        const res = await fetch('/api/vault/backup', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            services: targetServices,
            useDemoFallback,
            mode: sessionMode === 'demo' ? 'demo' : 'manual',
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || 'Backup execution failed.');
        }

        const data = (await res.json()) as {
          runId: string;
          lastBackupAt: string;
          nextBackupAt: string;
          serviceSummaries: BackupProgressState['results'];
          encryptedRecords: EncryptedVaultRecord[];
          backupRun: BackupRunRecord;
          securityLog: SecurityLogRecord;
        };

        // Persist encrypted payloads to Firestore when authenticated via Firebase
        if (sessionMode === 'firebase' && firebaseUser) {
          const uid = firebaseUser.uid;
          try {
            const batch = writeBatch(db);
            for (const rec of data.encryptedRecords) {
              const { createdAtIso: _omit, ...docPayload } = rec;
              batch.set(doc(db, `users/${uid}/vaultItems`, rec.id), {
                ...docPayload,
                createdAt: serverTimestamp(),
              });
            }
            batch.set(doc(db, `users/${uid}/backupRuns`, data.backupRun.id), {
              id: data.backupRun.id,
              ownerId: uid,
              itemCount: data.backupRun.itemCount,
              totalSizeBytes: data.backupRun.totalSizeBytes,
              status: data.backupRun.status,
              servicesBackedUp: data.backupRun.servicesBackedUp,
              mode: data.backupRun.mode,
              createdAt: serverTimestamp(),
            });
            batch.set(doc(db, `users/${uid}/securityLogs`, data.securityLog.id), {
              id: data.securityLog.id,
              ownerId: uid,
              action: data.securityLog.action,
              summary: data.securityLog.summary,
              createdAt: serverTimestamp(),
            });
            batch.update(doc(db, 'users', uid), {
              lastBackupAt: data.lastBackupAt,
              nextBackupAt: data.nextBackupAt,
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
          } catch (fsErr) {
            handleFirestoreError(fsErr, OperationType.WRITE, `users/${uid}/vaultItems`);
          }
        }

        // Merge updated encrypted records locally and decrypt via server endpoint
        const mergedMap = new Map<string, EncryptedVaultRecord>();
        for (const existingRec of encryptedRecords) {
          mergedMap.set(existingRec.id, existingRec);
        }
        for (const newRec of data.encryptedRecords) {
          mergedMap.set(newRec.id, newRec);
        }
        const mergedList = Array.from(mergedMap.values());
        setEncryptedRecords(mergedList);
        setBackupRuns((prev) => [data.backupRun, ...prev]);
        setSecurityLogs((prev) => [data.securityLog, ...prev]);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                lastBackupAt: data.lastBackupAt,
                nextBackupAt: data.nextBackupAt,
              }
            : prev
        );

        await decryptRecordsOnServer(mergedList, token);

        setBackupProgress({
          running: false,
          currentService: null,
          completedServices: targetServices,
          totalServices: targetServices,
          results: data.serviceSummaries,
        });
      } catch (err) {
        setBackupProgress((prev) => ({ ...prev, running: false, currentService: null }));
        const msg = err instanceof Error ? err.message : 'Backup failed.';
        setErrorMessage(msg);
        throw err;
      }
    },
    [decryptRecordsOnServer, encryptedRecords, firebaseUser, getApiToken, profile, sessionMode]
  );

  const revealSensitiveItem = useCallback(
    async (itemId: string) => {
      await decryptRecordsOnServer(encryptedRecords, undefined, itemId);
    },
    [decryptRecordsOnServer, encryptedRecords]
  );

  const hideSensitiveItems = useCallback(async () => {
    await decryptRecordsOnServer(encryptedRecords);
  }, [decryptRecordsOnServer, encryptedRecords]);

  const updateVaultSettings = useCallback(
    async (patch: {
      retentionPeriod?: RetentionPeriod;
      dailyBackupEnabled?: boolean;
      selectedServices?: ServiceId[];
    }) => {
      if (!profile) return;
      const updated: VaultUserProfile = {
        ...profile,
        ...(patch.retentionPeriod ? { retentionPeriod: patch.retentionPeriod } : {}),
        ...(typeof patch.dailyBackupEnabled === 'boolean'
          ? { dailyBackupEnabled: patch.dailyBackupEnabled }
          : {}),
        ...(patch.selectedServices ? { selectedServices: patch.selectedServices } : {}),
      };

      if (sessionMode === 'firebase' && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            retentionPeriod: updated.retentionPeriod,
            dailyBackupEnabled: updated.dailyBackupEnabled,
            selectedServices: updated.selectedServices,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }

      setProfile(updated);
      const token = await getApiToken();
      await fetch('/api/vault/sync-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updated),
      });
    },
    [firebaseUser, getApiToken, profile, sessionMode]
  );

  const exportVaultArchive = useCallback(
    async (itemId?: string) => {
      const token = await getApiToken();
      const res = await fetch('/api/vault/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          records: encryptedRecords,
          itemId,
        }),
      });
      if (!res.ok) {
        throw new Error('Failed to export archive.');
      }
      const bundle = await res.json();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = itemId
        ? `accountark-item-${itemId}.json`
        : `accountark-vault-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    [encryptedRecords, getApiToken]
  );

  const deleteAccountArkVault = useCallback(async () => {
    const token = await getApiToken();
    await fetch('/api/vault', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    if (sessionMode === 'firebase' && firebaseUser) {
      const uid = firebaseUser.uid;
      try {
        const subcollections = ['vaultItems', 'backupRuns', 'securityLogs'];
        for (const sub of subcollections) {
          const snap = await getDocs(
            query(
              collection(db, `users/${uid}/${sub}`),
              where('ownerId', '==', uid),
              limit(100)
            )
          );
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
        await deleteDoc(doc(db, 'users', uid));
        await signOut(auth);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      }
    }

    clearGoogleAccessToken();
    await disconnectGoogleDataSource();
    setServerBearerToken(null);
    setSessionMode('none');
    setProfile(null);
    setEncryptedRecords([]);
    setDecryptedItems([]);
    setBackupRuns([]);
    setSecurityLogs([]);
    setGoogleTokenAvailable(false);
    setAccountLossSimulated(false);
  }, [firebaseUser, getApiToken, sessionMode]);

  const signOutVault = useCallback(async () => {
    clearGoogleAccessToken();
    await disconnectGoogleDataSource();
    if (firebaseUser) {
      await signOut(auth);
    }
    setServerBearerToken(null);
    setSessionMode('none');
    setProfile(null);
    setEncryptedRecords([]);
    setDecryptedItems([]);
    setBackupRuns([]);
    setSecurityLogs([]);
    setGoogleTokenAvailable(false);
    setAccountLossSimulated(false);
  }, [firebaseUser]);

  const survivalScore = useMemo(
    () =>
      calculateSurvivalScore({
        profile,
        items: decryptedItems,
        integrityVerifiedCount: integrity.verifiedCount,
        integrityFailedCount: integrity.failedCount,
        sessionMode,
      }),
    [decryptedItems, integrity.failedCount, integrity.verifiedCount, profile, sessionMode]
  );

  const askAssistant = useCallback(
    async (
      message: string,
      history: Array<{ role: 'user' | 'assistant'; text: string }>
    ): Promise<string> => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (sessionMode !== 'none') {
        try {
          const token = await getApiToken();
          headers.Authorization = `Bearer ${token}`;
        } catch {
          // Proceed unauthenticated if no active session
        }
      }

      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message,
          history,
          survivalScore: sessionMode !== 'none' ? survivalScore.totalScore : undefined,
          accountLossSimulated,
          records: sessionMode === 'firebase' ? encryptedRecords : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Assistant request failed.');
      }
      return data.reply;
    },
    [accountLossSimulated, encryptedRecords, getApiToken, sessionMode, survivalScore.totalScore]
  );

  const value: VaultContextValue = {
    authReady,
    sessionMode,
    firebaseUser,
    profile,
    encryptedRecords,
    decryptedItems,
    backupRuns,
    securityLogs,
    integrity,
    survivalScore,
    googleTokenAvailable,
    accountLossSimulated,
    loading,
    backupProgress,
    encryptionEnv,
    errorMessage,
    clearError,
    createAccountArkAccount,
    signInAccountArk,
    unlockWithRecoveryCode,
    startDemoMode,
    generateRecoveryCode,
    confirmRecoveryCodeSaved,
    connectGoogleAccount,
    disconnectGoogleAccount,
    runManualBackup,
    revealSensitiveItem,
    hideSensitiveItems,
    updateVaultSettings,
    exportVaultArchive,
    deleteAccountArkVault,
    toggleAccountLossSimulation: setAccountLossSimulated,
    signOutVault,
    askAssistant,
  };

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be used within VaultProvider');
  return ctx;
}
