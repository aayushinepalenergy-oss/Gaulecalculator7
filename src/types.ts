export type Language = 'en' | 'ne' | 'hi' | 'bho' | 'mai';
export type Currency = 'NPR' | 'INR';

export type ToolCategory =
  | 'all'
  | 'milk'
  | 'shop'
  | 'finance'
  | 'construction'
  | 'dates';

export interface CalculatorMeta {
  id: string;
  nameEn: string;
  nameNe: string;
  nameHi?: string;
  nameBho?: string;
  nameMai?: string;
  category: ToolCategory;
  categoryNameEn: string;
  categoryNameNe: string;
  categoryNameHi?: string;
  categoryNameBho?: string;
  categoryNameMai?: string;
  iconType: string;
  colorGradient: string;
  bgColor: string;
  descEn: string;
  descNe: string;
  descHi?: string;
  descBho?: string;
  descMai?: string;
  isPopular?: boolean;
}

export interface CalculationHistoryItem {
  id: string;
  toolId: string;
  toolName: string;
  date: string;
  bsDate?: string;
  title: string;
  summary: string;
  amount: number;
  currency: Currency;
  details: Record<string, string | number>;
  timestamp: number;
}

export interface MilkDiaryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  bsDate: string;
  morningLtr: number;
  eveningLtr: number;
  totalLtr: number;
  ratePerLtr: number;
  totalPrice: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: 'Uncategorized' | 'Personal' | 'Daily Tasks' | 'Milk Ledger' | 'Shop';
  createdAt: number;
  updatedAt: number;
  isPinned?: boolean;
}

export interface ByajPayment {
  id: string;
  date: string;
  amount: number;
  type: 'interest' | 'principal';
  note?: string;
  direction?: 'received' | 'made';
  method?: 'cash' | 'bank' | 'esewa' | 'khalti' | 'qr';
  billPhoto?: string;
  returnDate?: string;
  interestRate?: number;
}

export interface ByajLedgerEntry {
  id: string;
  borrowerName: string;
  phone?: string;
  photoUrl?: string; // फोटो / ऋणी वा धितो फोटो (Base64 data or URL)
  principal: number; // साँवा रकम
  monthlyRate: number; // मासिक ब्याज दर % (उदा. २%, ३%)
  startDate: string; // ऋण लिएको मिति (YYYY-MM-DD)
  note?: string;
  payments: ByajPayment[];
  isSettled?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CustomerTransaction {
  id: string;
  date: string;
  type: 'gave' | 'got'; // gave (दिएको / udharo) or got (लिएको / received)
  amount: number;
  note: string;
}

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  address?: string;
  balance: number; // positive = customer owes you, negative = you owe customer
  transactions: CustomerTransaction[];
  updatedAt: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  photoURL?: string;
  phoneLocked?: boolean;
  profileLocked?: boolean;
  verifiedAt?: number;
  provider: 'google.com' | 'password' | 'phone' | 'anonymous' | 'guest';
  emailVerified?: boolean;
  isAnonymous?: boolean;
  linkedProviders?: string[];
  createdAt: number | string;
  lastLogin: number | string;
  accountStatus: 'active' | 'guest';
  isGuest?: boolean;
  guestSessionId?: string;
  role?: UserRole;
  subscriptionPlan?: 'free';
  subscriptionStatus?: 'active' | 'expired' | 'free';
  nonSensitiveSettings?: {
    language?: Language;
    currency?: Currency;
    pinnedTools?: string[];
    driveVisibleExport?: boolean;
    autoDriveSync?: boolean;
  };
}

export type UserRole = 'super_admin' | 'user';

export type SuperAdminAuthMethod =
  | 'firebase_online'
  | 'android_biometric'
  | 'android_keystore_offline'
  | 'offline_pbkdf2';

export interface SuperAdminSession {
  uid: string;
  email: string;
  authMethod: SuperAdminAuthMethod;
  sessionToken?: string;
  unlockedAt: number;
  expiresAt: number;
  lastActivityAt: number;
}

export interface SuperAdminSecurityPolicy {
  inactivityTimeoutMinutes: number;
  maxFailedAttempts: number;
  lockoutDurationSeconds: number;
  requireBiometric: boolean;
  allowOfflineUnlock: boolean;
  updatedAt: number;
  updatedBy: string;
}

