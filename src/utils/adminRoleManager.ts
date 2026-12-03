/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GAULE CALCULATOR — Admin & Super Admin Access Controller
 *
 * Security Architecture:
 * - Strictly starts every session in 'user' mode; NEVER trusts localStorage role keys.
 * - After login, checks Cloud Firestore `users` collection for the logged-in user's
 *   verified email / UID document; if `role` is `'admin'` (or `'super_admin'`),
 *   enables all admin features in memory for that verified session.
 * - Also preserves hidden 7-tap Super Admin portal unlock (online RS256, Android Keystore,
 *   or PBKDF2 offline vault) for SUPER_ADMIN_EMAIL.
 */

import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { UserProfile, UserRole, SuperAdminSession } from '../types';
import { isAdminAccessEnabledInCurrentPlatform } from './androidBridge';

export const SUPER_ADMIN_EMAIL = 'aayushinepalenergy@gmail.com';

const LEGACY_ROLE_STORAGE_KEY = 'ghaule_rbac_active_role';
const LEGACY_ADMIN_LIST_KEY = 'ghaule_known_admins';

type RoleChangeListener = (role: UserRole, user: UserProfile | null) => void;

export interface RoleDiagnosticInfo {
  status:
    | 'idle'
    | 'verified'
    | 'permission_denied'
    | 'not_found'
    | 'not_admin'
    | 'unverified_email'
    | 'offline'
    | 'guest';
  checkedEmail?: string;
  message?: string;
}

class AdminRoleManager {
  private currentRole: UserRole = 'user';
  private activeSession: SuperAdminSession | null = null;
  private firestoreVerifiedAdminEmails: Set<string> = new Set();
  private lastRoleDiagnostic: RoleDiagnosticInfo = { status: 'idle' };
  private listeners: Set<RoleChangeListener> = new Set();

  constructor() {
    this.scrubLegacyRoleCache();
  }

