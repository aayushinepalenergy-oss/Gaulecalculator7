/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GAULE CALCULATOR — Hidden Super Admin Authentication Modal
 * Opened ONLY via the invisible 7-tap gesture on the application logo.
 * - Strictly ONE pre-authorized Super Admin account.
 * - Zero signup / registration / password hints / hardcoded credentials.
 * - Supports online Firebase Auth + RS256 server verification,
 *   enrolled Android Keystore offline passphrase, and Android BiometricPrompt.
 */

import React, { useEffect, useState } from 'react';
import {
  X,
  Lock,
  Eye,
  EyeOff,
  Fingerprint,
  ShieldAlert,
  ShieldCheck,
  Loader2,
  WifiOff,
  Clock,
} from 'lucide-react';
import { superAdminAuth } from '../../utils/superAdminAuth';
import {
  isAdminAccessEnabledInCurrentPlatform,
  isAndroidBiometricAvailable,
  isAndroidBiometricEnabled,
  isAndroidNativeApp,
} from '../../utils/androidBridge';
import { playSuccessSound, playTapSound } from '../../utils/audio';

interface SuperAdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlockSuccess: () => void;
}

export const SuperAdminLoginModal: React.FC<SuperAdminLoginModalProps> = ({
  isOpen,
  onClose,
  onUnlockSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockoutSec, setLockoutSec] = useState<number>(() =>
    superAdminAuth.getLockoutRemainingSeconds()
  );
  const [remainingAttempts, setRemainingAttempts] = useState<number>(() =>
    superAdminAuth.getRemainingAttempts()
  );

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const biometricAvailable = isAndroidBiometricAvailable();
  const biometricEnabled = isAndroidBiometricEnabled();
  const offlineVaultReady = superAdminAuth.hasOfflineVaultEnrolled();

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPassword('');
    setLockoutSec(superAdminAuth.getLockoutRemainingSeconds());
    setRemainingAttempts(superAdminAuth.getRemainingAttempts());

    const timer = setInterval(() => {
      const rem = superAdminAuth.getLockoutRemainingSeconds();
      setLockoutSec(rem);
      setRemainingAttempts(superAdminAuth.getRemainingAttempts());
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen || !isAdminAccessEnabledInCurrentPlatform()) return null;

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || lockoutSec > 0) return;

    playTapSound();
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter the authorized Super Admin email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await superAdminAuth.authenticateWithCredentials(email, password);
      if (res.success) {
        playSuccessSound();
        setPassword('');
        onUnlockSuccess();
      } else {
        setError(res.error || 'Authentication denied.');
        setLockoutSec(res.lockoutSeconds || superAdminAuth.getLockoutRemainingSeconds());
        setRemainingAttempts(
          res.remainingAttempts ?? superAdminAuth.getRemainingAttempts()
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricUnlock = async () => {
    if (loading || lockoutSec > 0) return;
    playTapSound();
    setError(null);
    setLoading(true);
    try {
      const res = await superAdminAuth.authenticateWithBiometric();
      if (res.success) {
        playSuccessSound();
        onUnlockSuccess();
      } else {
        setError(res.error || 'Biometric verification failed.');
        setLockoutSec(res.lockoutSeconds || superAdminAuth.getLockoutRemainingSeconds());
        setRemainingAttempts(
          res.remainingAttempts ?? superAdminAuth.getRemainingAttempts()
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#0F172A]/60 backdrop-blur-sm flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-sm bg-[#EAF0F8] dark:bg-[#151E2E] neu-card rounded-3xl p-5 space-y-4 relative animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl neu-blue-panel flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2455C5] dark:text-[#7BA5FF]">
                Single Super Admin Gate
              </span>
              <h2 className="text-base font-extrabold text-[#18243A] dark:text-[#EFF4FB] leading-tight">
                Super Admin Verification
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            aria-label="Close"
            className="neu-btn w-9 h-9 rounded-xl flex items-center justify-center text-[#68758A] dark:text-[#94A3B8] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Network / Keystore Status Strip */}
        <div className="neu-inset-sm rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-[#18243A] dark:text-[#EFF4FB]">
            {isOffline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>
                  {offlineVaultReady
                    ? 'Offline Mode • Keystore Vault Ready'
                    : 'Offline Mode • Connect or Enroll Vault'}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Online Firebase + RS256 Check</span>
              </>
            )}
          </span>
          <span className="text-[10px] font-bold tabular-nums text-[#68758A] dark:text-[#94A3B8]">
            {remainingAttempts} left
          </span>
        </div>

        {/* Lockout Countdown Banner */}
        {lockoutSec > 0 && (
          <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
            <Clock className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Temporary Security Lockout</p>
              <p className="text-[11px] tabular-nums mt-0.5">
                Too many failed attempts. Try again in {formatDuration(lockoutSec)}.
              </p>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && lockoutSec === 0 && (
          <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-semibold leading-snug">{error}</span>
          </div>
        )}

        {/* Credential Form */}
        <form onSubmit={handleCredentialSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-[#68758A] dark:text-[#94A3B8] mb-1">
              Pre-Registered Super Admin Email
            </label>
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || lockoutSec > 0}
              placeholder="Enter Super Admin email"
              className="neu-inset w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#18243A] dark:text-[#EFF4FB] placeholder-[#68758A]/70 outline-none focus:ring-2 focus:ring-[#2455C5]/30"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#68758A] dark:text-[#94A3B8] mb-1">
              {isOffline && offlineVaultReady ? 'Offline Keystore Passphrase' : 'Super Admin Password'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading || lockoutSec > 0}
                placeholder="Enter secure password"
                className="neu-inset w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl text-xs font-semibold text-[#18243A] dark:text-[#EFF4FB] placeholder-[#68758A]/70 outline-none focus:ring-2 focus:ring-[#2455C5]/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#68758A] dark:text-[#94A3B8] hover:text-[#18243A] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || lockoutSec > 0}
            className="neu-btn-blue w-full min-h-[46px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying Identity...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Verify &amp; Unlock Super Admin</span>
              </>
            )}
          </button>
        </form>

        {/* Optional Android Biometric Unlock */}
        {(biometricAvailable || isAndroidNativeApp()) && (
          <button
            type="button"
            disabled={loading || lockoutSec > 0 || !biometricEnabled}
            onClick={handleBiometricUnlock}
            className="neu-btn w-full min-h-[44px] rounded-xl font-bold text-xs text-[#2455C5] dark:text-[#7BA5FF] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Fingerprint className="w-4 h-4" />
            <span>
              {biometricEnabled
                ? 'Unlock with Android Biometric'
                : 'Biometric Not Enrolled Yet (Enable in Security Settings)'}
            </span>
          </button>
        )}

        <p className="text-[10px] text-center text-[#68758A] dark:text-[#94A3B8] leading-snug">
          Restricted to the single verified owner account. No public signup or secondary admin roles exist.
        </p>
      </div>
    </div>
  );
};