export interface AppBrandingConfig {
  appTitle: string;
  appSubtitle: string;
  logoUrl: string;
  updatedAt: number;
  updatedBy: string;
}

export interface BackupPolicyConfig {
  autoBackupEnabled: boolean;
  backupIntervalHours: number;
  allowUserExport: boolean;
  allowCloudSync: boolean;
  updatedAt: number;
  updatedBy: string;
}

export interface MaintenanceUpdateConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  minAppVersion: string;
  latestAppVersion: string;
  updateNotes: string;
  forceUpdate: boolean;
  updatedAt: number;
  updatedBy: string;
}

export interface FeatureAvailabilityConfig {
  disabledToolIds: string[];
  disabledCategories: ToolCategory[];
  disableHamroPasal: boolean;
  disableBankInvestment: boolean;
  updatedAt: number;
  updatedBy: string;
}

export interface ProtectedAppConfig {
  branding: AppBrandingConfig;
  features: FeatureAvailabilityConfig;
  securityPolicy: SuperAdminSecurityPolicy;
  backupPolicy: BackupPolicyConfig;
  maintenance: MaintenanceUpdateConfig;
  configVersion: number;
  updatedAt: number;
  updatedBy: string;
}

export type SecurityLogEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOCKOUT_TRIGGERED'
  | 'AUTO_LOCK'
  | 'LOGOUT'
  | 'BIOMETRIC_SUCCESS'
  | 'BIOMETRIC_FAILED'
  | 'UNAUTHORIZED_ACCESS'
  | 'CONFIG_UPDATED'
  | 'CALENDAR_UPDATED'
  | 'BACKUP_POLICY_UPDATED'
  | 'OFFLINE_VAULT_ENROLLED'
  | 'ACCOUNT_GOVERNANCE_UPDATED';

export interface SecurityLogEntry {
  id: string;
  eventType: SecurityLogEventType;
  email: string;
  uid: string;
  details: string;
  timestamp: number;
  source: 'web' | 'android' | 'server';
}

export interface CalendarDayEntry {
  id?: number;
  year: number;
  month: number;
  gate: number;
  baar: string;
  tithi: string;
  tithiEnds?: string;
  englishDate: string;
  festivals?: string;
  isHoliday?: boolean;
  holidayReason?: string;
  sunrise?: string;
  sunset?: string;
  moonSign?: string;
}

export interface CalendarMonthData {
  month: number;
  month_name_ne: string;
  month_name_en: string;
  total_days: number;
  data: CalendarDayEntry[];
}

export interface CalendarYearDataset {
  year_bs: number;
  status: string;
  total_months: number;
  total_days_count: number;
  updatedAt: number;
  publishedAt?: number;
  publishedBy?: string;
  months: CalendarMonthData[];
}

export interface CalendarAuditLog {
  id: string;
  action: string;
  targetYear: number;
  authorEmail: string;
  authorUid: string;
  authorRole: string;
  details: string;
  timestamp: number;
}