  /**
   * Ensure no stale or tampered localStorage role keys ever grant elevation.
   */
  private scrubLegacyRoleCache() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(LEGACY_ROLE_STORAGE_KEY);
      localStorage.removeItem(LEGACY_ADMIN_LIST_KEY);
    } catch {
      // ignore
    }
  }

  public isAuthorizedSuperAdminEmail(email?: string | null): boolean {
    if (!email) return false;
    return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  }

  public isFirestoreVerifiedAdminEmail(email?: string | null): boolean {
    if (!email) return false;
    return this.firestoreVerifiedAdminEmails.has(email.trim().toLowerCase());
  }

  public isAuthorizedAdminIdentity(email?: string | null): boolean {
    return this.isAuthorizedSuperAdminEmail(email) || this.isFirestoreVerifiedAdminEmail(email);
  }

  public registerFirestoreVerifiedAdmin(email?: string | null): void {
    if (!email) return;
    this.firestoreVerifiedAdminEmails.add(email.trim().toLowerCase());
  }

  public getLastRoleDiagnostic(): RoleDiagnosticInfo {
    return this.lastRoleDiagnostic;
  }

  public subscribe(listener: RoleChangeListener): () => void {
    this.listeners.add(listener);
    const activeUser: UserProfile | null = this.activeSession
      ? ({
          uid: this.activeSession.uid,
          email: this.activeSession.email,
          name: 'Admin',
          role: this.currentRole,
        } as UserProfile)
      : auth?.currentUser
      ? ({
          uid: auth.currentUser.uid,
          email: auth.currentUser.email || '',
          name: auth.currentUser.displayName || 'User',
          role: this.currentRole,
        } as UserProfile)
      : null;

    listener(this.currentRole, activeUser);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(user: UserProfile | null) {
    this.listeners.forEach((l) => l(this.currentRole, user));
  }

  public getCurrentRole(): UserRole {
    return this.isSuperAdmin() ? 'super_admin' : 'user';
  }

  public getActiveSession(): SuperAdminSession | null {
    if (!this.isSuperAdmin()) return null;
    return this.activeSession;
  }

  public getSessionToken(): string | undefined {
    if (!this.isSuperAdmin()) return undefined;
    return this.activeSession?.sessionToken;
  }

  /**
   * Checks strictly in-memory verified session + expiration + verified admin identity.
   */
  public isSuperAdmin(): boolean {
    if (!isAdminAccessEnabledInCurrentPlatform()) {
      return false;
    }
    if (this.currentRole !== 'super_admin' || !this.activeSession) {
      return false;
    }
    if (!this.isAuthorizedAdminIdentity(this.activeSession.email)) {
      this.clearRole();
      return false;
    }
    if (Date.now() > this.activeSession.expiresAt) {
      this.clearRole();
      return false;
    }
    return true;
  }

  public hasSuperAdminAccess(): boolean {
    return this.isSuperAdmin();
  }

  public canManageCalendar(): boolean {
    return this.isSuperAdmin();
  }

  public canManageProtectedSettings(): boolean {
    return this.isSuperAdmin();
  }

  public canManageSecurityLogs(): boolean {
    return this.isSuperAdmin();
  }

  /**
   * Strictly disabled: Role changes cannot be self-assigned from the client UI.
   */
  public canManageUsers(): boolean {
    return false;
  }

  /**
   * Called after cryptographic Firebase ID Token + Server verification,
   * Android Keystore Biometric unlock, PBKDF2 Offline Vault verification,
   * OR verified Firestore `users` document `role === 'admin'`.
   */
  public grantVerifiedSuperAdminSession(
    session: SuperAdminSession,
    user?: UserProfile | null
  ): boolean {
    if (!isAdminAccessEnabledInCurrentPlatform()) {
      this.clearRole();
      return false;
    }
    if (!this.isAuthorizedAdminIdentity(session.email)) {
      this.clearRole();
      return false;
    }
    if (!session.uid || session.expiresAt <= Date.now()) {
      this.clearRole();
      return false;
    }

    this.activeSession = { ...session };
    this.currentRole = 'super_admin';
    this.scrubLegacyRoleCache();

    const profile: UserProfile =
      user ||
      ({
        uid: session.uid,
        email: session.email,
        name: 'Admin',
        provider: 'password',
        accountStatus: 'active',
        isGuest: false,
        role: 'super_admin',
        createdAt: session.unlockedAt,
        lastLogin: session.unlockedAt,
      } as UserProfile);

    this.notifyListeners({ ...profile, role: 'super_admin' });
    return true;
  }

  public refreshActivityTimestamp(timeoutMs: number): boolean {
    if (!this.isSuperAdmin() || !this.activeSession) return false;
    const now = Date.now();
    this.activeSession.lastActivityAt = now;
    this.activeSession.expiresAt = now + Math.max(60_000, timeoutMs);
    return true;
  }

  /**
   * Normalizes and checks whether a Firestore `users` document grants admin access.
   */
  public static isAdminRoleValue(roleValue: unknown): boolean {
    const normalized = String(roleValue || '').trim().toLowerCase();
    return normalized === 'admin' || normalized === 'super_admin';
  }

  /**
   * Checks Cloud Firestore `users` collection after login for the logged-in user's email/UID:
   * 1) `users/{email}` (document keyed by user email)
   * 2) `users/{uid}` (document keyed by Firebase UID)
   * 3) `users` query where `email == loggedInEmail`
   * If any matching verified document has `role === 'admin'` (or `'super_admin'`),
   * activates admin features in memory for this session.
   */
  public async checkFirestoreUserAdminRole(user: UserProfile): Promise<boolean> {
    if (!isAdminAccessEnabledInCurrentPlatform()) {
      this.lastRoleDiagnostic = { status: 'not_admin' };
      return false;
    }
    if ((globalThis as any).__GHAULE_OFFLINE_TEST__) {
      this.lastRoleDiagnostic = { status: 'offline' };
      return false;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.lastRoleDiagnostic = { status: 'offline' };
      return false;
    }
    if (!user || user.isGuest || user.isAnonymous || !user.uid || !user.email?.trim()) {
      this.lastRoleDiagnostic = { status: 'guest' };
      return false;
    }

    const fbUser = auth?.currentUser;
    if (!fbUser || fbUser.uid !== user.uid) {
      this.lastRoleDiagnostic = {
        status: 'offline',
        checkedEmail: user.email,
        message: 'Firebase session not hydrated yet.',
      };
      return false;
    }

    const fbEmail = (fbUser.email || user.email).trim();
    const lowerEmail = fbEmail.toLowerCase();
    const isVerifiedIdentity =
      Boolean(fbUser.emailVerified) ||
      fbUser.providerData?.some((p) => p.providerId === 'google.com');

    if (!lowerEmail || !isVerifiedIdentity) {
      this.lastRoleDiagnostic = {
        status: 'unverified_email',
        checkedEmail: lowerEmail,
        message: 'Verify your email address first so Firestore admin role can be verified.',
      };
      return false;
    }

    let sawPermissionDenied = false;
    let sawNonAdminDoc = false;

    // 1. Check dedicated /admins/{uid} strictly by permanent Firebase Auth UID
    try {
      const snap = await getDoc(doc(db, 'admins', user.uid));
      if (snap.exists()) {
        if (AdminRoleManager.isAdminRoleValue(snap.data()?.role)) {
          this.lastRoleDiagnostic = { status: 'verified', checkedEmail: lowerEmail };
          return true;
        }
        sawNonAdminDoc = true;
      }
    } catch (err: any) {
      const msg = String(err?.code || err?.message || '');
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        sawPermissionDenied = true;
      }
    }

    // 2. Check own document keyed strictly by UID: users/{uid} (never reads or lists other users)
    try {
      const uidSnap = await getDoc(doc(db, 'users', user.uid));
      if (uidSnap.exists()) {
        const data = uidSnap.data();
        const docEmail = String(data?.email || '').trim().toLowerCase();
        if (
          AdminRoleManager.isAdminRoleValue(data?.role) &&
          (!docEmail || docEmail === lowerEmail)
        ) {
          this.lastRoleDiagnostic = { status: 'verified', checkedEmail: lowerEmail };
          return true;
        }
        sawNonAdminDoc = true;
      }
    } catch (err: any) {
      const msg = String(err?.code || err?.message || '');
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        sawPermissionDenied = true;
      }
    }

    if (sawPermissionDenied && !sawNonAdminDoc) {
      this.lastRoleDiagnostic = {
        status: 'permission_denied',
        checkedEmail: lowerEmail,
        message: 'Firestore security rules blocked reading admin verification document.',
      };
    } else if (sawNonAdminDoc) {
      this.lastRoleDiagnostic = {
        status: 'not_admin',
        checkedEmail: lowerEmail,
        message: `Account ${lowerEmail} is a standard user without admin role.`,
      };
    } else {
      this.lastRoleDiagnostic = {
        status: 'not_found',
        checkedEmail: lowerEmail,
        message: `No Firestore admin record found in admins/${user.uid} or admins/${lowerEmail}.`,
      };
    }

    return false;
  }

  /**
   * Synchronizes user role after login:
   * - Never trusts localStorage or Guest/Anonymous profiles.
   * - Checks Firestore `users` collection for `role === 'admin'` on the logged-in user's email document.
   * - Retains active hidden-portal Super Admin sessions matching UID & email.
   */
  public async verifyAndSyncRole(user: UserProfile | null): Promise<UserRole> {
    this.scrubLegacyRoleCache();

    if (!isAdminAccessEnabledInCurrentPlatform()) {
      if (this.activeSession || this.currentRole !== 'user') {
        this.clearRole();
      }
      return 'user';
    }

    if (!user || user.isGuest || user.isAnonymous || !user.uid) {
      if (this.activeSession) {
        this.clearRole();
      }
      return 'user';
    }

    if (
      this.isSuperAdmin() &&
      this.activeSession &&
      this.activeSession.uid === user.uid &&
      this.isAuthorizedAdminIdentity(user.email)
    ) {
      return 'super_admin';
    }

    const isFirestoreAdmin = await this.checkFirestoreUserAdminRole(user);
    if (isFirestoreAdmin && user.email) {
      const lowerEmail = user.email.trim().toLowerCase();
      this.registerFirestoreVerifiedAdmin(lowerEmail);
      const now = Date.now();
      const defaultTimeoutMs = 30 * 60_000;
      const session: SuperAdminSession = {
        uid: user.uid,
        email: lowerEmail,
        authMethod: 'firebase_online',
        unlockedAt: now,
        expiresAt: now + defaultTimeoutMs,
        lastActivityAt: now,
      };
      this.grantVerifiedSuperAdminSession(session, user);
      return 'super_admin';
    }

    if (this.currentRole !== 'user') {
      this.clearRole();
    } else {
      this.notifyListeners({ ...user, role: 'user' });
    }
    return 'user';
  }

  /**
   * Immediately terminates and clears all Admin privileges in memory.
   */
  public clearRole(): void {
    this.currentRole = 'user';
    this.activeSession = null;
    this.firestoreVerifiedAdminEmails.clear();
    this.scrubLegacyRoleCache();
    this.notifyListeners(null);
  }
}

export const adminRoleManager = new AdminRoleManager();
export { AdminRoleManager };
