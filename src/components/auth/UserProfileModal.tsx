import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Settings as SettingsIcon,
  Check,
  Clock,
  Radio,
  ArrowRightLeft,
  LogOut,
  ShieldCheck,
  User,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Link2,
  Pencil,
  Phone,
  Sparkles,
  Crown,
  ChevronRight,
  Camera,
  Lock,
  MapPin,
  BadgeCheck,
} from 'lucide-react';
import { Language, SyncStatusSummary, UserProfile } from '../../types';
import { reportAppError, sanitizeUserFacingMessage } from '../../utils/errorSystem';
import {
  authManager,
  AuthErrorInfo,
  COUNTRY_CODES,
  evaluatePasswordStrength,
  formatPhoneDisplay,
  normalizePhoneNumber,
} from '../../utils/authManager';
import { syncEngine } from '../../firebase/syncEngine';
import { cloudBackupManager } from '../../utils/cloudBackupManager';
import { isAdminAccessEnabledInCurrentPlatform } from '../../utils/androidBridge';
import { UninstallProtectionBanner } from '../UninstallProtectionBanner';
import { compressAvatarImage, getProfileVerificationState } from '../../utils/userIdentityHelper';
import { playSuccessSound, playTapSound } from '../../utils/audio';
import { pick5 } from '../../utils/i18nHelper';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  language: Language;
  onOpenLoginModal: (mode?: 'login' | 'register' | 'phone') => void;
  onOpenSessionSettings?: () => void;
  isSuperAdminUnlocked?: boolean;
  onOpenAdminPanel?: () => void;
  onLogout: () => void;
  showToast: (msg: string) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  language,
  onOpenLoginModal,
  onOpenSessionSettings,
  isSuperAdminUnlocked,
  onOpenAdminPanel,
  onLogout,
  showToast,
}) => {
  const [showConfirmLogout, setShowConfirmLogout] = useState(false);
  const [showConfirmSwitchAccount, setShowConfirmSwitchAccount] = useState(false);
  const [isSyncBusy, setIsSyncBusy] = useState(false);
  const [isBackupBusy, setIsBackupBusy] = useState(false);
  const [syncSummary, setSyncSummary] = useState<SyncStatusSummary>(() =>
    syncEngine.getStatusSummary(user && !user.isGuest ? user.uid : null)
  );

  // Change Password State
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrPw, setShowCurrPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  // Link Google State
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkErrorInfo, setLinkErrorInfo] = useState<AuthErrorInfo | null>(null);

  // Photo & Identity Verification State
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftDialCode, setDraftDialCode] = useState('+977');
  const [draftPhone, setDraftPhone] = useState('');
  const [draftAddress, setDraftAddress] = useState('');
  const [draftPhoto, setDraftPhoto] = useState('');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [showIdentityEditor, setShowIdentityEditor] = useState(false);
  const [nameSaving, setNameSaving] = useState(false);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  // Delete Account State
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setPhotoLoadFailed(false);
    setEditingName(false);
    setIdentityError(null);
    setDraftName(user?.name || '');
    setDraftPhone(user?.phoneNumber || '');
    setDraftAddress(user?.address || '');
    setDraftPhoto(user?.photoURL || '');
    if (user) {
      const v = getProfileVerificationState(user);
      setShowIdentityEditor(!v.isProfileLocked);
    }
  }, [user?.uid, user?.photoURL, user?.name, user?.phoneNumber, user?.address, user?.profileLocked]);

  useEffect(() => {
    if (!isOpen) return;
    setShowConfirmSwitchAccount(false);
    const unsub = syncEngine.subscribeSummary((next) => setSyncSummary(next));
    return () => unsub();
  }, [isOpen, user?.uid]);

  if (!isOpen || !user) return null;

  const isGuest = !!user.isGuest;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const linkedProviders = user.linkedProviders || [user.provider];
  const hasPasswordProvider = !isGuest && (user.provider === 'password' || linkedProviders.includes('password'));
  const hasGoogleProvider = !isGuest && (user.provider === 'google.com' || linkedProviders.includes('google.com'));
  const hasPhoneProvider = !isGuest && (user.provider === 'phone' || linkedProviders.includes('phone') || Boolean(user.phoneNumber));
  const pwStrength = evaluatePasswordStrength(newPassword);
  const ver = getProfileVerificationState(user);
  const activePhotoPreview = draftPhoto || user.photoURL || '';

  const p = (en: string, hi: string, bho: string, mai: string, ne: string) =>
    pick5(language, { en, hi, bho, mai, ne }, 'UserProfileModal');

  const handleConfirmLogout = async () => {
    playTapSound();
    await authManager.logout();
    setShowConfirmLogout(false);
    onLogout();
    onClose();
    showToast(
      isGuest
        ? p('Guest session cleared', 'गेस्ट डेटा हटाया गया', 'गेस्ट डेटा मिट गइल', 'गेस्ट डेटा मेटाओल गेल', 'अतिथि डेटा मेटाइयो')
        : p('Signed out safely', 'सुरक्षित लॉगआउट हो गया', 'सुरक्षित लॉगआउट भइल', 'सुरक्षित लॉगआउट भेल', 'सुरक्षित लगआउट भयो')
    );
  };

  const handleRetrySyncBeforeSwitch = async () => {
    if (!user || isGuest || isSyncBusy) return;
    setIsSyncBusy(true);
    try {
      await syncEngine.flushPendingQueue(user.uid);
      const latest = syncEngine.getStatusSummary(user.uid);
      showToast(
        latest.failed > 0
          ? p(
              'Sync did not complete, retrying automatically.',
              'सिंक पूरा नहीं हुआ, दोबारा प्रयास जारी है',
              'सिंक पूरा नइखे भइल, दोबारा कोशिश जारी बा',
              'सिंक पूरा नहि भेल, दोबारा प्रयास जारी अछि',
              'सिङ्क पूरा भएन, पुनः प्रयास जारी छ'
            )
          : p(
              'Your data is synced with your Google Account.',
              'आपका डेटा सिंक हो गया है',
              'राउर डेटा सिंक हो गइल बा',
              'अहाँक डेटा सिंक भऽ गेल अछि',
              'तपाईंको डेटा सिङ्क भएको छ'
            )
      );
    } finally {
      setIsSyncBusy(false);
    }
  };

  const handleCreateBackupBeforeSwitch = async () => {
    if (!user || isGuest || isBackupBusy) return;
    setIsBackupBusy(true);
    try {
      await cloudBackupManager.exportEncryptedPendingBackup(user.uid);
      showToast(
        p(
          'Google Account Backup saved safely.',
          'सुरक्षित रूप से सेव हो गया',
          'सुरक्षित रूप से सेव हो गइल',
          'सुरक्षित रूप सँ सेव भऽ गेल',
          'सुरक्षित रूपमा सेभ भयो'
        )
      );
    } catch (err: any) {
      showToast(sanitizeUserFacingMessage(err, 'backup_export', language));
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setPwError(null);
    setPwSuccess(null);
    setPwLoading(true);

    const res = await authManager.changePassword(currentPassword, newPassword, confirmNewPassword);
    setPwLoading(false);

    if (res.success) {
      playSuccessSound();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwSuccess(
        p(
          'Password updated successfully.',
          'पासवर्ड सफलतापूर्वक बदल गया।',
          'पासवर्ड सफलतापूर्वक बदल गइल।',
          'पासवर्ड सफलतापूर्वक बदलि गेल।',
          'पासवर्ड सफलतापूर्वक परिवर्तन भयो।'
        )
      );
      showToast(p('Password updated', 'पासवर्ड बदल गया', 'पासवर्ड बदल गइल', 'पासवर्ड बदलि गेल', 'पासवर्ड परिवर्तन भयो'));
    } else {
      setPwError(
        sanitizeUserFacingMessage(
          res.error || 'Failed to update password.',
          'google_login',
          language
        )
      );
    }
  };

  const isAndroidApk = typeof window !== 'undefined' && Boolean((window as any).AndroidAuth);

  const handleLinkGoogle = async () => {
    playTapSound();
    setLinkError(null);
    setLinkErrorInfo(null);
    setLinkingGoogle(true);
    const res = await authManager.linkGoogleAccount();
    setLinkingGoogle(false);
    if (res.success) {
      playSuccessSound();
      showToast(
        p(
          'Google Account linked successfully',
          'गूगल खाता सफलतापूर्वक जुड़ गया',
          'गूगल खाता जुड़ गइल',
          'गूगल खाता जुड़ि गेल',
          'गुगल खाता सफलतापूर्वक जोडियो'
        )
      );
    } else {
      setLinkErrorInfo(res.errorInfo || null);
      setLinkError(
        sanitizeUserFacingMessage(
          res.error || 'Could not link Google account.',
          'google_login',
          language
        )
      );
    }
  };

  const handleLinkGoogleRedirect = async () => {
    playTapSound();
    setLinkError(null);
    setLinkErrorInfo(null);
    setLinkingGoogle(true);
    try {
      await authManager.linkGoogleAccountRedirect();
    } catch (err: any) {
      setLinkingGoogle(false);
      const parsed = authManager.parseAuthError(err);
      setLinkErrorInfo(parsed);
      setLinkError(sanitizeUserFacingMessage(parsed.message, 'google_login', language));
    }
  };

  const renderLinkErrorBox = () => {
    if (!linkError) return null;
    const code = linkErrorInfo?.code || '';
    const isPopupIssue =
      !isAndroidApk &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/internal-error');
    const isAlreadyInUse =
      code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use';

    return (
      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 text-[11px] space-y-2">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <p className="font-semibold leading-snug">
              {sanitizeUserFacingMessage(linkError, 'google_login', language)}
            </p>
          </div>
        </div>

        {isPopupIssue && (
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={handleLinkGoogle}
              disabled={linkingGoogle}
              className="w-full min-h-[36px] py-1.5 px-2.5 rounded-lg bg-[#155EEF] hover:bg-[#1249C4] text-white font-bold text-[11px] cursor-pointer disabled:opacity-60"
            >
              {p('Retry Popup', 'पुनः प्रयास करें', 'फिर कोशिश करीं', 'पुनः प्रयास करू', 'फेरि प्रयास')}
            </button>
            <button
              type="button"
              onClick={handleLinkGoogleRedirect}
              disabled={linkingGoogle}
              className="w-full min-h-[36px] py-1.5 px-2.5 rounded-lg bg-white dark:bg-[#17243D] border border-red-300 dark:border-red-700 text-red-900 dark:text-red-100 font-bold text-[11px] cursor-pointer disabled:opacity-60"
            >
              {p('Browser Redirect', 'ब्राउज़र रीडायरेक्ट', 'ब्राउज़र रीडायरेक्ट', 'ब्राउज़र रीडायरेक्ट', 'ब्राउजर रिडाइरेक्ट')}
            </button>
          </div>
        )}

        {isAlreadyInUse && (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
              onOpenLoginModal('login');
            }}
            className="w-full min-h-[36px] py-1.5 px-2.5 rounded-lg bg-[#155EEF] hover:bg-[#1249C4] text-white font-bold text-[11px] cursor-pointer"
          >
            {p(
              'Sign In with Existing Google Account',
              'मौजूदा गूगल खाते से लॉगिन करें',
              'मौजूदा गूगल खाता से लॉगिन करीं',
              'मौजूदा गूगल खाता सँ लॉगिन करू',
              'अवस्थित गुगल खाताबाट लगइन गर्नुहोस्'
            )}
          </button>
        )}
      </div>
    );
  };

  const handleSaveName = async () => {
    if (nameSaving || ver.isProfileLocked) return;
    playTapSound();
    setNameSaving(true);
    const res = await authManager.updateUserDisplayName(draftName);
    setNameSaving(false);
    if (res.success) {
      playSuccessSound();
      setEditingName(false);
      showToast(p('Name updated', 'नाम अपडेट हो गया', 'नाम बदल गइल', 'नाम अपडेट भेल', 'नाम अपडेट भयो'));
    } else {
      showToast(
        sanitizeUserFacingMessage(res.error || 'Unable to update name', 'google_login', language)
      );
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (ver.isProfileLocked) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    playTapSound();
    setIdentityError(null);
    setPhotoProcessing(true);
    try {
      const compressed = await compressAvatarImage(file);
      setDraftPhoto(compressed);
      setPhotoLoadFailed(false);
      setShowIdentityEditor(true);
    } catch (err: any) {
      reportAppError(err, { context: 'camera_file_avatar', language, silent: true });
      setIdentityError(sanitizeUserFacingMessage(err, 'camera_file', language));
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleSaveIdentityProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (identitySaving || ver.isProfileLocked) return;
    playTapSound();
    setIdentityError(null);
    setIdentitySaving(true);

    const payload: { name?: string; phoneNumber?: string; address?: string; photoURL?: string } = {
      name: draftName.trim(),
      address: draftAddress.trim(),
      photoURL: activePhotoPreview.trim(),
    };

    if (!ver.isPhoneLocked && draftPhone.trim()) {
      payload.phoneNumber = normalizePhoneNumber(draftDialCode, draftPhone.trim());
    }

    const res = await authManager.updateUserProfileIdentity(payload);
    setIdentitySaving(false);

    if (res.success) {
      playSuccessSound();
      if (res.lockedNow) {
        setShowIdentityEditor(false);
        showToast(
          p(
            '100% Verified! Profile is now locked.',
            '100% सत्यापित! प्रोफ़ाइल लॉक हो गई है।',
            '100% सत्यापित! प्रोफाइल लॉक हो गइल।',
            '100% सत्यापित! प्रोफाइल लॉक भ गेल।',
            '100% प्रमाणित! प्रोफाइल अब लक भयो।'
          )
        );
      } else {
        showToast(
          p(
            'Profile saved. Complete all 4 details for 100% Verify.',
            'प्रोफ़ाइल सेव हो गई। 100% वेरीफ़ाई के लिए सभी विवरण भरें।',
            'प्रोफाइल सेव भइल। 100% वेरीफाई खातिर सब जानकारी भरीं।',
            'प्रोफाइल सेव भेल। 100% वेरीफाई लेल सभ विवरण भरू।',
            'प्रोफाइल सेभ भयो। 100% प्रमाणित गर्न सबै विवरण भर्नुहोस्।'
          )
        );
      }
    } else {
      setIdentityError(
        sanitizeUserFacingMessage(res.error || 'Unable to save profile.', 'google_login', language)
      );
    }
  };

  const handleConfirmDeleteAccount = async () => {
    playTapSound();
    setDeleteError(null);
    setDeleteLoading(true);
    const res = await authManager.deleteAccount(hasPasswordProvider ? deletePassword : undefined);
    setDeleteLoading(false);
    if (res.success) {
      playSuccessSound();
      setDeletePassword('');
      setShowConfirmDelete(false);
      onLogout();
      onClose();
      showToast(
        p(
          'Account permanently deleted',
          'खाता स्थायी रूप से हटा दिया गया',
          'खाता स्थायी रूप से हट गइल',
          'खाता स्थायी रूप सँ मेटाओल गेल',
          'खाता स्थायी रूपमा मेटाइयो'
        )
      );
    } else {
      setDeleteError(
        sanitizeUserFacingMessage(res.error || 'Unable to delete account.', 'google_login', language)
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex justify-center items-stretch overflow-y-auto select-none">
      {/* Mobile Shell Frame */}
      <div className="w-full max-w-lg min-h-screen bg-[#F7F9FC] dark:bg-[#0B1220] text-[#172B4D] dark:text-[#EFF4FB] flex flex-col justify-between border-x border-[#E4EAF2] dark:border-[#22314F]">
        {/* Top Navy App Bar */}
        <header className="bg-[#12316B] dark:bg-[#0F1B33] text-white px-3 h-14 border-b border-[#0E2654] dark:border-[#1E325C] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onClose();
              }}
              className="w-10 h-10 -ml-1 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-sm font-bold tracking-tight text-white">
              {p('My Account & Security', 'मेरा खाता व सुरक्षा', 'हमर खाता आ सुरक्षा', 'हमर खाता आ सुरक्षा', 'मेरो खाता र सुरक्षा')}
            </h2>
          </div>

          {onOpenSessionSettings && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onOpenSessionSettings();
              }}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Account Settings"
              title={p('Account & Sync', 'खाता व सिंक', 'खाता आ सिंक', 'खाता आ सिंक', 'खाता र सिङ्क')}
            >
              <SettingsIcon className="w-5 h-5" />
            </button>
          )}
        </header>

        {/* Profile Content */}
        <div className="flex-1 p-4 space-y-4 overflow-y-auto flex flex-col items-center">
          {/* Profile Identity Card */}
          <div className="w-full max-w-md first:mt-auto last:mb-auto bg-white dark:bg-[#111B2E] rounded-2xl border border-[#E4EAF2] dark:border-[#22314F] p-5 flex flex-col items-center text-center">
            {/* 100% Verification Status Banner */}
            <div className="w-full flex items-center justify-between gap-2 mb-3">
              {ver.isProfileLocked ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
                  <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{p('100% Verify', '100% वेरीफाई', '100% वेरीफाई', '100% वेरीफाई', '100% प्रमाणित')}</span>
                  <Lock className="w-3 h-3 ml-0.5" />
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] border border-[#C7D7FE] dark:border-[#23417A] text-[#155EEF] dark:text-[#93C5FD] text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{ver.percentage}% {p('Verified', 'सत्यापित', 'सत्यापित', 'सत्यापित', 'प्रमाणित')}</span>
                </span>
              )}

              {!ver.isProfileLocked && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowIdentityEditor((v) => !v);
                  }}
                  className="text-[11px] font-bold text-[#155EEF] dark:text-[#93C5FD] hover:underline cursor-pointer"
                >
                  {showIdentityEditor
                    ? p('Hide Form', 'फॉर्म छिपाएं', 'फॉर्म छिपाईं', 'फॉर्म नुकाऊ', 'फारम लुकाउनुहोस्')
                    : p('Complete Profile', 'प्रोफ़ाइल पूरा करें', 'प्रोफाइल पूरा करीं', 'प्रोफाइल पूरा करू', 'प्रोफाइल पूरा गर्नुहोस्')}
                </button>
              )}
            </div>

            <div className="relative mb-3">
              <div className={`w-24 h-24 rounded-full p-0.5 border-2 ${ver.isProfileLocked ? 'border-emerald-500' : 'border-[#155EEF] dark:border-[#3B82F6]'} overflow-hidden flex items-center justify-center bg-[#EFF4FF] dark:bg-[#162B52]`}>
                {activePhotoPreview && !photoLoadFailed ? (
                  <img
                    src={activePhotoPreview}
                    alt={user.name}
                    className="w-full h-full object-cover rounded-full"
                    onError={() => setPhotoLoadFailed(true)}
                  />
                ) : (
                  <span className="text-2xl font-bold text-[#155EEF] dark:text-[#93C5FD]">
                    {(draftName || user.name || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              {!ver.isProfileLocked && (
                <>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      photoInputRef.current?.click();
                    }}
                    disabled={photoProcessing}
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#155EEF] hover:bg-[#1249C4] text-white border-2 border-white dark:border-[#111B2E] flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-60"
                    title={p('Upload Photo', 'फ़ोटो लगाएं', 'फोटो लगाईं', 'फोटो लगाऊ', 'फोटो राख्नुहोस्')}
                    aria-label="Upload Photo"
                  >
                    {photoProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                  </button>
                </>
              )}

              {ver.isProfileLocked && (
                <div
                  className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-emerald-600 text-white border-2 border-white dark:border-[#111B2E] flex items-center justify-center shadow-sm"
                  title="100% Verified & Locked"
                >
                  <BadgeCheck className="w-4 h-4" />
                </div>
              )}

              {!ver.isProfileLocked && !isGuest && hasGoogleProvider && (
                <div className="absolute top-0 right-0 w-6 h-6 rounded-full bg-white dark:bg-[#17243D] border border-[#E4EAF2] dark:border-[#22314F] flex items-center justify-center">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                </div>
              )}
            </div>

            {editingName && !ver.isProfileLocked ? (
              <div className="flex items-center gap-1.5 w-full max-w-[260px] mb-1">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="flex-1 h-9 px-2.5 rounded-lg border border-[#155EEF] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB] outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  disabled={nameSaving}
                  className="h-9 px-3 rounded-lg bg-[#155EEF] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {nameSaving ? '...' : p('Save', 'सेव', 'सेव', 'सेव', 'सेभ')}
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5">
                <h3 className="text-base font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                  {user.name}
                </h3>
                {!isGuest && !ver.isProfileLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setDraftName(user.name);
                      setEditingName(true);
                    }}
                    className="p-1 rounded-md text-[#667085] hover:text-[#155EEF] hover:bg-[#EFF4FF] dark:hover:bg-[#17243D] cursor-pointer"
                    aria-label="Edit Name"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
              {user.email || (user.phoneNumber ? formatPhoneDisplay(user.phoneNumber) : 'guest@ghaule.offline')}
            </p>
            {user.phoneNumber && (
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#155EEF] dark:text-[#93C5FD] mt-1 tabular-nums">
                <Phone className="w-3 h-3" />
                <span>{formatPhoneDisplay(user.phoneNumber)}</span>
                {ver.isPhoneLocked && <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
              </p>
            )}
            {user.address && (
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475467] dark:text-[#CBD5E1] mt-0.5">
                <MapPin className="w-3 h-3 shrink-0" />
                <span>{user.address}</span>
                {ver.isProfileLocked && <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
              </p>
            )}

            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#155EEF] dark:text-[#93C5FD]">
              {isGuest ? (
                <User className="w-3.5 h-3.5" />
              ) : hasPhoneProvider && !hasGoogleProvider && !hasPasswordProvider ? (
                <Phone className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>
                {isGuest
                  ? user.provider === 'anonymous'
                    ? p('Guest Session (Local)', 'गेस्ट सत्र (लोकल)', 'गेस्ट सत्र (लोकल)', 'गेस्ट सत्र (लोकल)', 'अतिथि सत्र (स्थानीय)')
                    : p('Guest Account (Offline)', 'गेस्ट खाता (ऑफलाइन)', 'गेस्ट खाता (ऑफलाइन)', 'गेस्ट खाता (ऑफलाइन)', 'अतिथि खाता (अफलाइन)')
                  : hasGoogleProvider && hasPasswordProvider
                  ? p('Verified Google + Password Account', 'सत्यापित गूगल + पासवर्ड खाता', 'गूगल आ पासवर्ड खाता', 'गूगल आ पासवर्ड खाता', 'प्रमाणित गुगल + पासवर्ड खाता')
                  : hasGoogleProvider
                  ? p('Google Verified Account', 'गूगल सत्यापित खाता', 'गूगल सत्यापित खाता', 'गूगल सत्यापित खाता', 'गुगल प्रमाणित खाता')
                  : hasPhoneProvider
                  ? p('Phone OTP Verified Account', 'मोबाइल OTP सत्यापित खाता', 'मोबाइल OTP सत्यापित खाता', 'मोबाइल OTP सत्यापित खाता', 'फोन OTP प्रमाणित खाता')
                  : p('Verified Email & Password Account', 'सत्यापित ईमेल व पासवर्ड खाता', 'सत्यापित ईमेल खाता', 'सत्यापित ईमेल खाता', 'प्रमाणित इमेल र पासवर्ड खाता')}
              </span>
            </div>

            {ver.isProfileLocked ? (
              <div className="w-full mt-3.5 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {p(
                    '100% Verified & Locked — Photo, Name, Phone & Address are printed on all your bills & shares.',
                    '100% वेरीफाई व लॉक — अब फोटो, नाम, फ़ोन व पता बदला नहीं जा सकता और हर बिल/शेयर पर दिखेगा।',
                    '100% वेरीफाई व लॉक — फोटो, नाम, फोन आ पता अब ना बदली आ हर हिसाब में छपी।',
                    '100% वेरीफाई व लॉक — फोटो, नाम, फोन आ पता आब नहि बदलत आ हर हिसाब पर छपत।',
                    '100% प्रमाणित र लक — फोटो, नाम, फोन र ठेगाना अब परिवर्तन हुँदैन र सबै बिल/सेयरमा आउनेछ।'
                  )}
                </span>
              </div>
            ) : (
              showIdentityEditor && (
                <form
                  onSubmit={handleSaveIdentityProfile}
                  className="w-full mt-4 pt-3.5 border-t border-[#E4EAF2] dark:border-[#22314F] space-y-2.5 text-left"
                >
                  <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                    <span className={`px-1.5 py-1 rounded text-center ${activePhotoPreview ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-[#F7F9FC] text-[#667085] dark:bg-[#0D1526]'}`}>
                      {activePhotoPreview ? '✓ Photo' : 'Photo'}
                    </span>
                    <span className={`px-1.5 py-1 rounded text-center ${ver.hasName || draftName.trim().length >= 2 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-[#F7F9FC] text-[#667085] dark:bg-[#0D1526]'}`}>
                      {ver.hasName || draftName.trim().length >= 2 ? '✓ Name' : 'Name'}
                    </span>
                    <span className={`px-1.5 py-1 rounded text-center ${ver.isPhoneLocked || draftPhone.trim().length >= 7 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-[#F7F9FC] text-[#667085] dark:bg-[#0D1526]'}`}>
                      {ver.isPhoneLocked || draftPhone.trim().length >= 7 ? '✓ Phone' : 'Phone'}
                    </span>
                    <span className={`px-1.5 py-1 rounded text-center ${draftAddress.trim().length >= 2 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-[#F7F9FC] text-[#667085] dark:bg-[#0D1526]'}`}>
                      {draftAddress.trim().length >= 2 ? '✓ Address' : 'Address'}
                    </span>
                  </div>

                  {identityError && (
                    <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-[11px] font-semibold flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{identityError}</span>
                    </div>
                  )}

                  {/* Photo Upload Row */}
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#F7F9FC] dark:bg-[#0D1526] border border-[#E4EAF2] dark:border-[#22314F]">
                    <span className="text-[11px] font-semibold text-[#475467] dark:text-[#CBD5E1]">
                      {activePhotoPreview
                        ? p('Profile Photo Added', 'फ़ोटो सेट है', 'फोटो लागल बा', 'फोटो लागल अछि', 'फोटो राखिएको छ')
                        : p('Add Your Photo', 'अपनी फ़ोटो लगाएं', 'आपन फोटो लगाईं', 'अपन फोटो लगाऊ', 'आफ्नो फोटो राख्नुहोस्')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        photoInputRef.current?.click();
                      }}
                      disabled={photoProcessing}
                      className="px-2.5 py-1.5 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{activePhotoPreview ? p('Change', 'बदलें', 'बदलीं', 'बदलू', 'बदल्नुहोस्') : p('Upload Photo', 'फ़ोटो चुनें', 'फोटो चुनीं', 'फोटो चुनू', 'फोटो छान्नुहोस्')}</span>
                    </button>
                  </div>

                  {/* Full Name Input */}
                  <div>
                    <label className="block text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mb-1">
                      {p('Full Name', 'पूरा नाम', 'पूरा नाम', 'पूरा नाम', 'पूरा नाम')}
                    </label>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder={p('Enter your full name', 'अपना पूरा नाम लिखें', 'आपन पूरा नाम लिखीं', 'अपन पूरा नाम लिखू', 'आफ्नो पूरा नाम लेख्नुहोस्')}
                      className="w-full h-9 px-3 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs font-semibold text-[#172B4D] dark:text-[#EFF4FB] focus:border-[#155EEF] outline-none"
                    />
                  </div>

                  {/* One-Time Phone Input or Locked Display */}
                  <div>
                    <label className="flex items-center justify-between text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mb-1">
                      <span>{p('Phone Number', 'फ़ोन नंबर', 'फोन नंबर', 'फोन नंबर', 'फोन नम्बर')}</span>
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" />
                        {ver.isPhoneLocked
                          ? p('Locked permanently', 'स्थायी रूप से लॉक', 'हमेशा खातिर लॉक', 'स्थायी रूप सँ लॉक', 'स्थायी रूपमा लक')
                          : p('One-time only', 'एक बार ही सेट होगा', 'एक बेर सेट होई', 'एक बेर सेट होयत', 'एक पटक मात्र')}
                      </span>
                    </label>
                    {ver.isPhoneLocked ? (
                      <div className="w-full h-9 px-3 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                        <span className="tabular-nums">{formatPhoneDisplay(user.phoneNumber || '')}</span>
                        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        <select
                          value={draftDialCode}
                          onChange={(e) => setDraftDialCode(e.target.value)}
                          className="h-9 px-2 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs font-semibold text-[#172B4D] dark:text-[#EFF4FB] outline-none"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.code} value={c.dial}>
                              {c.flag} {c.dial}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          value={draftPhone}
                          onChange={(e) => setDraftPhone(e.target.value)}
                          placeholder={p('Enter mobile number', 'मोबाइल नंबर दर्ज करें', 'मोबाइल नंबर डालीं', 'मोबाइल नंबर लिखू', 'मोबाइल नम्बर लेख्नुहोस्')}
                          className="flex-1 h-9 px-3 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs font-semibold text-[#172B4D] dark:text-[#EFF4FB] focus:border-[#155EEF] outline-none tabular-nums"
                        />
                      </div>
                    )}
                  </div>

                  {/* Address Input */}
                  <div>
                    <label className="block text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mb-1">
                      {p('Full Address', 'पूरा पता', 'पूरा पता', 'पूरा पता', 'पूरा ठेगाना')}
                    </label>
                    <input
                      type="text"
                      value={draftAddress}
                      onChange={(e) => setDraftAddress(e.target.value)}
                      placeholder={p('Village / City / Shop Address', 'गाँव / शहर / दुकान का पता', 'गाँव / शहर / दुकान के पता', 'गाम / शहर / दोकान के पता', 'गाउँ / सहर / पसलको ठेगाना')}
                      className="w-full h-9 px-3 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs font-semibold text-[#172B4D] dark:text-[#EFF4FB] focus:border-[#155EEF] outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={identitySaving}
                    className="w-full min-h-[40px] rounded-xl bg-[#155EEF] hover:bg-[#1249C4] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {identitySaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgeCheck className="w-4 h-4" />}
                    <span>
                      {p(
                        'Save & Verify Profile',
                        'सेव व वेरीफ़ाई करें',
                        'सेव आ वेरीफाई करीं',
                        'सेव आ वेरीफाई करू',
                        'सेभ र प्रमाणित गर्नुहोस्'
                      )}
                    </span>
                  </button>
                </form>
              )
            )}
          </div>

          {/* Account Metadata Table */}
          <div className="w-full max-w-md first:mt-auto last:mb-auto bg-white dark:bg-[#111B2E] rounded-2xl border border-[#E4EAF2] dark:border-[#22314F] divide-y divide-[#E4EAF2] dark:divide-[#22314F] text-xs">
            <div className="p-3.5 flex items-center justify-between gap-3">
              <span className="font-semibold text-[#667085] dark:text-[#94A3B8]">
                {p('Account Privacy', 'खाता सुरक्षा', 'खाता सुरक्षा', 'खाता सुरक्षा', 'खाता सुरक्षा')}
              </span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 truncate max-w-[200px]">
                {isGuest
                  ? p('Private on this device', 'इस फोन में निजी', 'ई फोन में निजी', 'ई फोन मे निजी', 'यो फोनमा निजी')
                  : p('Private to your Google Account', 'केवल आपके Google Account में', 'केवल राउर Google Account में', 'केवल अहाँक Google Account मे', 'तपाईंको Google Account मा मात्र')}
              </span>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-[#667085] dark:text-[#94A3B8]">
                <Clock className="w-3.5 h-3.5" />
                <span>{p('Account Created', 'खाता निर्माण', 'खाता बनल', 'खाता निर्माण', 'खाता बनेको मिति')}</span>
              </span>
              <span className="text-[#172B4D] dark:text-[#EFF4FB] text-[11px] font-semibold tabular-nums">
                {user.createdAt
                  ? new Date(user.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '—'}
              </span>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-[#667085] dark:text-[#94A3B8]">
                <Clock className="w-3.5 h-3.5" />
                <span>{p('Last Login', 'अंतिम लॉगिन', 'पिछला लॉगिन', 'अंतिम लॉगिन', 'पछिल्लो लगइन')}</span>
              </span>
              <span className="text-[#172B4D] dark:text-[#EFF4FB] text-[11px] font-semibold tabular-nums">
                {user.lastLogin
                  ? new Date(user.lastLogin).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '—'}
              </span>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-[#667085] dark:text-[#94A3B8]">
                <Radio className="w-3.5 h-3.5" />
                <span>{p('Mode', 'मोड', 'मोड', 'मोड', 'मोड')}</span>
              </span>
              <span
                className={`font-bold text-xs ${
                  isGuest || !isOnline
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {isGuest
                  ? p('Device Offline Mode', 'ऑफलाइन मोड', 'ऑफलाइन मोड', 'ऑफलाइन मोड', 'अफलाइन मोड')
                  : isOnline
                  ? p('Google Account Sync Active', 'Google Account सिंक सक्रिय', 'Google Account सिंक चालू', 'Google Account सिंक सक्रिय', 'Google Account सिङ्क सक्रिय')
                  : p('Saved Safely Offline', 'इंटरनेट उपलब्ध नहीं है', 'इंटरनेट उपलब्ध नइखे', 'इंटरनेट उपलब्ध नहि अछि', 'इन्टरनेट उपलब्ध छैन')}
              </span>
            </div>
          </div>

          {/* Upgrade Guest Account Panel (Keep 100% Data Intact) */}
          {isGuest && (
            <div className="w-full max-w-md first:mt-auto last:mb-auto bg-white dark:bg-[#111B2E] rounded-2xl border border-[#BFDBFE] dark:border-[#23417A] p-4 space-y-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[#172B4D] dark:text-[#EFF4FB]">
                    {p('Upgrade Guest Account (Keep All Data)', 'गेस्ट खाता अपग्रेड करें (डेटा सुरक्षित)', 'गेस्ट खाता अपग्रेड करीं (डेटा सुरक्षित)', 'गेस्ट खाता अपग्रेड करू (डेटा सुरक्षित)', 'अतिथि खाता स्तरोन्नति (डेटा सुरक्षित)')}
                  </p>
                  <p className="text-[11px] text-[#667085] dark:text-[#94A3B8] mt-0.5 leading-snug">
                    {p(
                      'Sign in with your Google Account, Phone, or Email so your Khata, Notes, & Milk Ledger stay backed up and synced.',
                      'अपने मौजूदा खाता, नोट्स और दूध डेटा को अपने Google Account में सुरक्षित सेव और सिंक करने के लिए लॉगिन करें।',
                      'आपन खाता, नोट्स आ दूध डेटा Google Account में सुरक्षित करे खातिर लॉगिन करीं।',
                      'अपन डेटा अपन Google Account मे सुरक्षित करबाक लेल लॉगिन करू।',
                      'आफ्नो डेटा Google Account मा सुरक्षित र सिङ्क गर्न लगइन गर्नुहोस्।'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={handleLinkGoogle}
                  disabled={linkingGoogle}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#EFF4FF] dark:bg-[#162B52] hover:bg-[#E1ECFF] text-[#155EEF] dark:text-[#93C5FD] border border-[#C7D7FE] dark:border-[#23417A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {linkingGoogle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                  <span>{p('Upgrade with Google', 'गूगल से अपग्रेड करें', 'गूगल से अपग्रेड करीं', 'गूगल सँ अपग्रेड करू', 'गुगलबाट स्तरोन्नति गर्नुहोस्')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Link Google Account for Email/Password or Phone Users */}
          {!isGuest && !hasGoogleProvider && (
            <div className="w-full max-w-md first:mt-auto last:mb-auto bg-white dark:bg-[#111B2E] rounded-2xl border border-[#E4EAF2] dark:border-[#22314F] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                    {p('Link Google Account', 'गूगल खाता जोड़ें', 'गूगल खाता जोड़ीं', 'गूगल खाता जोड़ू', 'गुगल खाता जोड्नुहोस्')}
                  </p>
                  <p className="text-[11px] text-[#667085] dark:text-[#94A3B8]">
                    {p('Sign in seamlessly with Google next time', 'अगली बार सीधे गूगल से लॉगिन करें', 'अगिला बेर सीधे गूगल से लॉगिन करीं', 'अगाँ सीधे गूगल सँ लॉगिन करू', 'अर्को पटक सिधै गुगलबाट लगइन गर्नुहोस्')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLinkGoogle}
                  disabled={linkingGoogle}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] border border-[#C7D7FE] dark:border-[#23417A] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {linkingGoogle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{p('Link', 'जोड़ें', 'जोड़ीं', 'जोड़ू', 'जोड्नुहोस्')}</span>
                </button>
              </div>
              {renderLinkErrorBox()}
            </div>
          )}

          {/* Change Password Section (Email/Password Accounts) */}
          {hasPasswordProvider && (
            <div className="w-full max-w-md first:mt-auto last:mb-auto bg-white dark:bg-[#111B2E] rounded-2xl border border-[#E4EAF2] dark:border-[#22314F] overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowChangePassword((v) => !v);
                  setPwError(null);
                  setPwSuccess(null);
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between hover:bg-[#F7F9FC] dark:hover:bg-[#17243D] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-[#172B4D] dark:text-[#EFF4FB]">
                      {p('Change Password', 'पासवर्ड बदलें', 'पासवर्ड बदलीं', 'पासवर्ड बदलू', 'पासवर्ड परिवर्तन')}
                    </p>
                    <p className="text-[11px] text-[#667085] dark:text-[#94A3B8]">
                      {p('Verify current password & set a new one', 'पुराना पासवर्ड जांचकर नया पासवर्ड सेट करें', 'पुरान पासवर्ड डाल के नया सेट करीं', 'पुरान पासवर्ड जांचि नव सेट करू', 'पुरानो पासवर्ड प्रमाणित गरी नयाँ सेट गर्नुहोस्')}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#155EEF] dark:text-[#93C5FD]">
                  {showChangePassword ? '−' : '+'}
                </span>
              </button>

              {showChangePassword && (
                <form
                  onSubmit={handleUpdatePassword}
                  className="p-4 pt-2 border-t border-[#E4EAF2] dark:border-[#22314F] space-y-3"
                >
                  {pwError && (
                    <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{pwError}</span>
                    </div>
                  )}
                  {pwSuccess && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{pwSuccess}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mb-1">
                      {p('Current Password', 'वर्तमान पासवर्ड', 'अभी के पासवर्ड', 'वर्तमान पासवर्ड', 'हालको पासवर्ड')}
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-10 pl-3 pr-9 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs text-[#172B4D] dark:text-[#EFF4FB] focus:border-[#155EEF] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrPw((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#667085] p-1 cursor-pointer"
                        aria-label="Toggle current password visibility"
                      >
                        {showCurrPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mb-1">
                      {p('New Password', 'नया पासवर्ड', 'नया पासवर्ड', 'नव पासवर्ड', 'नयाँ पासवर्ड')}
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-10 pl-3 pr-9 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs text-[#172B4D] dark:text-[#EFF4FB] focus:border-[#155EEF] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#667085] p-1 cursor-pointer"
                        aria-label="Toggle new password visibility"
                      >
                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {newPassword.length > 0 && (
                      <p className="text-[10px] font-semibold text-[#155EEF] dark:text-[#93C5FD] mt-1">
                        {p('Strength:', 'मजबूती:', 'मजबूती:', 'मजबूती:', 'बलियोपन:')} {pwStrength.label}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#667085] dark:text-[#94A3B8] mb-1">
                      {p('Confirm New Password', 'नए पासवर्ड की पुष्टि करें', 'नया पासवर्ड दुबारा डालीं', 'नव पासवर्ड पुष्टि करू', 'नयाँ पासवर्ड पुन: लेख्नुहोस्')}
                    </label>
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 px-3 rounded-lg border border-[#E4EAF2] dark:border-[#22314F] bg-[#F7F9FC] dark:bg-[#0D1526] text-xs text-[#172B4D] dark:text-[#EFF4FB] focus:border-[#155EEF] outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={pwLoading}
                    className="w-full min-h-[42px] rounded-xl bg-[#155EEF] hover:bg-[#1249C4] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {pwLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{p('Update Password', 'पासवर्ड अपडेट करें', 'पासवर्ड अपडेट करीं', 'पासवर्ड अपडेट करू', 'पासवर्ड अपडेट गर्नुहोस्')}</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Admin Role Verified Quick Launch (Disabled in Android APK) */}
          {isAdminAccessEnabledInCurrentPlatform() && isSuperAdminUnlocked && onOpenAdminPanel && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onClose();
                onOpenAdminPanel();
              }}
              className="w-full max-w-md first:mt-auto last:mb-auto min-h-[48px] flex items-center justify-between gap-2 bg-[#12316B] dark:bg-[#1D4ED8] hover:bg-[#0E2654] text-white py-3 px-4 rounded-xl font-bold text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-300" />
                <span>{p('Admin Role Verified — Open Admin Panel', 'एडमिन भूमिका सत्यापित — एडमिन पैनल खोलें', 'एडमिन सत्यापित — एडमिन पैनल खोलीं', 'एडमिन सत्यापित — एडमिन पैनल खोलू', 'एडमिन भूमिका प्रमाणित — एडमिन प्यानल खोल्नुहोस्')}</span>
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          )}

          {/* Account Actions */}
          <div className="w-full max-w-md first:mt-auto last:mb-auto space-y-2.5 pt-1">
            {onOpenSessionSettings && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onOpenSessionSettings();
                }}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 bg-white dark:bg-[#111B2E] hover:bg-[#EFF4FF] dark:hover:bg-[#17243D] text-[#172B4D] dark:text-[#EFF4FB] border border-[#E4EAF2] dark:border-[#22314F] py-3 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
              >
                <SettingsIcon className="w-4 h-4 text-[#155EEF] dark:text-[#93C5FD]" />
                <span>{p('Session & Sync Settings', 'सत्र और सिंक सेटिंग्स', 'सत्र आ सिंक सेटिंग्स', 'सत्र आ सिंक सेटिंग्स', 'सत्र र सिङ्क सेटिङ्स')}</span>
              </button>
            )}

            {!showConfirmSwitchAccount ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  if (!isGuest && syncSummary.pending + syncSummary.failed > 0) {
                    setShowConfirmSwitchAccount(true);
                  } else {
                    onClose();
                    onOpenLoginModal();
                  }
                }}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 bg-[#155EEF] dark:bg-[#2563EB] hover:bg-[#1249C4] dark:hover:bg-[#1D4ED8] text-white py-3 px-4 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>{p('Switch Account', 'खाता बदलें', 'खाता बदलीं', 'खाता बदलू', 'खाता बदल्नुहोस्')}</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 space-y-2.5">
                <p className="text-xs font-extrabold text-amber-950 dark:text-amber-100">
                  {p(
                    'Switch Account — Your Data Stays Separate',
                    'खाता बदलें — आपका डेटा सुरक्षित व अलग रहेगा',
                    'खाता बदलीं — राउर डेटा अलग आ सुरक्षित रही',
                    'खाता बदलू — अहाँक डेटा अलग आ सुरक्षित रहत',
                    'खाता बदल्नुहोस् — तपाईंको डेटा अलग र सुरक्षित रहनेछ'
                  )}
                </p>
                <p className="text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                  {p(
                    `Your ${syncSummary.pending + syncSummary.failed} unsynced record(s) remain strictly associated with this Google Account and stay separate from other accounts.`,
                    `आपके ${syncSummary.pending + syncSummary.failed} बाकी रिकॉर्ड केवल इस Google Account से जुड़े रहेंगे और किसी अन्य खाते में नहीं दिखेंगे।`,
                    `राउर ${syncSummary.pending + syncSummary.failed} बाकी रिकॉर्ड केवल ई Google Account से जुड़ल रही आ दोसर खाता में ना दिखी।`,
                    `अहाँक ${syncSummary.pending + syncSummary.failed} बाकी रिकॉर्ड केवल एहि Google Account सँ जुड़ल रहत।`,
                    `तपाईंका ${syncSummary.pending + syncSummary.failed} बाँकी रेकर्डहरू यही Google Account मा मात्र सुरक्षित रहनेछन्।`
                  )}
                </p>
                <UninstallProtectionBanner
                  summary={syncSummary}
                  language={language}
                  user={user}
                  onRetrySync={handleRetrySyncBeforeSwitch}
                  onCreateBackup={handleCreateBackupBeforeSwitch}
                  isSyncing={isSyncBusy}
                  isBackingUp={isBackupBusy}
                  compact
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowConfirmSwitchAccount(false)}
                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#172B4D] dark:text-[#EFF4FB] font-semibold text-xs cursor-pointer"
                  >
                    {p('Cancel', 'रद्द करें', 'रद्द करीं', 'रद्द करू', 'रद्द')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setShowConfirmSwitchAccount(false);
                      onClose();
                      onOpenLoginModal();
                    }}
                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg bg-[#155EEF] hover:bg-[#1249C4] text-white font-bold text-xs cursor-pointer"
                  >
                    {p('Switch Account', 'खाता बदलें', 'खाता बदलीं', 'खाता बदलू', 'खाता बदल्नुहोस्')}
                  </button>
                </div>
              </div>
            )}

            {!showConfirmLogout ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowConfirmLogout(true);
                }}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 bg-white dark:bg-[#111B2E] hover:bg-red-50 dark:hover:bg-red-950/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 py-3 px-4 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{p('Sign Out', 'लॉगआउट करें', 'लॉगआउट करीं', 'लॉगआउट करू', 'लगआउट गर्नुहोस्')}</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 space-y-2.5 text-center">
                <p className="text-xs font-semibold text-red-900 dark:text-red-200">
                  {isGuest
                    ? p(
                        'Confirm sign out? Local guest session will be cleared.',
                        'लॉगआउट की पुष्टि करें? गेस्ट सत्र हटाया जाएगा।',
                        'लॉगआउट करीं? गेस्ट सत्र हट जाई।',
                        'लॉगआउट करू? गेस्ट सत्र मेटाओल जायत।',
                        'लगआउट गर्ने हो? अतिथि सत्र मेटिनेछ।'
                      )
                    : syncSummary.pending + syncSummary.failed > 0
                    ? p(
                        `You have ${syncSummary.pending + syncSummary.failed} record(s) waiting to sync. They remain safely saved for your Google Account and will sync when you sign in again.`,
                        `आपके ${syncSummary.pending + syncSummary.failed} रिकॉर्ड अभी सिंक होने बाकी हैं। वे आपके Google Account के लिए सुरक्षित रहेंगे और दोबारा लॉगिन करने पर सिंक हो जाएंगे।`,
                        `राउर ${syncSummary.pending + syncSummary.failed} रिकॉर्ड अभी सिंक बाकी बा। ऊ राउर Google Account खातिर सुरक्षित रही।`,
                        `अहाँक ${syncSummary.pending + syncSummary.failed} रिकॉर्ड अखन सिंक बाकी अछि। ओ अहाँक Google Account लेल सुरक्षित रहत।`,
                        `तपाईंका ${syncSummary.pending + syncSummary.failed} रेकर्ड सिङ्क हुन बाँकी छन्। ती तपाईंको Google Account का लागि सुरक्षित रहनेछन्।`
                      )
                    : p(
                        'Confirm sign out? Your records remain securely saved with your Google Account.',
                        'लॉगआउट की पुष्टि करें? आपके सभी रिकॉर्ड आपके Google Account में सुरक्षित रहेंगे।',
                        'लॉगआउट करीं? राउर सब रिकॉर्ड राउर Google Account में सुरक्षित रही।',
                        'लॉगआउट करू? अहाँक सभ रिकॉर्ड अहाँक Google Account मे सुरक्षित रहत।',
                        'लगआउट गर्ने हो? तपाईंका सबै रेकर्ड तपाईंको Google Account मा सुरक्षित रहनेछन्।'
                      )}
                </p>
                {!isGuest && syncSummary.pending + syncSummary.failed > 0 && (
                  <div className="text-left">
                    <UninstallProtectionBanner
                      summary={syncSummary}
                      language={language}
                      user={user}
                      onRetrySync={handleRetrySyncBeforeSwitch}
                      onCreateBackup={handleCreateBackupBeforeSwitch}
                      isSyncing={isSyncBusy}
                      isBackingUp={isBackupBusy}
                      compact
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowConfirmLogout(false)}
                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#172B4D] dark:text-[#EFF4FB] font-semibold text-xs cursor-pointer"
                  >
                    {p('Cancel', 'रद्द करें', 'रद्द करीं', 'रद्द करू', 'रद्द')}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLogout}
                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                  >
                    {p('Sign Out', 'लॉगआउट', 'लॉगआउट', 'लॉगआउट', 'लगआउट')}
                  </button>
                </div>
              </div>
            )}

            {/* Delete Account */}
            {!showConfirmDelete ? (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowConfirmDelete(true);
                  setDeleteError(null);
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50 py-2.5 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{p('Delete Account', 'खाता हमेशा के लिए हटाएं', 'खाता हमेशा खातिर हटाईं', 'खाता स्थायी रूप सँ हटाउ', 'खाता स्थायी रूपमा मेट्नुहोस्')}</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 space-y-2.5">
                <p className="text-xs font-bold text-red-900 dark:text-red-200">
                  {p(
                    'Permanently delete this account? This cannot be undone.',
                    'क्या आप अपना खाता स्थायी रूप से हटाना चाहते हैं? यह वापस नहीं आएगा।',
                    'का रउआ हमेशा खातिर खाता मिटावे के चाहत बानी?',
                    'की अहाँ खाता स्थायी रूप सँ मेटाबय चाहैत छी?',
                    'के तपाईं यो खाता स्थायी रूपमा मेट्न निश्चित हुनुहुन्छ?'
                  )}
                </p>

                {hasPasswordProvider && (
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder={p('Enter current password to confirm', 'पुष्टि के लिए पासवर्ड लिखें', 'पासवर्ड लिखीं', 'पुष्टि लेल पासवर्ड लिखू', 'पुष्टिका लागि पासवर्ड लेख्नुहोस्')}
                    className="w-full h-10 px-3 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-[#111B2E] text-xs text-[#172B4D] dark:text-[#EFF4FB] outline-none"
                  />
                )}

                {deleteError && <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">{deleteError}</p>}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowConfirmDelete(false);
                      setDeletePassword('');
                    }}
                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] text-[#172B4D] dark:text-[#EFF4FB] font-semibold text-xs cursor-pointer"
                  >
                    {p('Cancel', 'रद्द करें', 'रद्द करीं', 'रद्द करू', 'रद्द')}
                  </button>
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={handleConfirmDeleteAccount}
                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {deleteLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{p('Delete Permanently', 'स्थायी रूप से हटाएं', 'हमेशा खातिर हटाईं', 'स्थायी हटाउ', 'स्थायी मेट्नुहोस्')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
