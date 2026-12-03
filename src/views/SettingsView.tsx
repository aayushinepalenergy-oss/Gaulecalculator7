import React, { useEffect, useState } from 'react';
import {
  Check,
  ShieldCheck,
  Lock,
  KeyRound,
  Shield,
  Eye,
  EyeOff,
  Globe,
  Coins,
  Sun,
  Moon,
  Monitor,
  ChevronRight,
  Crown,
  Cloud,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Language, Currency, UserProfile, SyncStatusSummary } from '../types';
import { translations } from '../data/translations';
import { playTapSound, playSuccessSound } from '../utils/audio';
import { ownerSecurity } from '../utils/ownerSecurity';
import { isAdminAccessEnabledInCurrentPlatform } from '../utils/androidBridge';
import { SUPPORTED_LANGUAGES, localizeNumberString } from '../utils/universalTranslator';
import { pick5 } from '../utils/i18nHelper';
import { getStoredTheme, setStoredTheme, subscribeTheme, ThemeMode } from '../utils/theme';
import { syncEngine } from '../firebase/syncEngine';
import { cloudBackupManager } from '../utils/cloudBackupManager';
import { sanitizeUserFacingMessage } from '../utils/errorSystem';
import { getUserSyncPresentation } from '../utils/syncStatusLabels';
import { UninstallProtectionBanner } from '../components/UninstallProtectionBanner';
import { getRecycleBinItems, subscribeRecycleBin } from '../utils/recycleBinEngine';

