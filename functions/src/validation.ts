/**
 * Pure server-side validation helpers shared by Firebase Cloud Functions
 * and Node unit tests (no Firebase Admin runtime side effects).
 */

export const PRIMARY_SUPER_ADMIN_EMAIL = 'aayushinepalenergy@gmail.com';

export const ALLOWED_CLOUD_MODULES = new Set([
  'profile',
  'notes',
  'history',
  'calculations',
  'savedRecords',
  'customers',
  'transactions',
  'khata',
  'dairy',
  'milkDiary',
  'milkRecords',
  'byaj',
  'byajLedger',
  'gold_silver',
  'shop',
  'hamroPasal',
  'bank',
  'milkManagement',
  'bankInvestment',
  'income_expense',
  'tractor',
  'settings',
  'branding',
  'privateProfile',
  'ramNaamJaap',
  'sharedHisabIndex',
  'savedSharedHisab',
  'documents',
  'photos',
  'backups',
  'recycle_bin',
]);

export interface CallerAuthContext {
  uid: string;
  token: {
    email?: string;
    email_verified?: boolean;
    super_admin?: boolean;
    [key: string]: unknown;
  };
}

export function isAuthorizedSuperAdminCaller(auth?: CallerAuthContext | null): boolean {
  if (!auth || !auth.uid) return false;
  if (auth.token.email_verified !== true) return false;
  if (auth.token.super_admin === true) return true;
  if (String(auth.token.email || '').toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) return true;
  return false;
}

export function validateGovernanceUpdatePayload(input: unknown): {
  ok: boolean;
  error?: string;
  sanitized?: {
    targetUid: string;
    accountStatus?: 'active' | 'suspended';
    subscriptionPlan?: 'free' | 'premium_monthly' | 'premium_yearly' | 'lifetime_pro';
    subscriptionStatus?: 'active' | 'expired' | 'free' | 'suspended';
    paymentApproved?: boolean;
  };
} {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Missing request payload.' };
  }
  const body = input as Record<string, unknown>;
  const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';
  if (!targetUid || !/^[a-zA-Z0-9_.\-:]{2,160}$/.test(targetUid) || targetUid.startsWith('guest_')) {
    return { ok: false, error: 'Invalid targetUid.' };
  }

  const allowedStatuses = new Set(['active', 'suspended']);
  const allowedPlans = new Set(['free', 'premium_monthly', 'premium_yearly', 'lifetime_pro']);
  const allowedSubStatuses = new Set(['active', 'expired', 'free', 'suspended']);

  const sanitized: NonNullable<ReturnType<typeof validateGovernanceUpdatePayload>['sanitized']> = {
    targetUid,
  };

  if (body.accountStatus !== undefined) {
    if (typeof body.accountStatus !== 'string' || !allowedStatuses.has(body.accountStatus)) {
      return { ok: false, error: 'Invalid accountStatus.' };
    }
    sanitized.accountStatus = body.accountStatus as 'active' | 'suspended';
  }

  if (body.subscriptionPlan !== undefined) {
    if (typeof body.subscriptionPlan !== 'string' || !allowedPlans.has(body.subscriptionPlan)) {
      return { ok: false, error: 'Invalid subscriptionPlan.' };
    }
    sanitized.subscriptionPlan = body.subscriptionPlan as
      | 'free'
      | 'premium_monthly'
      | 'premium_yearly'
      | 'lifetime_pro';
  }

  if (body.subscriptionStatus !== undefined) {
    if (typeof body.subscriptionStatus !== 'string' || !allowedSubStatuses.has(body.subscriptionStatus)) {
      return { ok: false, error: 'Invalid subscriptionStatus.' };
    }
    sanitized.subscriptionStatus = body.subscriptionStatus as
      | 'active'
      | 'expired'
      | 'free'
      | 'suspended';
  }

  if (body.paymentApproved !== undefined) {
    sanitized.paymentApproved = Boolean(body.paymentApproved);
  }

  return { ok: true, sanitized };
}

export function validateRecordOwnership(
  callerUid: string | undefined,
  input: unknown
): { ok: boolean; error?: string } {
  if (!callerUid || callerUid.startsWith('guest_')) {
    return { ok: false, error: 'Authenticated non-guest UID required.' };
  }
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid record payload.' };
  }
  const body = input as Record<string, unknown>;
  const targetUid = typeof body.uid === 'string' ? body.uid.trim() : '';
  const moduleName = typeof body.module === 'string' ? body.module.trim() : '';
  const recordId = typeof body.recordId === 'string' ? body.recordId.trim() : '';
  const data = body.data as Record<string, unknown> | undefined;

  if (!targetUid || targetUid !== callerUid) {
    return { ok: false, error: 'UID ownership check failed: cannot write to another user namespace.' };
  }
  if (!ALLOWED_CLOUD_MODULES.has(moduleName)) {
    return { ok: false, error: 'Unsupported module collection.' };
  }
  if (!recordId || !/^[a-zA-Z0-9_.\-:]{1,160}$/.test(recordId)) {
    return { ok: false, error: 'Invalid recordId.' };
  }
  if (data && typeof data === 'object' && data.ownerUid && data.ownerUid !== callerUid) {
    return { ok: false, error: 'Payload ownerUid spoofing rejected.' };
  }
  return { ok: true };
}