export interface CalendarBackupSnapshot {
  id: string;
  year: number;
  label: string;
  createdBy: string;
  timestamp: number;
  totalDays: number;
  dataSnapshot: CalendarYearDataset;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'pending' | 'error';

export type SyncRecordState =
  | 'LOCAL_SAVED'
  | 'PENDING'
  | 'PENDING_UPLOAD'
  | 'SYNCING'
  | 'SYNCED'
  | 'FAILED';

export type OfflineStatusLabel =
  | 'Saved Offline'
  | 'Waiting for Internet'
  | 'Pending Sync'
  | 'Syncing'
  | 'Synced Successfully'
  | 'Sync Failed';

export type BackupStatusLabel = 'Backup Available' | 'Backup Required';

export type RestoreStatusState =
  | 'idle'
  | 'available'
  | 'restoring'
  | 'restored'
  | 'merge_required'
  | 'recovery_key_missing'
  | 'error';

export type SyncModuleName =
  | 'notes'
  | 'history'
  | 'customers'
  | 'khata'
  | 'dairy'
  | 'milkDiary'
  | 'byaj'
  | 'byajLedger'
  | 'gold_silver'
  | 'shop'
  | 'bank'
  | 'transactions'
  | 'income_expense'
  | 'tractor'
  | 'documents'
  | 'savedRecords'
  | 'settings'
  | 'branding'
  | 'milkManagement'
  | 'hamroPasal'
  | 'bankInvestment'
  | 'ramNaamJaap'
  | 'profile'
  | 'recycle_bin';

export interface PendingSyncItem {
  id: string;
  localKey?: string;
  ownerUid?: string;
  action: 'set' | 'delete';
  collection: SyncModuleName | string;
  data?: any;
  version?: number;
  deleted?: boolean;
  syncState?: SyncRecordState;
  retryCount?: number;
  lastError?: string | null;
  timestamp: number;
  updatedAt?: number;
  syncedAt?: number | null;
}

export type DrivePermissionState = 'authorized' | 'needs_consent' | 'revoked' | 'expired';

export interface SyncStatusSummary {
  uid: string | null;
  isOnline: boolean;
  status: SyncStatus;
  offlineStatusLabel?: OfflineStatusLabel;
  backupStatus?: BackupStatusLabel;
  lastBackupAt?: number | null;
  pending: number;
  syncing: number;
  synced: number;
  failed: number;
  total: number;
  lastSyncedAt: number | null;
  lastPullAt?: number | null;
  lastError: string | null;
  driveConnected?: boolean;
  driveEmail?: string | null;
  requiresDriveAuth?: boolean;
  drivePermissionState?: DrivePermissionState;
  encryptionReady?: boolean;
  hasRecoveryPassphrase?: boolean;
  visibleExportEnabled?: boolean;
  docsAuthorized?: boolean;
  activityAuthorized?: boolean;
  backupSizeBytes?: number;
  restoreStatus?: RestoreStatusState;
  restoreMessage?: string | null;
  recentRecords: Array<{
    localKey: string;
    module: string;
    recordId: string;
    action: 'set' | 'delete';
    version?: number;
    deleted?: boolean;
    syncState: SyncRecordState;
    retryCount: number;
    lastError: string | null;
    updatedAt: number;
    syncedAt: number | null;
  }>;
}

export type KhetJotaiJobStatus = 'idle' | 'running' | 'paused' | 'stopped';

export interface KhetJotaiPauseInterval {
  pausedAt: number;
  resumedAt: number | null;
}

export interface KhetJotaiActiveJob {
  jobId: string;
  ownerUid: string;
  farmerName: string;
  farmerMobile: string;
  villageAddress: string;
  date: string; // YYYY-MM-DD
  tractorOwnerName: string;
  hourlyRate: number; // NPR per hour
  status: KhetJotaiJobStatus;
  startTime: number | null;
  endTime: number | null;
  accumulatedWorkingMs: number;
  currentSegmentStartMs: number | null;
  accumulatedPausedMs: number;
  currentPauseStartMs: number | null;
  pauseIntervals: KhetJotaiPauseInterval[];
  savedRecordId: string | null;
  updatedAt: number;
}

export interface KhetJotaiRecord {
  id: string; // Deterministic `kj_...` job ID
  recordType: 'khet_jotai';
  ownerUid: string;
  farmerName: string;
  farmerMobile: string;
  villageAddress: string;
  date: string; // YYYY-MM-DD
  bsDate: string; // Nepali Bikram Sambat date
  tractorOwnerName?: string;
  hourlyRate: number;
  currency: 'NPR';
  startTime: number;
  endTime: number;
  totalPausedSeconds: number;
  totalWorkingSeconds: number;
  workingHours: number;
  workingMinutes: number;
  workingSeconds: number;
  finalAmount: number;
  jobStatus: 'completed';
  pauseCount: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export type RecycleBinDeletionStatus =
  | 'active'
  | 'restored'
  | 'permanently_deleted'
  | 'expired';

export interface RecycleBinCascadeChild {
  collection: string;
  subType: string;
  documentId: string;
  data: any;
}

export interface RecycleBinItem {
  recordId: string;
  ownerUid: string;
  originalCollection: string;
  originalDocumentId: string;
  originalSubType: string;
  recordName: string;
  recordType: string;
  originalModule: string;
  deletedAt: number;
  expiresAt: number;
  retentionSource: 'local_pending' | 'firebase_server_timestamp';
  serverVerified?: boolean;
  deletedBy: string;
  deletionStatus: RecycleBinDeletionStatus;
  syncState?: SyncRecordState;
  originalData: any;
  cascadeChildren?: RecycleBinCascadeChild[];
  attachmentReferences: string[];
  permanentlyDeletedAt?: number;
  restoredAt?: number;
  storageCleanupPending?: boolean;
  updatedAt: number;
}

