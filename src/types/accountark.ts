export type ServiceId =
  | 'gmail'
  | 'drive'
  | 'photos'
  | 'contacts'
  | 'calendar'
  | 'youtube'
  | 'maps'
  | 'chrome';

export type ItemType =
  | 'email'
  | 'file'
  | 'contact'
  | 'event'
  | 'photo'
  | 'video'
  | 'location'
  | 'bookmark';

export type RetentionPeriod = '30_days' | '90_days' | '1_year' | 'permanent';

export type ConnectorStatus = 'connected' | 'demo' | 'warning' | 'unavailable';

export interface SensitiveFinding {
  field: string;
  category: 'password' | 'api_key' | 'token' | 'credit_card' | 'gov_id';
  maskedPreview: string;
  originalValue?: string;
}

export interface NormalizedBackupPayload {
  title: string;
  subtitle: string;
  summary: string;
  body: string;
  metadata: Record<string, string | number | boolean>;
  imageUrl?: string;
  sourceUrl?: string;
  tags: string[];
}

export interface EncryptedVaultRecord {
  id: string;
  ownerId: string;
  sourceService: ServiceId;
  itemType: ItemType;
  sizeBytes: number;
  itemDate: string;
  backupRunId: string;
  isDemoData: boolean;
  algorithm: 'aes-256-gcm';
  keyVersion: number;
  ciphertext: string;
  iv: string;
  authTag: string;
  checksum: string;
  createdAtIso?: string;
}

export interface DecryptedVaultItem {
  id: string;
  ownerId: string;
  sourceService: ServiceId;
  itemType: ItemType;
  sizeBytes: number;
  itemDate: string;
  backupRunId: string;
  isDemoData: boolean;
  checksum: string;
  payload: NormalizedBackupPayload;
  sensitiveFindings: SensitiveFinding[];
  hasSensitiveData: boolean;
}

export interface VaultUserProfile {
  uid: string;
  email: string;
  displayName: string;
  recoveryCodeHash: string;
  recoveryCodeConfirmed: boolean;
  retentionPeriod: RetentionPeriod;
  dailyBackupEnabled: boolean;
  selectedServices: ServiceId[];
  connectedGoogleEmail: string;
  connectedGoogleName: string;
  googleConnected: boolean;
  lastBackupAt: string;
  nextBackupAt: string;
}

export interface BackupRunRecord {
  id: string;
  ownerId: string;
  itemCount: number;
  totalSizeBytes: number;
  status: 'completed' | 'partial' | 'failed';
  servicesBackedUp: ServiceId[];
  mode: 'manual' | 'scheduled' | 'demo';
  createdAtIso: string;
}

export interface SecurityLogRecord {
  id: string;
  ownerId: string;
  action: string;
  summary: string;
  createdAtIso: string;
}

export interface SurvivalFactor {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  status: 'optimal' | 'partial' | 'missing';
  detail: string;
}

export interface SurvivalScoreBreakdown {
  totalScore: number;
  factors: SurvivalFactor[];
}

export interface ServiceDescriptor {
  id: ServiceId;
  name: string;
  itemType: ItemType;
  connectorKind: 'live' | 'demo';
  description: string;
}

export const ALL_SERVICES: ServiceDescriptor[] = [
  {
    id: 'gmail',
    name: 'Gmail',
    itemType: 'email',
    connectorKind: 'live',
    description: 'Message metadata, headers, and readable snippets',
  },
  {
    id: 'drive',
    name: 'Google Drive',
    itemType: 'file',
    connectorKind: 'live',
    description: 'Document metadata, file inventory, and folder paths',
  },
  {
    id: 'contacts',
    name: 'Contacts',
    itemType: 'contact',
    connectorKind: 'live',
    description: 'Address book names, emails, phones, and organizations',
  },
  {
    id: 'calendar',
    name: 'Calendar',
    itemType: 'event',
    connectorKind: 'live',
    description: 'Upcoming and historical schedule events and locations',
  },
  {
    id: 'photos',
    name: 'Google Photos',
    itemType: 'photo',
    connectorKind: 'demo',
    description: 'Simulated photo library metadata and albums',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    itemType: 'video',
    connectorKind: 'demo',
    description: 'Simulated saved playlists and watch archive',
  },
  {
    id: 'maps',
    name: 'Google Maps',
    itemType: 'location',
    connectorKind: 'demo',
    description: 'Simulated saved places and timeline waypoints',
  },
  {
    id: 'chrome',
    name: 'Chrome',
    itemType: 'bookmark',
    connectorKind: 'demo',
    description: 'Simulated saved browser bookmarks and folders',
  },
];
