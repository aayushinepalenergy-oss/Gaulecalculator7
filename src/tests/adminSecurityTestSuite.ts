/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GAULE CALCULATOR — Single Super Admin Security & Hardening Verification Suite
 *
 * Verifies:
 * 1. Single Super Admin Role Architecture (zero secondary admin/manager/moderator roles)
 * 2. Static Source Code Audit (zero hardcoded passwords, default PINs, or legacy role strings)
 * 3. Zero-Trust Client Startup & Anti-Tampering (ignores forged localStorage role keys; no auto-elevation)
 * 4. Strict Rejection of Imposter / Non-Owner Emails & Guest Accounts + Security Logging
 * 5. Offline Keystore / PBKDF2-SHA256 Enrollment & Verification (fails closed before enrollment)
 * 6. Brute-Force Rate Limiting & Progressive Lockout Enforcement
 * 7. Inactivity Timeout & Automatic Session Lock (AUTO_LOCK)
 * 8. Protected App Config Isolation & Offline User Data Preservation
 * 9. Secure Logout & Privilege Revocation
 */

import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';

class MockLocalStorage {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  get length(): number {
    return this.store.size;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }
}

// Polyfill browser globals + WebCrypto before importing app modules
const mockStorage = new MockLocalStorage();
if (!(globalThis as any).crypto?.subtle) {
  (globalThis as any).crypto = webcrypto;
}
(global as any).window = {
  location: { hostname: 'localhost' },
  localStorage: mockStorage,
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};
(global as any).localStorage = mockStorage;
(globalThis as any).__GHAULE_OFFLINE_TEST__ = true;

import { adminRoleManager, SUPER_ADMIN_EMAIL } from '../utils/adminRoleManager';
import { superAdminAuth } from '../utils/superAdminAuth';
import { appConfigManager } from '../utils/appConfigManager';
import { securityLogManager } from '../utils/securityLogManager';
import {
  calendarVersionManager,
  SUPPORTED_CALENDAR_YEARS,
} from '../utils/calendarVersionManager';
import { goldSilverRateManager } from '../utils/goldSilverRateManager';
import { SuperAdminSession, UserProfile } from '../types';

interface TestResult {
  title: string;
  passed: boolean;
  details: string;
}

const testResults: TestResult[] = [];

