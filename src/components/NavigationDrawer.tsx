import React, { useEffect, useState } from 'react';
import {
  X,
  Home,
  LayoutGrid,
  BookOpen,
  Clock,
  Settings,
  ShieldCheck,
  Globe,
  Coins,
  ChevronRight,
  Crown,
  Sun,
  Moon,
  Monitor,
  Trash2,
  UserCircle2,
  LogIn,
} from 'lucide-react';
import { Language, Currency, UserProfile, UserRole } from '../types';
import { ALL_CALCULATORS } from '../data/calculatorList';
import { playTapSound } from '../utils/audio';
import { SUPPORTED_LANGUAGES, localizeNumberString } from '../utils/universalTranslator';
import { pick5 } from '../utils/i18nHelper';
import { getStoredTheme, setStoredTheme, subscribeTheme, ThemeMode } from '../utils/theme';
import { superAdminAuth } from '../utils/superAdminAuth';
import { isAdminAccessEnabledInCurrentPlatform } from '../utils/androidBridge';
import { appConfigManager, DEFAULT_APP_LOGO } from '../utils/appConfigManager';
import { getRecycleBinItems, subscribeRecycleBin } from '../utils/recycleBinEngine';

interface NavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentView: string;
  onNavigate: (view: string) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  currency: Currency;
  onCurrencyChange: (curr: Currency) => void;
  user?: UserProfile | null;
  userRole?: UserRole;
  isUnlocked?: boolean;
  onOpenProfileModal?: () => void;
  onOpenLoginModal?: () => void;
  onOpenPrivacyModal?: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  isOpen,
  onClose,
  currentView,
  onNavigate,
  language,
  onLanguageChange,
  currency,
  onCurrencyChange,
  user,
  onOpenProfileModal,
  onOpenLoginModal,
  onOpenPrivacyModal,
  userRole,
  isUnlocked,
}) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme());
  const [recycleCount, setRecycleCount] = useState<number>(() => getRecycleBinItems().length);
  const branding = appConfigManager.getBranding();
  const isUnlockedSuperAdmin =
    isAdminAccessEnabledInCurrentPlatform() &&
    (isUnlocked ?? (userRole === 'super_admin' && superAdminAuth.isSessionValid()));

  useEffect(() => {
    const unsubTheme = subscribeTheme((mode) => setThemeMode(mode));
    const unsubBin = subscribeRecycleBin(() => setRecycleCount(getRecycleBinItems().length));
    setRecycleCount(getRecycleBinItems().length);
    return () => {
      unsubTheme();
      unsubBin();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleNav = (view: string) => {
    playTapSound();
    onNavigate(view);
    onClose();
  };

  const navLinkClass = (active: boolean) =>
    `w-full min-h-[46px] flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
      active
        ? 'neu-inset text-[#2455C5] dark:text-[#7BA5FF]'
        : 'neu-btn text-[#18243A] dark:text-[#EFF4FB]'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#18243A]/45 backdrop-blur-xs transition-opacity"
        onClick={() => {
          playTapSound();
          onClose();
        }}
      />

      {/* Drawer Panel */}
      <div className="relative w-[84vw] max-w-xs bg-[#EAF0F8] dark:bg-[#151E2E] h-[100dvh] max-h-[100dvh] shadow-2xl flex flex-col z-10 p-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pl-[calc(0.75rem+env(safe-area-inset-left,0px))] gap-2.5 overflow-hidden">
        {/* Drawer Header */}
        <div className="neu-blue-panel rounded-2xl p-3.5 sm:p-4 select-none relative shrink-0">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white transition-all cursor-pointer"
            aria-label="Close Drawer"
          >
            <X className="w-4.5 h-4.5" />
          </button>

          <div className="flex items-center gap-3 pr-10">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/20 border border-white/30 overflow-hidden shrink-0">
              <img
                src={branding.logoUrl || DEFAULT_APP_LOGO}
                alt="Ghaule"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base tracking-tight leading-tight truncate text-white">
                {branding.appTitle ||
                  pick5(language, {
                    en: 'GAULE CALCULATOR',
                    hi: 'गाउले कैलकुलेटर',
                    bho: 'गाउले कैलकुलेटर',
                    mai: 'गाउले कैलकुलेटर',
                    ne: 'गाउले क्याल्कुलेटर',
                  })}
              </h3>
              <p className="text-[11px] text-[#DCE7FF] font-medium truncate">
                {branding.appSubtitle ||
                  pick5(language, {
                    en: 'Offline Nepal Business Hub',
                    hi: 'ऑफलाइन नेपाल बिजनेस हब',
                    bho: 'ऑफलाइन नेपाल बिजनेस हब',
                    mai: 'ऑफलाइन नेपाल बिजनेस हब',
                    ne: 'अफलाइन नेपाली हिसाब किताब',
                  })}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Navigation Links + Preferences (ensures full access on landscape & small displays) */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 px-0.5 py-1">
          {isUnlockedSuperAdmin && (
            <button
              type="button"
              onClick={() => handleNav('admin_panel')}
              className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-bold neu-blue-panel text-white cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Crown className="w-4.5 h-4.5 text-amber-300" />
                <span>Admin Panel (Control Center)</span>
              </span>
              <span className="text-[10px] bg-white/20 text-white font-bold px-2 py-0.5 rounded-lg">
                OPEN
              </span>
            </button>
          )}

          <button type="button" onClick={() => handleNav('home')} className={navLinkClass(currentView === 'home')}>
            <span className="flex items-center gap-3 min-w-0">
              <Home className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
              <span className="truncate">
                {pick5(language, {
                  en: 'Home',
                  hi: 'होम',
                  bho: 'होम',
                  mai: 'होम',
                  ne: 'गृहपृष्ठ',
                })}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
          </button>

          <button type="button" onClick={() => handleNav('tools')} className={navLinkClass(currentView === 'tools')}>
            <span className="flex items-center gap-3 min-w-0">
              <LayoutGrid className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
              <span className="truncate">
                {pick5(language, {
                  en: 'All Calculators',
                  hi: 'सभी कैलकुलेटर',
                  bho: 'सभे कैलकुलेटर',
                  mai: 'सभ कैलकुलेटर',
                  ne: 'सबै क्याल्कुलेटर',
                })}
              </span>
            </span>
            <span className="text-[11px] tabular-nums neu-inset-sm text-[#2455C5] dark:text-[#7BA5FF] font-extrabold px-2 py-0.5 rounded-lg shrink-0">
              {localizeNumberString(ALL_CALCULATORS.length, language)}
            </span>
          </button>

          <button type="button" onClick={() => handleNav('notebook')} className={navLinkClass(currentView === 'notebook')}>
            <span className="flex items-center gap-3 min-w-0">
              <BookOpen className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
              <span className="truncate">
                {pick5(language, {
                  en: '3 Notebooks',
                  hi: '३ नोटबुक खाता',
                  bho: '३ खाता किताब',
                  mai: '३ खाता पोथी',
                  ne: '३ खाता नोटबुक',
                })}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
          </button>

          <button type="button" onClick={() => handleNav('history')} className={navLinkClass(currentView === 'history')}>
            <span className="flex items-center gap-3 min-w-0">
              <Clock className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
              <span className="truncate">
                {pick5(language, {
                  en: 'Calculation History',
                  hi: 'हिसाब इतिहास',
                  bho: 'हिसाब के इतिहास',
                  mai: 'हिसाब केर इतिहास',
                  ne: 'हिसाब इतिहास',
                })}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
          </button>

          <button type="button" onClick={() => handleNav('recycle_bin')} className={navLinkClass(currentView === 'recycle_bin')}>
            <span className="flex items-center gap-3 min-w-0">
              <Trash2 className="w-4.5 h-4.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="truncate">
                {pick5(language, {
                  en: 'Recycle Bin',
                  hi: 'रीसायकल बिन',
                  bho: 'रीसायकल बिन',
                  mai: 'रीसायकल बिन',
                  ne: 'रिसाइकल बिन',
                })}
              </span>
            </span>
            {recycleCount > 0 ? (
              <span className="text-[11px] tabular-nums bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-extrabold px-2 py-0.5 rounded-lg shrink-0">
                {localizeNumberString(recycleCount, language)}
              </span>
            ) : (
              <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
            )}
          </button>

          <button type="button" onClick={() => handleNav('settings')} className={navLinkClass(currentView === 'settings')}>
            <span className="flex items-center gap-3 min-w-0">
              <Settings className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
              <span className="truncate">
                {pick5(language, {
                  en: 'Settings & Backup',
                  hi: 'सेटिंग्स और बैकअप',
                  bho: 'सेटिंग्स आ बैकअप',
                  mai: 'सेटिंग्स आ बैकअप',
                  ne: 'सेटिङ्स र ब्याकअप',
                })}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
          </button>

          {onOpenPrivacyModal && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onOpenPrivacyModal();
                onClose();
              }}
              className={navLinkClass(false)}
            >
              <span className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
                <span className="truncate">
                  {pick5(language, {
                    en: 'Privacy Policy',
                    hi: 'गोपनीयता नीति',
                    bho: 'गोपनीयता नीति',
                    mai: 'गोपनीयता नीति',
                    ne: 'गोपनीयता नीति',
                  })}
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
            </button>
          )}

          {/* Account Quick Link */}
          {(onOpenProfileModal || onOpenLoginModal) && (
            <div className="pt-2 border-t border-[var(--neu-border-subtle)] space-y-2">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  if (user && !user.isGuest && onOpenProfileModal) {
                    onOpenProfileModal();
                  } else if (onOpenLoginModal) {
                    onOpenLoginModal();
                  } else if (onOpenProfileModal) {
                    onOpenProfileModal();
                  }
                  onClose();
                }}
                className={navLinkClass(false)}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {user && !user.isGuest ? (
                    <UserCircle2 className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
                  ) : (
                    <LogIn className="w-4.5 h-4.5 text-[#2455C5] dark:text-[#7BA5FF] shrink-0" />
                  )}
                  <span className="truncate">
                    {user && !user.isGuest
                      ? user.name || user.email || pick5(language, { en: 'My Profile', hi: 'मेरा प्रोफ़ाइल', bho: 'हमार प्रोफाइल', mai: 'हमर प्रोफाइल', ne: 'मेरो प्रोफाइल' })
                      : pick5(language, { en: 'Sign In / Profile', hi: 'साइन इन / खाता', bho: 'साइन इन / खाता', mai: 'साइन इन / खाता', ne: 'साइन इन / खाता' })}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#68758A] dark:text-[#94A3B8] shrink-0" />
              </button>
            </div>
          )}

          {/* Drawer Preferences Card (Theme, Language, Currency) */}
          <div className="neu-card rounded-2xl p-3 space-y-2.5 mt-2">
            {/* Theme Switcher */}
            <div className="space-y-1.5 text-xs">
              <span className="font-bold text-[#68758A] dark:text-[#94A3B8] flex items-center gap-1.5">
                {themeMode === 'dark' ? <Moon className="w-3.5 h-3.5 text-[#2455C5]" /> : <Sun className="w-3.5 h-3.5 text-[#2455C5]" />}
                <span>
                  {pick5(language, {
                    en: 'Theme:',
                    hi: 'थीम:',
                    bho: 'थीम:',
                    mai: 'थीम:',
                    ne: 'थिम:',
                  })}
                </span>
              </span>
              <div className="grid grid-cols-3 neu-inset-sm p-1 rounded-xl text-[11px] font-bold gap-1">
                {[
                  { id: 'light' as ThemeMode, icon: Sun, label: 'Light' },
                  { id: 'dark' as ThemeMode, icon: Moon, label: 'Dark' },
                  { id: 'system' as ThemeMode, icon: Monitor, label: 'Auto' },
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
                      className={`px-1.5 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                        active
                          ? 'neu-btn-blue text-white'
                          : 'text-[#68758A] dark:text-[#94A3B8]'
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Language Selector */}
            <div className="space-y-1.5 text-xs">
              <span className="font-bold text-[#68758A] dark:text-[#94A3B8] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#2455C5] dark:text-[#7BA5FF]" />
                <span>
                  {pick5(language, {
                    en: 'Language:',
                    hi: 'भाषा:',
                    bho: 'भाषा:',
                    mai: 'भाषा:',
                    ne: 'भाषा:',
                  })}
                </span>
              </span>
              <div className="flex flex-wrap gap-1.5 neu-inset-sm p-1.5 rounded-xl text-[11px] font-bold" data-no-translate="true">
                {SUPPORTED_LANGUAGES.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      playTapSound();
                      onLanguageChange(opt.code);
                    }}
                    className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                      language === opt.code
                        ? 'neu-btn-blue text-white'
                        : 'text-[#68758A] dark:text-[#94A3B8] hover:text-[#18243A]'
                    }`}
                  >
                    {opt.nativeName}
                  </button>
                ))}
              </div>
            </div>

            {/* Currency Selector */}
            <div className="flex flex-wrap items-center justify-between text-xs gap-2">
              <span className="font-bold text-[#68758A] dark:text-[#94A3B8] flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#2455C5] dark:text-[#7BA5FF]" />
                <span>
                  {pick5(language, {
                    en: 'Currency:',
                    hi: 'मुद्रा:',
                    bho: 'रुपिया:',
                    mai: 'मुद्रा:',
                    ne: 'मुद्रा:',
                  })}
                </span>
              </span>
              <div className="flex neu-inset-sm p-1 rounded-xl text-[11px] font-bold gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onCurrencyChange('NPR');
                  }}
                  className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                    currency === 'NPR'
                      ? 'neu-btn-blue text-white'
                      : 'text-[#68758A] dark:text-[#94A3B8]'
                  }`}
                >
                  रु NPR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    onCurrencyChange('INR');
                  }}
                  className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                    currency === 'INR'
                      ? 'neu-btn-blue text-white'
                      : 'text-[#68758A] dark:text-[#94A3B8]'
                  }`}
                >
                  ₹ INR
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