interface SettingsViewProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  currency: Currency;
  onCurrencyChange: (curr: Currency) => void;
  user?: UserProfile | null;
  onOpenPrivacyModal?: () => void;
  onOpenSyncModal?: () => void;
  onOpenRecycleBin?: () => void;
  isSuperAdminUnlocked?: boolean;
  onOpenAdminPanel?: () => void;
  showToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  language,
  onLanguageChange,
  currency,
  onCurrencyChange,
  user,
  onOpenPrivacyModal,
  onOpenSyncModal,
  onOpenRecycleBin,
  isSuperAdminUnlocked,
  onOpenAdminPanel,
  showToast,
}) => {
  const t = translations[language];

  // Theme state
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme());
  useEffect(() => {
    return subscribeTheme((mode) => setThemeMode(mode));
  }, []);

  // Cloud Sync & Protection state
  const [syncSummary, setSyncSummary] = useState<SyncStatusSummary>(() =>
    syncEngine.getStatusSummary(user && !user.isGuest ? user.uid : null)
  );
  const [isSyncBusy, setIsSyncBusy] = useState(false);
  const [isBackupBusy, setIsBackupBusy] = useState(false);
  const [recycleCount, setRecycleCount] = useState<number>(() =>
    getRecycleBinItems({ uid: user?.uid }).length
  );

  useEffect(() => {
    const unsub = syncEngine.subscribeSummary((next) => setSyncSummary(next));
    const unsubBin = subscribeRecycleBin(() =>
      setRecycleCount(getRecycleBinItems({ uid: user?.uid }).length)
    );
    setRecycleCount(getRecycleBinItems({ uid: user?.uid }).length);
    return () => {
      unsub();
      unsubBin();
    };
  }, [user?.uid]);

  // Password / Security PIN States
  const [isPinConfigured, setIsPinConfigured] = useState(() => ownerSecurity.isPinSet());
  const [isPinActive, setIsPinActive] = useState(() => ownerSecurity.isPinEnabled());
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinErrorMessage, setPinErrorMessage] = useState('');
  const [showPasswordText, setShowPasswordText] = useState(false);
  const [isChangingPin, setIsChangingPin] = useState(false);

  const syncPresentation = getUserSyncPresentation(syncSummary, language);
  const visibleLanguages = SUPPORTED_LANGUAGES;

  const handleSaveNewPin = () => {
    if (newPinInput.length < 4) {
      setPinErrorMessage(
        pick5(language, {
          en: 'PIN must be at least 4 digits!',
          hi: 'पिन कम से कम ४ अंकों का होना चाहिए!',
          bho: 'पिन कम से कम ४ अंक के होखे के चाहीं!',
          mai: 'पिन कम सँ कम ४ अंकक होयबाक चाही!',
          ne: 'पिन कम्तीमा ४ अंकको हुनुपर्छ!',
        })
      );
      return;
    }
    if (newPinInput !== confirmPinInput) {
      setPinErrorMessage(
        pick5(language, {
          en: 'PINs do not match! Please enter the same PIN.',
          hi: 'दोनों पिन मेल नहीं खाते! कृपया एक जैसा पिन दर्ज करें।',
          bho: 'दूनो पिन नइखे मिलत! कृपया एके जइसन पिन डालीं।',
          mai: 'दूनू पिन नहि मिलल! कृपया एकहि पिन डालू।',
          ne: 'दुवै पिन मिलेनन्! कृपया एउटै पिन हाल्नुहोस्।',
        })
      );
      return;
    }

    if (isPinConfigured && !ownerSecurity.verifyPin(currentPinInput)) {
      setPinErrorMessage(
        pick5(language, {
          en: 'Current PIN is incorrect!',
          hi: 'वर्तमान पुराना पिन गलत है!',
          bho: 'अभी वाला पुरान पिन गलत बा!',
          mai: 'वर्तमान पुरान पिन गलत अछि!',
          ne: 'हालको पुरानो पिन मिलेन!',
        })
      );
      return;
    }

    playSuccessSound();
    ownerSecurity.setPin(newPinInput);
    setIsPinConfigured(true);
    setIsPinActive(true);
    setIsChangingPin(false);
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinErrorMessage('');
    showToast(
      pick5(language, {
        en: 'Owner Security PIN set successfully',
        hi: 'मालिक सुरक्षा पासवर्ड / पिन सुरक्षित हुआ',
        bho: 'मालिक सुरक्षा पिन सुरक्षित सेव हो गइल',
        mai: 'मालिक सुरक्षा पिन सुरक्षित भेल',
        ne: 'मालिक सुरक्षा पासवर्ड / पिन सुरक्षित भयो',
      })
    );
  };

  const handleTogglePinStatus = () => {
    if (isPinActive) {
      if (!currentPinInput) {
        setPinErrorMessage(
          pick5(language, {
            en: 'Enter current PIN to turn off security.',
            hi: 'पिन बंद करने के लिए वर्तमान पिन दर्ज करें।',
            bho: 'पिन बंद करे खातिर अभी वाला पिन लिखीं।',
            mai: 'पिन बंद करबाक लेल वर्तमान पिन लिखू।',
            ne: 'पिन बन्द गर्न हालको पिन लेख्नुहोस्।',
          })
        );
        return;
      }
      if (ownerSecurity.disablePin(currentPinInput)) {
        playSuccessSound();
        setIsPinActive(false);
        setCurrentPinInput('');
        setPinErrorMessage('');
        showToast(
          pick5(language, {
            en: 'Security PIN disabled.',
            hi: 'सुरक्षा पिन बंद किया गया।',
            bho: 'सुरक्षा पिन बंद क दिहल गइल।',
            mai: 'सुरक्षा पिन बंद कएल गेल।',
            ne: 'सुरक्षा पिन निष्कृय गरियो।',
          })
        );
      } else {
        const lock = ownerSecurity.getLockoutStatus();
        if (lock.locked) {
          setPinErrorMessage(`Too many attempts. Try again in ${lock.remainingSeconds}s.`);
          return;
        }
        setPinErrorMessage(
          pick5(language, {
            en: 'Incorrect PIN!',
            hi: 'गलत पिन!',
            bho: 'गलत पिन!',
            mai: 'गलत पिन!',
            ne: 'गलत पिन!',
          })
        );
      }
    } else {
      if (isPinConfigured && ownerSecurity.enableExistingPin()) {
        setIsPinActive(true);
        showToast(
          pick5(language, {
            en: 'Security PIN activated',
            hi: 'सुरक्षा पिन सक्रिय किया गया',
            bho: 'सुरक्षा पिन चालू हो गइल',
            mai: 'सुरक्षा पिन सक्रिय भेल',
            ne: 'सुरक्षा पिन सक्रिय गरियो',
          })
        );
      } else {
        setIsChangingPin(true);
      }
    }
  };

  return (
    <div className="space-y-4 pb-2 select-none">
      {/* Admin Control Panel (Visible ONLY when Admin role verified and not in Android APK) */}
      {isAdminAccessEnabledInCurrentPlatform() && isSuperAdminUnlocked && onOpenAdminPanel && (
        <button
          type="button"
          onClick={() => {
            playTapSound();
            onOpenAdminPanel();
          }}
          className="w-full neu-blue-panel rounded-2xl p-4 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">
                {pick5(language, {
                  en: 'Open Admin Control Panel',
                  hi: 'एडमिन कंट्रोल पैनल खोलें',
                  bho: 'एडमिन कंट्रोल पैनल खोलीं',
                  mai: 'एडमिन कंट्रोल पैनल खोलू',
                  ne: 'एडमिन कन्ट्रोल प्यानल खोल्नुहोस्',
                })}
              </p>
              <p className="text-[11px] text-[#DCE7FF] truncate">
                {pick5(language, {
                  en: 'Branding, Feature Controls, Security & Updates',
                  hi: 'ब्रांडिंग, फीचर नियंत्रण, सुरक्षा और अपडेट',
                  bho: 'ब्रांडिंग, फीचर नियंत्रण, सुरक्षा आ अपडेट',
                  mai: 'ब्रांडिंग, फीचर नियंत्रण, सुरक्षा आ अपडेट',
                  ne: 'ब्रान्डिङ, फिचर नियन्त्रण, सुरक्षा र अपडेट',
                })}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4.5 h-4.5 text-white shrink-0" />
        </button>
      )}

      {/* Recycle Bin (30-Day Recovery) Card */}
      {onOpenRecycleBin && (
        <button
          type="button"
          onClick={() => {
            playTapSound();
            onOpenRecycleBin();
          }}
          className="w-full p-4 rounded-2xl neu-card flex items-center justify-between gap-3 text-left cursor-pointer hover:brightness-[0.99] transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#18243A] dark:text-[#EFF4FB] truncate">
                {pick5(language, {
                  en: 'Recycle Bin',
                  hi: 'रीसायकल बिन',
                  bho: 'रीसायकल बिन',
                  mai: 'रीसायकल बिन',
                  ne: 'रिसाइकल बिन',
                })}
              </p>
              <p className="text-[11px] text-[#68758A] dark:text-[#94A3B8] truncate">
                {pick5(language, {
                  en: 'Recover deleted records within 30 days',
                  hi: '३० दिनों के भीतर हटाए गए रिकॉर्ड वापस लाएँ',
                  bho: '३० दिन के भीतर डिलीट रिकॉर्ड वापस लाईं',
                  mai: '३० दिनक भीतर हटाओल रिकॉर्ड वापस आनू',
                  ne: '३० दिनभित्र मेटाइएका रेकर्ड पुनर्स्थापित गर्नुहोस्',
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-extrabold tabular-nums px-2.5 py-1 rounded-xl neu-inset-sm text-rose-600 dark:text-rose-400">
              {localizeNumberString(recycleCount, language)}
            </span>
            <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8]" />
          </div>
        </button>
      )}

      {/* Google Account Backup & Automatic Data Sync Card */}
      <div className="p-4 rounded-2xl neu-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
            <span>
              {pick5(language, {
                en: 'Google Account Backup & Sync',
                hi: 'Google Account बैकअप और सिंक',
                bho: 'Google Account बैकअप आ सिंक',
                mai: 'Google Account बैकअप आ सिंक',
                ne: 'Google Account ब्याकअप र सिङ्क',
              })}
            </span>
          </span>
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-[#EFF4FF] dark:bg-[#162B52] text-[#155EEF] dark:text-[#93C5FD] truncate max-w-[165px]">
            {syncPresentation.badgeLabel}
          </span>
        </div>

        <p className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] leading-snug">
          {syncPresentation.statusMessage}
          {syncPresentation.detailMessage ? ` • ${syncPresentation.detailMessage}` : ''}
        </p>

        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl neu-inset-sm text-[11px] tabular-nums text-center">
          <div>
            <span className="block text-[10px] text-[#68758A] dark:text-[#94A3B8]">
              {pick5(language, { en: 'Waiting', hi: 'बाकी', bho: 'बाकी', mai: 'बाकी', ne: 'बाँकी' })}
            </span>
            <strong className="text-[#18243A] dark:text-[#EFF4FB]">
              {syncSummary.pending + syncSummary.failed}
            </strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#68758A] dark:text-[#94A3B8]">
              {pick5(language, { en: 'Synced', hi: 'सिंक हुए', bho: 'सिंक भइल', mai: 'सिंक भेल', ne: 'सिङ्क भएका' })}
            </span>
            <strong className="text-emerald-700 dark:text-emerald-300">{syncSummary.synced}</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#68758A] dark:text-[#94A3B8]">
              {pick5(language, { en: 'Backup', hi: 'बैकअप', bho: 'बैकअप', mai: 'बैकअप', ne: 'ब्याकअप' })}
            </span>
            <strong
              className={
                syncPresentation.pendingTotal > 0
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }
            >
              {syncPresentation.pendingTotal > 0
                ? pick5(language, { en: 'Needed', hi: 'आवश्यक', bho: 'जरूरी', mai: 'आवश्यक', ne: 'आवश्यक' })
                : pick5(language, { en: 'Ready', hi: 'तैयार', bho: 'तैयार', mai: 'तैयार', ne: 'तयार' })}
            </strong>
          </div>
        </div>

        {user && !user.isGuest && (
          <UninstallProtectionBanner
            summary={syncSummary}
            language={language}
            user={user}
            onRetrySync={async () => {
              if (isSyncBusy || !syncSummary.isOnline) return;
              setIsSyncBusy(true);
              try {
                await syncEngine.flushPendingQueue(user.uid);
                const latest = syncEngine.getStatusSummary(user.uid);
                showToast(
                  latest.failed > 0
                    ? pick5(language, {
                        en: 'Sync did not complete, retrying automatically.',
                        hi: 'सिंक पूरा नहीं हुआ, दोबारा प्रयास जारी है',
                        bho: 'सिंक पूरा नइखे भइल, दोबारा कोशिश जारी बा',
                        mai: 'सिंक पूरा नहि भेल, दोबारा प्रयास जारी अछि',
                        ne: 'सिङ्क पूरा भएन, पुनः प्रयास जारी छ',
                      })
                    : pick5(language, {
                        en: 'Your data is synced with your Google Account.',
                        hi: 'आपका डेटा सिंक हो गया है',
                        bho: 'राउर डेटा सिंक हो गइल बा',
                        mai: 'अहाँक डेटा सिंक भऽ गेल अछि',
                        ne: 'तपाईंको डेटा सिङ्क भएको छ',
                      })
                );
              } catch (err: any) {
                showToast(sanitizeUserFacingMessage(err, 'cloud_sync', language));
              } finally {
                setIsSyncBusy(false);
              }
            }}
            onCreateBackup={async () => {
              if (isBackupBusy) return;
              setIsBackupBusy(true);
              try {
                await cloudBackupManager.exportEncryptedPendingBackup(user.uid);
                showToast(
                  pick5(language, {
                    en: 'Google Account Backup saved safely.',
                    hi: 'सुरक्षित रूप से सेव हो गया',
                    bho: 'सुरक्षित रूप से सेव हो गइल',
                    mai: 'सुरक्षित रूप सँ सेव भऽ गेल',
                    ne: 'सुरक्षित रूपमा सेभ भयो',
                  })
                );
              } catch (err: any) {
                showToast(sanitizeUserFacingMessage(err, 'backup_export', language));
              } finally {
                setIsBackupBusy(false);
              }
            }}
            isSyncing={isSyncBusy}
            isBackingUp={isBackupBusy}
            compact
            showEvenWhenSynced={false}
          />
        )}

        {onOpenSyncModal && (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onOpenSyncModal();
            }}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl neu-btn-blue text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {pick5(language, {
                en: 'Open Google Account Sync & Backup',
                hi: 'Google Account सिंक और बैकअप खोलें',
                bho: 'Google Account सिंक आ बैकअप खोलीं',
                mai: 'Google Account सिंक आ बैकअप खोलू',
                ne: 'Google Account सिङ्क र ब्याकअप खोल्नुहोस्',
              })}
            </span>
          </button>
        )}
      </div>

      {/* Appearance (Light / Dark / System Theme) */}
      <div className="p-4 rounded-2xl neu-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] flex items-center gap-2">
            {themeMode === 'dark' ? (
              <Moon className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
            ) : (
              <Sun className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
            )}
            <span>
              {pick5(language, {
                en: 'Display Theme',
                hi: 'डिस्प्ले थीम (लाइट / डार्क)',
                bho: 'डिस्प्ले थीम (लाइट / डार्क)',
                mai: 'डिस्प्ले थीम (लाइट / डार्क)',
                ne: 'डिस्प्ले थिम (लाइट / डार्क)',
              })}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          {[
            {
              id: 'light' as ThemeMode,
              icon: Sun,
              label: pick5(language, { en: 'Light', hi: 'लाइट', bho: 'लाइट', mai: 'लाइट', ne: 'लाइट' }),
            },
            {
              id: 'dark' as ThemeMode,
              icon: Moon,
              label: pick5(language, { en: 'Dark', hi: 'डार्क', bho: 'डार्क', mai: 'डार्क', ne: 'डार्क' }),
            },
            {
              id: 'system' as ThemeMode,
              icon: Monitor,
              label: pick5(language, { en: 'System', hi: 'सिस्टम', bho: 'सिस्टम', mai: 'सिस्टम', ne: 'सिस्टम' }),
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setStoredTheme(opt.id);
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 font-bold cursor-pointer ${
                  active
                    ? 'neu-btn-blue text-white'
                    : 'neu-btn text-[#68758A] dark:text-[#94A3B8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Owner Security PIN Card */}
      <div className="p-4 rounded-2xl neu-card space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
            <span>
              {pick5(language, {
                en: 'Owner Security PIN / Password',
                hi: 'मालिक सुरक्षा पासवर्ड / पिन',
                bho: 'मालिक सुरक्षा पासवर्ड / पिन',
                mai: 'मालिक सुरक्षा पासवर्ड / पिन',
                ne: 'मालिक सुरक्षा पासवर्ड / पिन',
              })}
            </span>
          </span>
          <span
            className={`text-[11px] font-bold flex items-center gap-1 ${
              isPinActive
                ? 'text-[#027A48] dark:text-[#4ADE80]'
                : 'text-[#68758A] dark:text-[#94A3B8]'
            }`}
          >
            {isPinActive && <Lock className="w-3 h-3" />}
            <span>
              {isPinActive
                ? pick5(language, {
                    en: 'Active (ON)',
                    hi: 'सक्रिय (ON)',
                    bho: 'चालू (ON)',
                    mai: 'सक्रिय (ON)',
                    ne: 'सक्रिय (ON)',
                  })
                : pick5(language, {
                    en: 'Off (OFF)',
                    hi: 'बंद (OFF)',
                    bho: 'बंद (OFF)',
                    mai: 'बंद (OFF)',
                    ne: 'बन्द (OFF)',
                  })}
            </span>
          </span>
        </div>

        <p className="text-[11px] text-[#68758A] dark:text-[#94A3B8] leading-relaxed">
          {pick5(language, {
            en: 'Protects customer accounts and milk ledger records from unauthorized deletion by staff or third parties.',
            hi: 'यह पासवर्ड ग्राहक के खाते, पुराने दूध रिकॉर्ड या बहीखाता को डिलीट होने से बचाता है। स्टाफ या हेल्पर आपकी अनुमति के बिना हिसाब नहीं मिटा सकेंगे।',
            bho: 'ई पासवर्ड ग्राहक के खाता, पुरान दूध रिकॉर्ड भा बहीखाता के मिटावे से बचावेला। राउर इजाजत बिना केहू हिसाब ना मिटा पाई।',
            mai: 'ई पासवर्ड ग्राहकक खाता, पुरान दूध रिकॉर्ड वा बहीखाता केँ मेटाबय सँ बचाबैत अछि। अहाँक अनुमति बिना कोनो व्यक्ति हिसाब नहि मेटा सकैत अछि।',
            ne: 'यस पासवर्डले ग्राहकको खाता, पुराना दूध रेकर्ड वा बहीखाता मेटाउनबाट जोगाउँछ। स्टाफ वा सहयोगीले तपाईंको अनुमति बिना हिसाब मेट्न सक्ने छैनन्।',
          })}
        </p>

        {!isPinConfigured || isChangingPin ? (
          <div className="p-3.5 rounded-2xl neu-inset space-y-3">
            <h4 className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#2455C5] dark:text-[#7BA5FF]" />
              <span>
                {isPinConfigured
                  ? pick5(language, {
                      en: 'Change Password / PIN',
                      hi: 'पासवर्ड / पिन बदलें',
                      bho: 'पासवर्ड / पिन बदलीं',
                      mai: 'पासवर्ड / पिन बदलू',
                      ne: 'पासवर्ड / पिन परिवर्तन गर्नुहोस्',
                    })
                  : pick5(language, {
                      en: 'Create New Password / PIN',
                      hi: 'नया पासवर्ड / पिन बनाएं',
                      bho: 'नया पासवर्ड / पिन बनाईं',
                      mai: 'नव पासवर्ड / पिन बनाउ',
                      ne: 'नयाँ पासवर्ड / पिन बनाउनुहोस्',
                    })}
              </span>
            </h4>

            {isPinConfigured && (
              <div>
                <label className="text-[11px] font-semibold text-[#68758A] dark:text-[#94A3B8] block mb-1">
                  {pick5(language, {
                    en: 'Current Old PIN:',
                    hi: 'वर्तमान पुराना पिन:',
                    bho: 'अभी वाला पुरान पिन:',
                    mai: 'वर्तमान पुरान पिन:',
                    ne: 'हालको पुरानो पिन:',
                  })}
                </label>
                <input
                  type={showPasswordText ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={pick5(language, {
                    en: 'Old PIN',
                    hi: 'पुराना पिन',
                    bho: 'पुरान पिन',
                    mai: 'पुरान पिन',
                    ne: 'पुरानो पिन',
                  })}
                  className="w-full min-h-[44px] py-2 px-3.5 rounded-xl neu-inset-sm text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] tabular-nums outline-none focus:ring-2 focus:ring-[#2455C5]/25"
                />
              </div>
            )}

            <div>
              <label className="text-[11px] font-semibold text-[#68758A] dark:text-[#94A3B8] block mb-1">
                {pick5(language, {
                  en: 'New 4 or 6 digit PIN:',
                  hi: 'नया ४ या ६ अंकों का पिन:',
                  bho: 'नया ४ भा ६ अंक के पिन:',
                  mai: 'नव ४ वा ६ अंकक पिन:',
                  ne: 'नयाँ ४ वा ६ अंकको पिन:',
                })}
              </label>
              <div className="relative">
                <input
                  type={showPasswordText ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full min-h-[44px] py-2 pl-3.5 pr-11 rounded-xl neu-inset-sm text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] tabular-nums outline-none focus:ring-2 focus:ring-[#2455C5]/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswordText(!showPasswordText)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg neu-btn flex items-center justify-center text-[#68758A] hover:text-[#18243A] dark:hover:text-white cursor-pointer"
                  aria-label="Toggle PIN visibility"
                >
                  {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-[#68758A] dark:text-[#94A3B8] block mb-1">
                {pick5(language, {
                  en: 'Confirm New PIN:',
                  hi: 'नया पिन दोबारा पुष्टि करें:',
                  bho: 'नया पिन फेर से लिखीं:',
                  mai: 'नव पिन पुनः पुष्टि करू:',
                  ne: 'नयाँ पिन पुनः पुष्टि गर्नुहोस्:',
                })}
              </label>
              <input
                type={showPasswordText ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder={pick5(language, {
                  en: 'Re-enter PIN',
                  hi: 'पिन दोबारा लिखें',
                  bho: 'पिन फेर से लिखीं',
                  mai: 'पिन फेर सँ लिखू',
                  ne: 'पिन दोहोर्याउनुहोस्',
                })}
                className="w-full min-h-[44px] py-2 px-3.5 rounded-xl neu-inset-sm text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] tabular-nums outline-none focus:ring-2 focus:ring-[#2455C5]/25"
              />
            </div>

            {pinErrorMessage && (
              <p className="text-[11px] font-bold text-red-700 dark:text-red-400">{pinErrorMessage}</p>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              {isPinConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setIsChangingPin(false);
                    setPinErrorMessage('');
                  }}
                  className="w-1/3 min-h-[44px] py-2 rounded-xl neu-btn text-xs font-bold cursor-pointer"
                >
                  {pick5(language, {
                    en: 'Cancel',
                    hi: 'रद्द',
                    bho: 'रद्द करीं',
                    mai: 'रद्द करू',
                    ne: 'रद्द',
                  })}
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveNewPin}
                className="flex-1 min-h-[44px] py-2 rounded-xl neu-btn-blue text-xs font-bold cursor-pointer"
              >
                {pick5(language, {
                  en: 'Save PIN',
                  hi: 'पिन सेव करें',
                  bho: 'पिन सेव करीं',
                  mai: 'पिन सुरक्षित करू',
                  ne: 'पिन सुरक्षित गर्नुहोस्',
                })}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-2xl neu-inset-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl neu-card-sm text-[#2455C5] dark:text-[#7BA5FF] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] block truncate">
                    {pick5(language, {
                      en: 'Owner Security PIN is Set',
                      hi: 'मालिक सुरक्षा पिन सेट है',
                      bho: 'मालिक सुरक्षा पिन सेट बा',
                      mai: 'मालिक सुरक्षा पिन सेट अछि',
                      ne: 'मालिक सुरक्षा पिन सेट छ',
                    })}
                  </span>
                  <span className="text-[11px] text-[#68758A] dark:text-[#94A3B8] block truncate">
                    {isPinActive
                      ? pick5(language, {
                          en: 'PIN required before deleting records',
                          hi: 'डिलीट करने पर पिन मांगा जाएगा',
                          bho: 'डिलीट करे खातिर पिन पूछल जाई',
                          mai: 'डिलीट करबाक लेल पिन पूछल जायत',
                          ne: 'डिलिट वा मेटाउने कार्यमा पिन सोधिनेछ',
                        })
                      : pick5(language, {
                          en: 'Security lock is currently off',
                          hi: 'वर्तमान में सुरक्षा बंद है',
                          bho: 'अभी सुरक्षा बंद बा',
                          mai: 'वर्तमान मे सुरक्षा बंद अछि',
                          ne: 'हाल सुरक्षा बन्द गरिएको छ',
                        })}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setIsChangingPin(true);
                  setPinErrorMessage('');
                  setCurrentPinInput('');
                  setNewPinInput('');
                  setConfirmPinInput('');
                }}
                className="min-h-[38px] py-1.5 px-3 rounded-xl neu-btn text-[#18243A] dark:text-[#EFF4FB] text-[11px] font-bold cursor-pointer shrink-0 ml-2"
              >
                {pick5(language, {
                  en: 'Change PIN',
                  hi: 'पिन बदलें',
                  bho: 'पिन बदलीं',
                  mai: 'पिन बदलू',
                  ne: 'पिन बदल्नुहोस्',
                })}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isPinActive && (
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={pick5(language, {
                    en: 'Enter current PIN to turn off',
                    hi: 'पिन बंद करने के लिए वर्तमान पिन लिखें',
                    bho: 'पिन बंद करे खातिर अभी वाला पिन लिखीं',
                    mai: 'पिन बंद करबाक लेल वर्तमान पिन लिखू',
                    ne: 'पिन बन्द गर्न हालको पिन लेख्नुहोस्',
                  })}
                  className="flex-1 min-w-[150px] min-h-[42px] py-2 px-3.5 rounded-xl neu-inset-sm text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] tabular-nums outline-none focus:ring-2 focus:ring-[#2455C5]/25"
                />
              )}

              <button
                type="button"
                onClick={handleTogglePinStatus}
                className={`min-h-[42px] py-2 px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  isPinActive
                    ? 'neu-btn text-red-700 dark:text-red-400'
                    : 'neu-btn-blue text-white'
                }`}
              >
                {isPinActive
                  ? pick5(language, {
                      en: 'Turn OFF PIN',
                      hi: 'पिन बंद करें',
                      bho: 'पिन बंद करीं',
                      mai: 'पिन बंद करू',
                      ne: 'पिन बन्द गर्नुहोस्',
                    })
                  : pick5(language, {
                      en: 'Turn ON PIN',
                      hi: 'पिन चालू करें (ON)',
                      bho: 'पिन चालू करीं (ON)',
                      mai: 'पिन चालू करू (ON)',
                      ne: 'पिन सक्रिय गर्नुहोस् (ON)',
                    })}
              </button>
            </div>

            {pinErrorMessage && (
              <p className="text-[11px] font-bold text-red-700 dark:text-red-400">{pinErrorMessage}</p>
            )}
          </div>
        )}
      </div>

      {/* App Language Card */}
      <div className="p-4 rounded-2xl neu-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
            <span>{t.appLanguage}</span>
          </span>
          <span className="text-[11px] font-bold text-[#68758A] dark:text-[#94A3B8] tabular-nums">
            {localizeNumberString(visibleLanguages.length, language)}{' '}
            {pick5(language, {
              en: 'Languages',
              hi: 'भाषाएं',
              bho: 'भाषा',
              mai: 'भाषा',
              ne: 'भाषा',
            })}
          </span>
        </div>

        <p className="text-[11px] text-[#68758A] dark:text-[#94A3B8] leading-snug">
          {pick5(language, {
            en: 'Changes the entire app & displays your saved data in the selected language (stored records stay safe).',
            hi: 'भाषा बदलने पर पूरा ऐप और आपका सेव किया हुआ डेटा भी चुनी गई भाषा में दिखेगा।',
            bho: 'भाषा बदलला पर पूरा ऐप आ राउर सेव डेटा भी चुनल भाषा में देखाई।',
            mai: 'भाषा बदलला पर पूरा ऐप आ अहाँक सुरक्षित डेटा सेहो चुनल भाषा मे देखायत।',
            ne: 'भाषा परिवर्तन गर्दा पूरा एप र तपाईंको सेभ गरिएको डेटा पनि छानिएको भाषामा देखिनेछ।',
          })}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs" data-no-translate="true">
          {visibleLanguages.map((opt) => {
            const isSelected = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  playTapSound();
                  onLanguageChange(opt.code);
                }}
                className={`min-h-[54px] p-3 rounded-2xl text-left flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'neu-btn-blue text-white'
                    : 'neu-btn text-[#18243A] dark:text-[#EFF4FB]'
                }`}
              >
                <div className="min-w-0">
                  <p className={`font-bold text-xs truncate ${isSelected ? 'text-white' : 'text-[#18243A] dark:text-[#EFF4FB]'}`}>
                    {opt.flag} {opt.nativeName}
                  </p>
                  <p className={`text-[10px] truncate ${isSelected ? 'text-white/80' : 'text-[#68758A] dark:text-[#94A3B8]'}`}>
                    {opt.englishName}
                  </p>
                </div>
                {isSelected && <Check className="w-4 h-4 text-white stroke-[2.5] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Select Currency Card */}
      <div className="p-4 rounded-2xl neu-card space-y-3">
        <span className="text-xs font-bold text-[#18243A] dark:text-[#EFF4FB] flex items-center gap-2">
          <Coins className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
          <span>{t.selectCurrency}</span>
        </span>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onCurrencyChange('NPR');
            }}
            className={`min-h-[56px] p-3.5 rounded-2xl text-left flex items-center justify-between cursor-pointer ${
              currency === 'NPR'
                ? 'neu-btn-blue text-white'
                : 'neu-btn text-[#18243A] dark:text-[#EFF4FB]'
            }`}
          >
            <div className="min-w-0">
              <p className={`font-bold text-sm ${currency === 'NPR' ? 'text-white' : 'text-[#18243A] dark:text-[#EFF4FB]'}`}>🇳🇵 रु NPR</p>
              <p className={`text-[10px] truncate ${currency === 'NPR' ? 'text-white/80' : 'text-[#68758A] dark:text-[#94A3B8]'}`}>
                {pick5(language, {
                  en: 'Nepalese Rupee',
                  hi: 'नेपाली रुपया',
                  bho: 'नेपाली रुपिया',
                  mai: 'नेपाली रूपैया',
                  ne: 'नेपाली रुपैयाँ',
                })}
              </p>
            </div>
            {currency === 'NPR' && <Check className="w-4 h-4 text-white stroke-[2.5] shrink-0" />}
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              onCurrencyChange('INR');
            }}
            className={`min-h-[56px] p-3.5 rounded-2xl text-left flex items-center justify-between cursor-pointer ${
              currency === 'INR'
                ? 'neu-btn-blue text-white'
                : 'neu-btn text-[#18243A] dark:text-[#EFF4FB]'
            }`}
          >
            <div className="min-w-0">
              <p className={`font-bold text-sm ${currency === 'INR' ? 'text-white' : 'text-[#18243A] dark:text-[#EFF4FB]'}`}>🇮🇳 ₹ INR</p>
              <p className={`text-[10px] truncate ${currency === 'INR' ? 'text-white/80' : 'text-[#68758A] dark:text-[#94A3B8]'}`}>
                {pick5(language, {
                  en: 'Indian Rupee',
                  hi: 'भारतीय रुपया',
                  bho: 'भारतीय रुपिया',
                  mai: 'भारतीय रूपैया',
                  ne: 'भारतीय रुपया',
                })}
              </p>
            </div>
            {currency === 'INR' && <Check className="w-4 h-4 text-white stroke-[2.5] shrink-0" />}
          </button>
        </div>
      </div>

      {/* Privacy Policy Link */}
      {onOpenPrivacyModal && (
        <button
          type="button"
          onClick={() => {
            playTapSound();
            onOpenPrivacyModal();
          }}
          className="w-full min-h-[52px] p-4 rounded-2xl neu-pressable flex items-center justify-between text-[#18243A] dark:text-[#EFF4FB] font-bold text-xs cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#2455C5] dark:text-[#7BA5FF]" />
            <span>
              {pick5(language, {
                en: 'Privacy Policy',
                hi: 'गोपनीयता नीति',
                bho: 'गोपनीयता नीति',
                mai: 'गोपनीयता नीति',
                ne: 'गोपनीयता नीति',
              })}
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8]" />
        </button>
      )}
    </div>
  );
};