function assert(condition: boolean, title: string, details: string) {
  testResults.push({
    title,
    passed: !!condition,
    details,
  });
  if (condition) {
    console.log(`  \x1b[32m✔ PASS\x1b[0m ${title}`);
  } else {
    console.error(`  \x1b[31m✘ FAIL\x1b[0m ${title}: ${details}`);
  }
}

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'tests') continue;
      collectSourceFiles(full, out);
    } else if (/\.(ts|tsx|kt)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function runTestSuite() {
  console.log('\n==================================================================');
  console.log('   GAULE CALCULATOR — SINGLE SUPER ADMIN SECURITY VERIFICATION    ');
  console.log('==================================================================\n');

  mockStorage.clear();
  adminRoleManager.clearRole();

  // --------------------------------------------------------------------------
  // GROUP 1: Single Super Admin Role Architecture
  // --------------------------------------------------------------------------
  console.log('[TEST GROUP 1] Single Super Admin Architecture');

  assert(
    SUPER_ADMIN_EMAIL === 'aayushinepalenergy@gmail.com',
    'Authorized Super Admin email configured accurately',
    `Expected aayushinepalenergy@gmail.com, got ${SUPER_ADMIN_EMAIL}`
  );

  assert(
    adminRoleManager.canManageUsers() === false,
    'Secondary admin/manager/moderator role assignment is disabled',
    'canManageUsers() returns false'
  );

  assert(
    adminRoleManager.getCurrentRole() === 'user' && adminRoleManager.isSuperAdmin() === false,
    'Default startup role is strictly "user"',
    `Current role: ${adminRoleManager.getCurrentRole()}`
  );

  // --------------------------------------------------------------------------
  // GROUP 2: Static Source Code Security Scan (Zero Hardcoded Secrets/Legacy Roles)
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 2] Static Source Code Security Audit');

  const rootDir = process.cwd();
  const sourceFiles = [
    ...collectSourceFiles(path.join(rootDir, 'src')),
    ...collectSourceFiles(path.join(rootDir, 'android/app/src')),
    ...(fs.existsSync(path.join(rootDir, 'server.ts')) ? [path.join(rootDir, 'server.ts')] : []),
  ];

  const forbiddenMatches: string[] = [];
  for (const filePath of sourceFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(rootDir, filePath);
    // Ignore the intentional legacy-scrub key inside adminRoleManager.ts
    if (/calendar_manager|isCalendarManager|CALENDAR_MANAGERS|schoolsathi64|rajan\.calendar/i.test(content)) {
      forbiddenMatches.push(`${rel} contains removed role/manager reference`);
    }
    if (rel === 'src/views/SettingsView.tsx' && /savedPin\s*\|\|\s*['"]1234['"]/.test(content)) {
      forbiddenMatches.push(`${rel} contains hardcoded fallback '1234' PIN`);
    }
    if (/SUPER_ADMIN_PASSWORD\s*=\s*['"][^'"]+['"]/.test(content)) {
      forbiddenMatches.push(`${rel} contains hardcoded SUPER_ADMIN_PASSWORD`);
    }
  }

  assert(
    forbiddenMatches.length === 0,
    'Zero hardcoded admin credentials or secondary admin roles in source files',
    forbiddenMatches.length ? forbiddenMatches.join('; ') : `Scanned ${sourceFiles.length} source files cleanly`
  );

  // --------------------------------------------------------------------------
  // GROUP 3: Anti-Tampering & No Auto-Elevation on Standard Login
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 3] Zero-Trust Startup & Anti-Tampering');

  mockStorage.setItem('ghaule_rbac_active_role', 'super_admin');
  mockStorage.setItem('ghaule_known_admins', JSON.stringify([{ email: 'attacker@evil.com', role: 'super_admin' }]));

  const ownerStandardProfile: UserProfile = {
    uid: 'owner-uid-001',
    name: 'Owner Account',
    email: SUPER_ADMIN_EMAIL,
    provider: 'google.com',
    createdAt: Date.now(),
    lastLogin: Date.now(),
    accountStatus: 'active',
    isGuest: false,
  };

  const syncedRoleWithoutPortal = await adminRoleManager.verifyAndSyncRole(ownerStandardProfile);
  assert(
    syncedRoleWithoutPortal === 'user' && adminRoleManager.isSuperAdmin() === false,
    'Standard login & forged localStorage role keys NEVER auto-elevate to Super Admin',
    `Role remained '${syncedRoleWithoutPortal}', legacy role key scrubbed: ${mockStorage.getItem('ghaule_rbac_active_role') === null}`
  );

  // --------------------------------------------------------------------------
  // GROUP 4: Offline Vault Enrollment & Credential Verification
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 4] Offline Keystore / PBKDF2-SHA256 Verification');

  // Offline login BEFORE enrollment must fail closed
  const preEnrollAttempt = await superAdminAuth.authenticateWithCredentials(
    SUPER_ADMIN_EMAIL,
    'SomeTestPassphrase!2026'
  );
  assert(
    preEnrollAttempt.success === false,
    'Offline Super Admin unlock fails closed before Offline Keystore enrollment',
    preEnrollAttempt.error || 'Denied'
  );

  // Simulate online RS256-verified session solely inside test harness to test enrollment
  const now = Date.now();
  const runtimeSession: SuperAdminSession = {
    uid: 'owner-uid-001',
    email: SUPER_ADMIN_EMAIL,
    authMethod: 'firebase_online',
    unlockedAt: now,
    expiresAt: now + 5 * 60_000,
    lastActivityAt: now,
  };
  adminRoleManager.grantVerifiedSuperAdminSession(runtimeSession, ownerStandardProfile);

  // Generate an ephemeral random passphrase strictly at test runtime (not hardcoded!)
  const dynamicPassphrase = `Rt#${webcrypto.randomUUID().slice(0, 14)}!9z`;
  const enrollRes = await superAdminAuth.enrollOfflineVault(dynamicPassphrase);
  assert(
    enrollRes.success === true && superAdminAuth.hasOfflineVaultEnrolled(),
    'Authenticated Super Admin can enroll PBKDF2-SHA256 Offline Keystore verifier',
    enrollRes.error || 'Enrolled cleanly with random salt + 120k PBKDF2 iterations'
  );

  await superAdminAuth.lockSession('manual', false);
  assert(
    superAdminAuth.isSessionValid() === false && adminRoleManager.isSuperAdmin() === false,
    'Manual session lock revokes in-memory Super Admin privileges',
    'Locked cleanly'
  );

  // Test wrong passphrase rejection
  const wrongOfflineRes = await superAdminAuth.authenticateWithCredentials(
    SUPER_ADMIN_EMAIL,
    'WrongPassphrase!999'
  );
  assert(
    wrongOfflineRes.success === false && adminRoleManager.isSuperAdmin() === false,
    'Incorrect passphrase is rejected against Offline Keystore verifier',
    wrongOfflineRes.error || 'Denied'
  );

  // Test valid runtime-enrolled passphrase unlock
  const validOfflineRes = await superAdminAuth.authenticateWithCredentials(
    SUPER_ADMIN_EMAIL,
    dynamicPassphrase
  );
  assert(
    validOfflineRes.success === true && superAdminAuth.isSessionValid() === true,
    'Enrolled passphrase unlocks Super Admin session offline via PBKDF2-SHA256',
    `Method: ${validOfflineRes.session?.authMethod}`
  );

  // --------------------------------------------------------------------------
  // GROUP 5: Imposter Rejection & Brute-Force Progressive Lockout
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 5] Imposter Denial & Brute-Force Lockout');

  await superAdminAuth.lockSession('logout', false);

  const policy = appConfigManager.getSecurityPolicy();
  const maxAttempts = policy.maxFailedAttempts;

  let lockoutTriggered = false;
  for (let i = 0; i < maxAttempts; i++) {
    const attempt = await superAdminAuth.authenticateWithCredentials(
      `imposter${i}@evil.com`,
      'AttemptedGuess!123'
    );
    if (attempt.lockoutSeconds && attempt.lockoutSeconds > 0) {
      lockoutTriggered = true;
    }
  }

  assert(
    lockoutTriggered && superAdminAuth.getLockoutRemainingSeconds() > 0,
    `Repeated unauthorized attempts (${maxAttempts}) trigger temporary lockout`,
    `Remaining lockout: ${superAdminAuth.getLockoutRemainingSeconds()}s`
  );

  // Even valid passphrase MUST be blocked while lockout timer is active
  const blockedDuringLockout = await superAdminAuth.authenticateWithCredentials(
    SUPER_ADMIN_EMAIL,
    dynamicPassphrase
  );
  assert(
    blockedDuringLockout.success === false && (blockedDuringLockout.lockoutSeconds || 0) > 0,
    'Valid credentials are blocked while temporary lockout is active',
    blockedDuringLockout.error || 'Lockout enforced'
  );

  // Verify clearing localStorage alone does NOT bypass in-memory lockout guard
  mockStorage.removeItem('ghaule_sa_lockout_v2');
  const blockedAfterStorageTamper = await superAdminAuth.authenticateWithCredentials(
    SUPER_ADMIN_EMAIL,
    dynamicPassphrase
  );
  assert(
    blockedAfterStorageTamper.success === false && (blockedAfterStorageTamper.lockoutSeconds || 0) > 0,
    'Clearing localStorage does NOT bypass active in-memory lockout state',
    'Anti-tamper lockout resilience verified'
  );

  // Reset lockout strictly via internal test harness helper to continue Groups 6-8
  (superAdminAuth as any).resetLockout();

  // --------------------------------------------------------------------------
  // GROUP 6: Inactivity Auto-Lock Protection
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 6] Inactivity Auto-Lock');

  await superAdminAuth.authenticateWithCredentials(SUPER_ADMIN_EMAIL, dynamicPassphrase);
  assert(superAdminAuth.isSessionValid() === true, 'Super Admin unlocked prior to inactivity test', 'Unlocked');

  // Simulate session older than inactivity timeout (5 mins default -> set 10 mins ago)
  const activeSess = adminRoleManager.getActiveSession()!;
  adminRoleManager.grantVerifiedSuperAdminSession({
    ...activeSess,
    lastActivityAt: Date.now() - 10 * 60_000,
    expiresAt: Date.now() + 60_000,
  });

  const validAfterIdle = superAdminAuth.isSessionValid();
  assert(
    validAfterIdle === false && adminRoleManager.isSuperAdmin() === false,
    'Expired inactivity window automatically locks Super Admin session (AUTO_LOCK)',
    'Session auto-locked & privileges cleared'
  );

  const logsAfterAutoLock = (() => {
    // Temporarily unlock cleanly to inspect security logs
    return mockStorage.getItem('ghaule_super_admin_security_logs_v1') || '';
  })();
  assert(
    logsAfterAutoLock.includes('AUTO_LOCK') && logsAfterAutoLock.includes('LOCKOUT_TRIGGERED'),
    'Security audit log captures LOCKOUT_TRIGGERED and AUTO_LOCK events',
    'Security telemetry verified'
  );

  // --------------------------------------------------------------------------
  // GROUP 7: Protected Config Authorization & Normal Offline Data Preservation
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 7] Privilege Separation & Offline Data Preservation');

  // Seed normal offline customer & milk ledger records BEFORE admin actions
  const customerKey = 'ghaule_u_normal_cust_01_customers';
  const milkKey = 'ghaule_u_normal_cust_01_milk_diary';
  const sampleCustomers = JSON.stringify([{ id: 'c1', name: 'Sita Devi', balance: 4500 }]);
  const sampleMilk = JSON.stringify([{ id: 'm1', liters: 12.5, amount: 950 }]);
  mockStorage.setItem(customerKey, sampleCustomers);
  mockStorage.setItem(milkKey, sampleMilk);

  // Normal user tries modifying branding, features, security, maintenance, or market rates
  assert(
    securityLogManager.getLogs().length === 0,
    'Normal users cannot read Super Admin security logs (returns empty array)',
    'Logs hidden cleanly from non-admin'
  );

  const unauthBrand = await appConfigManager.updateBranding({ appTitle: 'Hacked App' });
  const unauthFeat = await appConfigManager.updateFeatureAvailability({ disableHamroPasal: true });
  const unauthMaint = await appConfigManager.updateMaintenanceAndUpdates({ maintenanceMode: true });
  const unauthRates = await goldSilverRateManager.updateRates({ gold_rate_per_tola: 1 }, null);

  assert(
    !unauthBrand.success && !unauthFeat.success && !unauthMaint.success && !unauthRates.success,
    'Normal users are blocked from modifying branding, features, maintenance, and market rates',
    'All unauthorized mutations rejected cleanly'
  );

  // Unlock Super Admin and verify administrative control works
  await superAdminAuth.authenticateWithCredentials(SUPER_ADMIN_EMAIL, dynamicPassphrase);
  const authBrand = await appConfigManager.updateBranding({
    appTitle: 'GAULE CALCULATOR PRO',
    appSubtitle: 'Official Smart Ledger',
  });
  const authFeat = await appConfigManager.updateFeatureAvailability({
    disabledToolIds: ['cement-sand'],
  });
  const authMaint = await appConfigManager.updateMaintenanceAndUpdates({
    maintenanceMode: false,
    latestAppVersion: '2.6.0',
  });
  const authSec = await appConfigManager.updateSecurityPolicy({
    inactivityTimeoutMinutes: 3,
  });
  const authBackup = await appConfigManager.updateBackupPolicy({
    allowCloudSync: true,
    allowUserExport: true,
  });

  assert(
    authBrand.success && authFeat.success && authMaint.success && authSec.success && authBackup.success,
    'Verified Super Admin can manage branding, features, security, backup policy & updates',
    `New title: ${appConfigManager.getBranding().appTitle}`
  );

  // Calendar Version Isolation & Snapshot Restore
  assert(
    SUPPORTED_CALENDAR_YEARS.includes(2083) &&
      SUPPORTED_CALENDAR_YEARS.includes(2084) &&
      SUPPORTED_CALENDAR_YEARS.includes(2085),
    'BS Calendar 2083, 2084, 2085 supported cleanly',
    SUPPORTED_CALENDAR_YEARS.join(', ')
  );

  await calendarVersionManager.updateDayEntry(2084, 1, 1, { festivals: '२०८४ नववर्ष' }, ownerStandardProfile);
  const snap = await calendarVersionManager.createBackup(2084, 'Pre-edit snapshot', ownerStandardProfile);
  await calendarVersionManager.updateDayEntry(2084, 1, 1, { festivals: 'CORRUPTED' }, ownerStandardProfile);
  const restored = await calendarVersionManager.restoreBackup(snap.id, ownerStandardProfile);
  assert(
    restored.success && calendarVersionManager.getDayEntry(2084, 1, 1)?.festivals === '२०८४ नववर्ष',
    'Calendar snapshot backup & point-in-time restore verified',
    '2084 snapshot restored without affecting 2083/2085'
  );

  // --------------------------------------------------------------------------
  // GROUP 8: Secure Logout & User Offline Data Intactness
  // --------------------------------------------------------------------------
  console.log('\n[TEST GROUP 8] Secure Logout & User Data Preservation');

  await superAdminAuth.logoutSuperAdmin();

  assert(
    adminRoleManager.isSuperAdmin() === false &&
      adminRoleManager.getCurrentRole() === 'user' &&
      superAdminAuth.isSessionValid() === false,
    'Secure logout immediately revokes all Super Admin privileges',
    'Returned cleanly to standard "user" mode'
  );

  assert(
    mockStorage.getItem(customerKey) === sampleCustomers &&
      mockStorage.getItem(milkKey) === sampleMilk,
    'Normal user offline calculator/Khata/Milk Diary data remains 100% intact across admin login & logout',
    'Customer & milk ledger records preserved untouched'
  );

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  const total = testResults.length;
  const passed = testResults.filter((r) => r.passed).length;
  const failed = total - passed;

  console.log('\n==================================================================');
  console.log(`TOTAL TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log(failed === 0 ? 'STATUS: ALL SECURITY TESTS PASSED ✔' : 'STATUS: SOME TESTS FAILED ✘');
  console.log('==================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal test suite error:', err);
  process.exit(1);
});
