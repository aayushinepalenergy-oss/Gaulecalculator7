/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Wrench, ArrowUpCircle, X, Lock, Fingerprint, ShieldCheck, LogOut } from 'lucide-react';
import { Language, Currency, UserProfile, UserRole, ToolCategory, ProtectedAppConfig } from './types';
import {
  getStoredLanguage,
  setStoredLanguage,
  getStoredCurrency,
  setStoredCurrency,
  getStoredPinnedTools,
  setStoredPinnedTools,
  getStoredRecentTools,
  recordRecentTool,
} from './utils/storage';
import { authManager } from './utils/authManager';
import { adminRoleManager } from './utils/adminRoleManager';
import { superAdminAuth } from './utils/superAdminAuth';
import { isAdminAccessEnabledInCurrentPlatform, isAndroidNativeWebView } from './utils/androidBridge';
import { auth, testConnection } from './firebase/config';
import { appConfigManager, DEFAULT_APP_LOGO } from './utils/appConfigManager';
import {
  clearNavigationSession,
  persistNavigationSession,
  popNavigationView,
  pushNavigationView,
  resetNavigationToHome,
  restoreNavigationSession,
  NavigationSessionState,
} from './utils/navigationSession';
import { loadToolDraft, saveToolDraft } from './utils/toolDraftStorage';
import { ALL_CALCULATORS, getToolName, getToolDesc } from './data/calculatorList';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FriendlyErrorBanner } from './components/FriendlyErrorBanner';
import { sanitizeUserFacingMessage } from './utils/errorSystem';
import { LoginModal } from './components/auth/LoginModal';
import { SuperAdminLoginModal } from './components/auth/SuperAdminLoginModal';
import { syncEngine } from './firebase/syncEngine';
import { HomeView } from './views/HomeView';
import { playTapSound } from './utils/audio';
import { translateUserData, useGlobalLanguageTranslator } from './utils/universalTranslator';
import { disableSensitiveProductionLogs } from './utils/securityHardening';
import { appLockManager } from './utils/appLockManager';
import { ownerSecurity } from './utils/ownerSecurity';
import { autoPurgeExpiredRecycleBin } from './utils/recycleBinEngine';
import './utils/androidBridge';

// Code-split heavy views & modals so initial APK/web startup is fast
const ToolsView = lazy(() => import('./views/ToolsView').then((m) => ({ default: m.ToolsView })));
const NotebookView = lazy(() => import('./views/NotebookView').then((m) => ({ default: m.NotebookView })));
const HistoryView = lazy(() => import('./views/HistoryView').then((m) => ({ default: m.HistoryView })));
const SettingsView = lazy(() => import('./views/SettingsView').then((m) => ({ default: m.SettingsView })));
const RecycleBinView = lazy(() => import('./views/RecycleBinView').then((m) => ({ default: m.RecycleBinView })));
const AdminPanelView = lazy(() => import('./views/AdminPanelView').then((m) => ({ default: m.AdminPanelView })));
const DoodhCalculator = lazy(() => import('./components/tools/DoodhCalculator').then((m) => ({ default: m.DoodhCalculator })));
const ByajCalculator = lazy(() => import('./components/tools/ByajCalculator').then((m) => ({ default: m.ByajCalculator })));
const PriceWeightCalculator = lazy(() => import('./components/tools/PriceWeightCalculator').then((m) => ({ default: m.PriceWeightCalculator })));
const GoldSilverCalculator = lazy(() => import('./components/tools/GoldSilverCalculator').then((m) => ({ default: m.GoldSilverCalculator })));
const RamNaamJaapCounter = lazy(() => import('./components/tools/RamNaamJaapCounter').then((m) => ({ default: m.RamNaamJaapCounter })));
const KhetJotaiCalculator = lazy(() => import('./components/tools/KhetJotaiCalculator').then((m) => ({ default: m.KhetJotaiCalculator })));
const GeneralCalculator = lazy(() => import('./components/tools/GeneralCalculator').then((m) => ({ default: m.GeneralCalculator })));
const PasalMainView = lazy(() => import('./hamroPasal/views/PasalMainView').then((m) => ({ default: m.PasalMainView })));
const BankInvestmentMainView = lazy(() => import('./bankInvestment/views/BankInvestmentMainView').then((m) => ({ default: m.BankInvestmentMainView })));
const StartupAnimationModal = lazy(() => import('./components/StartupAnimationModal').then((m) => ({ default: m.StartupAnimationModal })));
const ApkInstallModal = lazy(() => import('./components/ApkInstallModal').then((m) => ({ default: m.ApkInstallModal })));
const RemindersModal = lazy(() => import('./components/RemindersModal').then((m) => ({ default: m.RemindersModal })));
const NavigationDrawer = lazy(() => import('./components/NavigationDrawer').then((m) => ({ default: m.NavigationDrawer })));
const UserProfileModal = lazy(() => import('./components/auth/UserProfileModal').then((m) => ({ default: m.UserProfileModal })));
const SessionManagementModal = lazy(() => import('./components/auth/SessionManagementModal').then((m) => ({ default: m.SessionManagementModal })));
const PrivacyPolicyModal = lazy(() => import('./components/privacy/PrivacyPolicyModal').then((m) => ({ default: m.PrivacyPolicyModal })));
const SyncStatusModal = lazy(() => import('./components/SyncStatusModal').then((m) => ({ default: m.SyncStatusModal })));

export default function App() {
  const allowAdminOptions = isAdminAccessEnabledInCurrentPlatform();
  const initialUser = authManager.getCurrentUser();
  const initialNavSessionRef = useRef<NavigationSessionState | null>(null);
  if (!initialNavSessionRef.current) {
    initialNavSessionRef.current = restoreNavigationSession({
      expectedUid: initialUser?.uid || null,
      allowAdmin: allowAdminOptions && superAdminAuth.isSessionValid() && adminRoleManager.isSuperAdmin(),
    });
  }

  const [currentView, setCurrentView] = useState<string>(() => initialNavSessionRef.current!.currentView);
  const [navHistory, setNavHistory] = useState<string[]>(() => initialNavSessionRef.current!.navHistory);
  const [goldSilverInitialMetal, setGoldSilverInitialMetal] = useState<'gold' | 'silver'>(
    () => initialNavSessionRef.current!.goldSilverInitialMetal
  );
  const [language, setLanguage] = useState<Language>(getStoredLanguage());
  const [currency, setCurrency] = useState<Currency>(getStoredCurrency());
  const [pinnedIds, setPinnedIds] = useState<string[]>(getStoredPinnedTools());
  const [recentIds, setRecentIds] = useState<string[]>(getStoredRecentTools());
  const [toolsCategoryFilter, setToolsCategoryFilter] = useState<ToolCategory>(
    () => initialNavSessionRef.current!.toolsCategoryFilter
  );
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [userRole, setUserRole] = useState<UserRole>(adminRoleManager.getCurrentRole());
  const [accountEpoch, setAccountEpoch] = useState<number>(Date.now());

  // Modals & Drawers
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [loginModalMode, setLoginModalMode] = useState<'login' | 'register' | 'phone'>('login');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isSessionModalOpen, setIsSessionModalOpen] = useState<boolean>(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState<boolean>(false);
  const [isApkModalOpen, setIsApkModalOpen] = useState<boolean>(false);
  const [is3DModalOpen, setIs3DModalOpen] = useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isRemindersOpen, setIsRemindersOpen] = useState<boolean>(false);
  const [isSuperAdminLoginOpen, setIsSuperAdminLoginOpen] = useState<boolean>(false);
  const [appConfig, setAppConfig] = useState<ProtectedAppConfig>(() => appConfigManager.getConfig());
  const [isSuperAdminUnlocked, setIsSuperAdminUnlocked] = useState<boolean>(() =>
    allowAdminOptions && superAdminAuth.isSessionValid()
  );
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isAppLocked, setIsAppLocked] = useState<boolean>(
    () => appLockManager.isAppLockEnabled() && Boolean(authManager.getCurrentUser())
  );
  const [lockPinInput, setLockPinInput] = useState<string>('');
  const [lockError, setLockError] = useState<string>('');
  const [isUnlockingBio, setIsUnlockingBio] = useState<boolean>(false);

  const prevUidRef = useRef<string | null>(initialUser?.uid || null);
  const navStateRef = useRef<{ currentView: string; navHistory: string[] }>({
    currentView,
    navHistory,
  });
  navStateRef.current = { currentView, navHistory };
  const hiddenAtRef = useRef<number | null>(null);
  const maintTapCountRef = useRef<number>(0);
  const maintTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMaintenanceLogoTap = () => {
    if (!allowAdminOptions) return;
    maintTapCountRef.current += 1;
    if (maintTapTimerRef.current) clearTimeout(maintTapTimerRef.current);
    if (maintTapCountRef.current >= 7) {
      maintTapCountRef.current = 0;
      setIsSuperAdminLoginOpen(true);
      return;
    }
    maintTapTimerRef.current = setTimeout(() => {
      maintTapCountRef.current = 0;
    }, 3500);
  };

  useEffect(() => {
    disableSensitiveProductionLogs();
    appLockManager.applyNativeScreenSecurityOnLaunch();
    void testConnection();
    void autoPurgeExpiredRecycleBin(authManager.getCurrentUser()?.uid);
    const unsubRole = adminRoleManager.subscribe((r) => {
      setUserRole(r);
      if (r === 'super_admin') {
        setIsSuperAdminUnlocked(superAdminAuth.isSessionValid());
      } else {
        setIsSuperAdminUnlocked(false);
        setCurrentView((curr) => (curr === 'admin_panel' ? 'home' : curr));
      }
    });

    const unsubConfig = appConfigManager.subscribe((cfg) => {
      setAppConfig(cfg);
    });

    const unsubSuperAdmin = superAdminAuth.subscribe((sess, reason) => {
      const unlocked = Boolean(sess) && adminRoleManager.isSuperAdmin();
      setIsSuperAdminUnlocked(unlocked);
      if (!unlocked) {
        setCurrentView((curr) => (curr === 'admin_panel' ? 'home' : curr));
        if (reason === 'auto_lock') {
          setToastMessage('Super Admin session auto-locked due to inactivity.');
          setTimeout(() => setToastMessage(null), 3000);
        }
      }
    });

    const syncAdminRoleForUser = (activeUser: UserProfile) => {
      if (!allowAdminOptions) {
        setUserRole('user');
        setIsSuperAdminUnlocked(false);
        return;
      }
      adminRoleManager.verifyAndSyncRole(activeUser).then((verifiedRole) => {
        setUserRole(verifiedRole);
        if (verifiedRole === 'super_admin') {
          superAdminAuth.syncSessionFromRoleManager();
          setIsSuperAdminUnlocked(true);
          setToastMessage('Admin features enabled.');
          setTimeout(() => setToastMessage(null), 3500);
        }
      });
    };

    const unsubAuth = authManager.subscribe((activeUser) => {
      const nextUid = activeUser?.uid || null;
      const uidChanged = nextUid !== prevUidRef.current;
      prevUidRef.current = nextUid;

      setUser(activeUser);
      if (activeUser) {
        setIsLoginModalOpen(false);
      }

      if (uidChanged) {
        const hadNonGuestUser = Boolean(prevUidRef.current && !prevUidRef.current.startsWith('guest_'));
        setPinnedIds(getStoredPinnedTools());
        setRecentIds(getStoredRecentTools());
        setCurrency(getStoredCurrency());
        setLanguage(getStoredLanguage());
        setAccountEpoch(Date.now());

        if (activeUser) {
          syncAdminRoleForUser(activeUser);
          void autoPurgeExpiredRecycleBin(activeUser.uid);
          // Only reset navigation to Home when switching from a different signed-in account
          if (hadNonGuestUser && activeUser.uid !== prevUidRef.current) {
            const reset = resetNavigationToHome();
            setNavHistory(reset.navHistory);
            setCurrentView(reset.currentView);
            clearNavigationSession();
          }
        } else {
          setIsAppLocked(false);
          setLockPinInput('');
          setLockError('');
          void superAdminAuth.lockSession('logout', false);
          setUserRole('user');
          const reset = resetNavigationToHome();
          setNavHistory(reset.navHistory);
          setCurrentView(reset.currentView);
          clearNavigationSession();
        }
      } else if (
        activeUser &&
        !activeUser.isGuest &&
        !adminRoleManager.isSuperAdmin() &&
        auth.currentUser?.uid === activeUser.uid
      ) {
        // Handle cached reload once Firebase auth session finishes hydrating
        syncAdminRoleForUser(activeUser);
        void autoPurgeExpiredRecycleBin(activeUser.uid);
      }
    });

    // Multi-Device Real-Time Sync Listener:
    // Data views subscribe directly and update in-place so the active tool session is NEVER unmounted or reset.
    const unsubData = syncEngine.onDataUpdate((type) => {
      console.log(`[Multi-Device Live Sync] Applied ${type} update in-place`);
    });

    // If user has not chosen any account yet, open login modal
    if (!authManager.isLoggedIn()) {
      setIsLoginModalOpen(true);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        void autoPurgeExpiredRecycleBin(authManager.getCurrentUser()?.uid);
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (
          hiddenAt &&
          Date.now() - hiddenAt >= appLockManager.getIdleLockThresholdMs() &&
          appLockManager.isAppLockEnabled() &&
          authManager.isLoggedIn()
        ) {
          setLockPinInput('');
          setLockError('');
          setIsAppLocked(true);
        }
      }
    };
    const handleOpenLoginModalEvent = () => setIsLoginModalOpen(true);
    window.addEventListener('ghaule-open-login-modal', handleOpenLoginModalEvent);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('ghaule-open-login-modal', handleOpenLoginModalEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubRole();
      unsubConfig();
      unsubSuperAdmin();
      unsubAuth();
      unsubData();
      if (maintTapTimerRef.current) clearTimeout(maintTapTimerRef.current);
    };
  }, []);

  // Persist current tool/view and navigation history across temporary interruptions
  useEffect(() => {
    persistNavigationSession({
      currentView,
      navHistory,
      goldSilverInitialMetal,
      toolsCategoryFilter,
      ownerUid: user?.uid || null,
      updatedAt: Date.now(),
    });
  }, [currentView, navHistory, goldSilverInitialMetal, toolsCategoryFilter, user?.uid]);

  // Global full-APK + saved-data language translation
  useGlobalLanguageTranslator(language);

  // Keep latest modal & navigation state accessible to Android hardware Back button
  const backContextRef = useRef<{
    currentView: string;
    canCloseLogin: boolean;
    closeTopModalIfOpen: () => boolean;
    goBack: () => void;
  }>({
    currentView: 'home',
    canCloseLogin: false,
    closeTopModalIfOpen: () => false,
    goBack: () => {},
  });

  backContextRef.current = {
    currentView,
    canCloseLogin: !!user,
    closeTopModalIfOpen: () => {
      if (isSuperAdminLoginOpen) { setIsSuperAdminLoginOpen(false); return true; }
      if (isSyncModalOpen) { setIsSyncModalOpen(false); return true; }
      if (isPrivacyModalOpen) { setIsPrivacyModalOpen(false); return true; }
      if (isSessionModalOpen) { setIsSessionModalOpen(false); return true; }
      if (isProfileModalOpen) { setIsProfileModalOpen(false); return true; }
      if (isRemindersOpen) { setIsRemindersOpen(false); return true; }
      if (isApkModalOpen) { setIsApkModalOpen(false); return true; }
      if (is3DModalOpen) { setIs3DModalOpen(false); return true; }
      if (isDrawerOpen) { setIsDrawerOpen(false); return true; }
      if (isLoginModalOpen && user) { setIsLoginModalOpen(false); return true; }
      return false;
    },
    goBack: () => {
      const next = popNavigationView(navStateRef.current);
      setNavHistory(next.navHistory);
      setCurrentView(next.currentView);
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
  };

  useEffect(() => {
    window.__ghauleHandleBackPress = (): boolean => {
      const ctx = backContextRef.current;
      if (ctx.closeTopModalIfOpen()) {
        return true;
      }
      const ev = new CustomEvent('ghaule-hardware-back', { cancelable: true });
      const notCancelled = window.dispatchEvent(ev);
      if (!notCancelled || ev.defaultPrevented) {
        return true;
      }
      if (ctx.currentView !== 'home') {
        ctx.goBack();
        return true;
      }
      return false;
    };

    const handlePopState = () => {
      if (isAndroidNativeWebView()) return;
      const ctx = backContextRef.current;
      if (ctx.closeTopModalIfOpen()) {
        try {
          window.history.pushState({ ghauleView: ctx.currentView }, '');
        } catch {
          // ignore history error
        }
        return;
      }
      const ev = new CustomEvent('ghaule-hardware-back', { cancelable: true });
      const notCancelled = window.dispatchEvent(ev);
      if (!notCancelled || ev.defaultPrevented) {
        try {
          window.history.pushState({ ghauleView: ctx.currentView }, '');
        } catch {
          // ignore history error
        }
        return;
      }
      if (ctx.currentView !== 'home') {
        ctx.goBack();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      delete window.__ghauleHandleBackPress;
    };
  }, []);

  // Sync state to storage
  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setStoredLanguage(lang);
  };

  const handleCurrencyChange = (curr: Currency) => {
    setCurrency(curr);
    setStoredCurrency(curr);
  };

  const handleTogglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playTapSound();
    let updated: string[];
    if (pinnedIds.includes(id)) {
      updated = pinnedIds.filter((p) => p !== id);
    } else {
      updated = [...pinnedIds, id];
    }
    setPinnedIds(updated);
    setStoredPinnedTools(updated);
    showToast(
      updated.includes(id)
        ? language === 'en'
          ? 'Pinned to Home screen (★)'
          : language === 'hi'
          ? 'होम स्क्रीन पर जोड़ा गया (★)'
          : language === 'bho'
          ? 'होम स्क्रीन पर जोड़ल गइल (★)'
          : language === 'mai'
          ? 'होम स्क्रीन पर जोड़ल गेल (★)'
          : 'होम स्क्रिनमा थपियो (★)'
        : language === 'en'
        ? 'Removed from Home screen'
        : language === 'hi'
        ? 'होम स्क्रीन से हटाया गया'
        : language === 'bho'
        ? 'होम स्क्रीन से हटावल गइल'
        : language === 'mai'
        ? 'होम स्क्रीन सँ हटाओल गेल'
        : 'होम स्क्रिनबाट हटाइयो'
    );
  };

  const navigateTo = (view: string) => {
    if (
      view === 'admin_panel' &&
      (!allowAdminOptions || !superAdminAuth.isSessionValid() || !adminRoleManager.isSuperAdmin())
    ) {
      return;
    }
    if (view === 'hamro_pasal' && appConfig.features.disableHamroPasal && !isSuperAdminUnlocked) {
      showToast('Hamro Pasal is temporarily paused by administrator.');
      return;
    }
    if (view === 'bank_investment' && appConfig.features.disableBankInvestment && !isSuperAdminUnlocked) {
      showToast('Bank & Investment suite is temporarily paused by administrator.');
      return;
    }
    if (view === currentView) return;
    const next = pushNavigationView(navStateRef.current, view);
    setNavHistory(next.navHistory);
    setCurrentView(next.currentView);
    if (!isAndroidNativeWebView() && next.currentView !== 'home') {
      try {
        window.history.pushState({ ghauleView: next.currentView }, '');
      } catch {
        // ignore browser history errors
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleBack = () => {
    const next = popNavigationView(navStateRef.current);
    setNavHistory(next.navHistory);
    setCurrentView(next.currentView);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectTool = (toolId: string, initialMetal?: 'gold' | 'silver') => {
    if (initialMetal) {
      setGoldSilverInitialMetal(initialMetal);
      const existing = loadToolDraft<Record<string, unknown>>('gold-silver');
      if (existing && existing.metal !== initialMetal) {
        saveToolDraft('gold-silver', {
          ...existing,
          metal: initialMetal,
          hasCustomRate: false,
          selectedPurity: initialMetal === 'gold' ? '24K' : '999',
          rateBasePurity: initialMetal === 'gold' ? '24K' : '999',
        });
      }
    } else if (toolId === 'gold-silver') {
      setGoldSilverInitialMetal('gold');
    }
    setRecentIds(recordRecentTool(toolId));
    navigateTo(`tool_${toolId}`);
  };

  const showToast = (msg: string) => {
    const safeMsg = sanitizeUserFacingMessage(msg, 'toast', language);
    setToastMessage(safeMsg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Determine active tool metadata if inside a tool view
  const isInsideTool = currentView.startsWith('tool_');
  const activeToolId = isInsideTool ? currentView.replace('tool_', '') : null;
  const activeTool = activeToolId
    ? ALL_CALCULATORS.find((c) => c.id === activeToolId)
    : null;

  // Maintenance Mode / Forced Update Guard (Super Admin bypasses via 7-tap unlock)
  const showMaintenanceScreen = appConfig.maintenance.maintenanceMode && !isSuperAdminUnlocked;
  const showForceUpdateScreen = appConfigManager.isForceUpdateRequired() && !isSuperAdminUnlocked;

  if (showMaintenanceScreen || showForceUpdateScreen) {
    const logoSrc = appConfig.branding.logoUrl || DEFAULT_APP_LOGO;
    const brandTitle = appConfig.branding.appTitle || 'GAULE CALCULATOR';
    return (
      <div className="min-h-[100dvh] bg-[#EAF0F8] dark:bg-[#151E2E] flex items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] overflow-y-auto text-[#18243A] dark:text-[#EFF4FB]">
        <div className="w-full max-w-md neu-card rounded-3xl p-5 sm:p-6 text-center space-y-4 my-auto">
          <div
            onClick={handleMaintenanceLogoTap}
            className="w-20 h-20 mx-auto rounded-3xl neu-inset flex items-center justify-center overflow-hidden select-none cursor-default"
          >
            <img src={logoSrc} alt={brandTitle} className="w-16 h-16 object-contain" />
          </div>

          <div className="w-12 h-12 mx-auto rounded-2xl neu-blue-panel text-white flex items-center justify-center">
            {showMaintenanceScreen ? (
              <Wrench className="w-6 h-6" />
            ) : (
              <ArrowUpCircle className="w-6 h-6" />
            )}
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-extrabold text-[#18243A] dark:text-[#EFF4FB]">
              {showMaintenanceScreen ? 'Scheduled Maintenance' : 'App Update Required'}
            </h1>
            <p className="text-xs text-[#68758A] dark:text-[#94A3B8] leading-relaxed">
              {showMaintenanceScreen
                ? appConfig.maintenance.maintenanceMessage
                : appConfig.maintenance.updateNotes ||
                  `Please update to version ${appConfig.maintenance.minAppVersion} or later to continue.`}
            </p>
          </div>

          <div className="neu-inset-sm rounded-2xl p-3 text-[11px] font-semibold text-[#68758A] dark:text-[#94A3B8]">
            Your local calculators, Khata, Dairy ledger, and saved customer data remain safely stored on this device.
          </div>
        </div>

        {allowAdminOptions && (
          <SuperAdminLoginModal
            isOpen={isSuperAdminLoginOpen}
            onClose={() => setIsSuperAdminLoginOpen(false)}
            onUnlockSuccess={() => {
              setIsSuperAdminLoginOpen(false);
              setUserRole('super_admin');
              setIsSuperAdminUnlocked(true);
              setCurrentView('admin_panel');
              showToast('Super Admin Console Unlocked');
            }}
          />
        )}
      </div>
    );
  }

  // Complete separation for Bank & Investment (Works 100% offline, NO compulsory login)
  if (currentView === 'bank_investment' && (!appConfig.features.disableBankInvestment || isSuperAdminUnlocked)) {
    return (
      <Suspense fallback={<div className="min-h-[100dvh] bg-[#EAF0F8] dark:bg-[#151E2E] flex items-center justify-center text-[#18243A] dark:text-[#EFF4FB] text-sm font-semibold">Loading...</div>}>
        <BankInvestmentMainView
          key={`bank_inv_${accountEpoch}`}
          language={language}
          currency={currency}
          onLanguageChange={handleLanguageChange}
          onCurrencyChange={handleCurrencyChange}
          onReturnToCalculator={handleBack}
        />
      </Suspense>
    );
  }

  // Complete separation for Hamro Pasal
  if (currentView === 'hamro_pasal' && (!appConfig.features.disableHamroPasal || isSuperAdminUnlocked)) {
    return (
      <Suspense fallback={<div className="min-h-[100dvh] bg-[#EAF0F8] dark:bg-[#151E2E] flex items-center justify-center text-[#18243A] dark:text-[#EFF4FB] text-sm font-semibold">Loading...</div>}>
        <PasalMainView
          key={`pasal_${accountEpoch}`}
          language={language}
          onLanguageChange={handleLanguageChange}
          onReturnToCalculator={handleBack}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#DFE7F2] dark:bg-[#0F1624] flex justify-center items-start text-[#18243A] dark:text-[#EFF4FB] font-sans antialiased">
      {/* Android Shell Container */}
      <div className="w-full max-w-lg min-h-[100dvh] bg-[#EAF0F8] dark:bg-[#151E2E] flex flex-col sm:shadow-2xl relative overflow-x-clip">
        {/* App Header */}
        <Header
          currentView={currentView}
          activeToolTitle={
            activeTool
              ? getToolName(activeTool, language)
              : currentView === 'recycle_bin'
              ? 'RECYCLE BIN'
              : undefined
          }
          activeToolSubtitle={
            activeTool
              ? getToolDesc(activeTool, language)
              : currentView === 'recycle_bin'
              ? '30-Day Automatic Retention'
              : undefined
          }
          onBack={handleBack}
          language={language}
          onLanguageChange={handleLanguageChange}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          user={user}
          onOpenApkModal={() => setIsApkModalOpen(true)}
          onOpenHamroPasal={() => navigateTo('hamro_pasal')}
          onOpenProfileModal={() => setIsProfileModalOpen(true)}
          onOpenLoginModal={() => setIsLoginModalOpen(true)}
          onOpenSyncModal={() => setIsSyncModalOpen(true)}
          onSecretSuperAdminTrigger={allowAdminOptions ? () => setIsSuperAdminLoginOpen(true) : undefined}
        />

        {/* Main View Area */}
        <main className="flex-1 min-w-0 px-3 sm:px-3.5 pt-3 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))]">
          {appConfigManager.isUpdateAvailable() && !updateBannerDismissed && currentView !== 'admin_panel' && (
            <div className="mb-3 neu-card rounded-2xl p-3 flex items-center justify-between gap-2.5 border border-[#2455C5]/20">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl neu-blue-panel text-white flex items-center justify-center shrink-0">
                  <ArrowUpCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#18243A] dark:text-[#EFF4FB] truncate">
                    Update v{appConfig.maintenance.latestAppVersion} Available
                  </p>
                  {appConfig.maintenance.updateNotes && (
                    <p className="text-[11px] text-[#68758A] dark:text-[#94A3B8] truncate">
                      {appConfig.maintenance.updateNotes}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUpdateBannerDismissed(true)}
                aria-label="Dismiss update banner"
                className="w-7 h-7 rounded-xl neu-btn flex items-center justify-center text-[#68758A] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {currentView === 'home' && (
            <HomeView
              key={`home_${accountEpoch}`}
              language={language}
              currency={currency}
              user={user}
              pinnedIds={pinnedIds}
              recentIds={recentIds}
              onTogglePin={handleTogglePin}
              onSelectTool={handleSelectTool}
              onNavigate={(view) => {
                if (view === 'tools') setToolsCategoryFilter('all');
                navigateTo(view);
              }}
              onSelectCategory={(cat) => {
                setToolsCategoryFilter(cat);
                navigateTo('tools');
              }}
              onOpenProfileModal={() => setIsProfileModalOpen(true)}
              onOpenLoginModal={() => setIsLoginModalOpen(true)}
              isSuperAdminUnlocked={allowAdminOptions && isSuperAdminUnlocked}
              onOpenAdminPanel={allowAdminOptions ? () => navigateTo('admin_panel') : undefined}
            />
          )}

          <Suspense fallback={<div className="py-12 text-center text-xs font-semibold text-[#667085] dark:text-[#94A3B8]">Loading...</div>}>
            {currentView === 'tools' && (
              <ToolsView
                key={`tools_${accountEpoch}`}
                language={language}
                currency={currency}
                pinnedIds={pinnedIds}
                initialCategory={toolsCategoryFilter}
                onTogglePin={handleTogglePin}
                onSelectTool={handleSelectTool}
                onOpenHamroPasal={() => navigateTo('hamro_pasal')}
                onOpenBankInvestment={() => navigateTo('bank_investment')}
              />
            )}

            {(currentView === 'notebook' || currentView === 'notebook_dudh') && (
              <NotebookView
                key={`notebook_${accountEpoch}_${currentView}`}
                language={language}
                currency={currency}
                showToast={showToast}
                onNavigate={navigateTo}
                initialTab={currentView === 'notebook_dudh' ? 'dudh' : 'pasal'}
              />
            )}

            {currentView === 'history' && (
              <HistoryView
                key={`history_${accountEpoch}`}
                language={language}
                currency={currency}
                showToast={showToast}
              />
            )}

            {currentView === 'recycle_bin' && (
              <RecycleBinView
                key={`recycle_bin_${accountEpoch}`}
                language={language}
                user={user}
                showToast={showToast}
              />
            )}

            {currentView === 'settings' && (
              <SettingsView
                key={`settings_${accountEpoch}`}
                language={language}
                onLanguageChange={handleLanguageChange}
                currency={currency}
                onCurrencyChange={handleCurrencyChange}
                user={user}
                onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
                onOpenSyncModal={() => setIsSyncModalOpen(true)}
                onOpenRecycleBin={() => navigateTo('recycle_bin')}
                isSuperAdminUnlocked={allowAdminOptions && isSuperAdminUnlocked}
                onOpenAdminPanel={allowAdminOptions ? () => navigateTo('admin_panel') : undefined}
                showToast={showToast}
              />
            )}

            {/* Deep Calculator Views */}
            {currentView === 'tool_doodh' && (
              <DoodhCalculator
                key={`doodh_${accountEpoch}`}
                language={language}
                currency={currency}
                onOpenNotebook={() => navigateTo('notebook_dudh')}
                showToast={showToast}
              />
            )}

            {currentView === 'tool_byaj' && (
              <ByajCalculator
                key={`byaj_${accountEpoch}`}
                language={language}
                currency={currency}
                showToast={showToast}
              />
            )}

            {currentView === 'tool_price-weight' && (
              <PriceWeightCalculator
                key={`price_weight_${accountEpoch}`}
                language={language}
                currency={currency}
                onOpenNotebook={() => navigateTo('notebook')}
                showToast={showToast}
              />
            )}

            {currentView === 'tool_gold-silver' && (
              <GoldSilverCalculator
                key={`gold_silver_${goldSilverInitialMetal}_${accountEpoch}`}
                language={language}
                currency={currency}
                initialMetal={goldSilverInitialMetal}
                onOpenNotebook={() => navigateTo('notebook')}
                showToast={showToast}
              />
            )}

            {currentView === 'tool_ram-naam-jaap' && (
              <RamNaamJaapCounter
                key={`ram_naam_jaap_${accountEpoch}`}
                mode="sitaram"
                language={language}
                showToast={showToast}
              />
            )}

            {currentView === 'tool_radhe-radhe-jaap' && (
              <RamNaamJaapCounter
                key={`radhe_radhe_jaap_${accountEpoch}`}
                mode="radhe_radhe"
                language={language}
                showToast={showToast}
              />
            )}

            {currentView === 'tool_khet-jotai' && (
              <KhetJotaiCalculator
                key={`khet_jotai_${accountEpoch}`}
                language={language}
                showToast={showToast}
              />
            )}

            {/* Generic View for remaining tools */}
            {isInsideTool &&
              activeTool &&
              !['doodh', 'byaj', 'price-weight', 'gold-silver', 'ram-naam-jaap', 'radhe-radhe-jaap', 'khet-jotai'].includes(activeTool.id) && (
                <GeneralCalculator
                  key={`general_${activeTool.id}_${accountEpoch}`}
                  tool={activeTool}
                  language={language}
                  currency={currency}
                  showToast={showToast}
                  onBack={handleBack}
                />
              )}

            {/* Single Super Admin Control Center (Strictly gated by verified session & disabled in APK) */}
            {allowAdminOptions && currentView === 'admin_panel' && isSuperAdminUnlocked && adminRoleManager.isSuperAdmin() && (
              <AdminPanelView
                key={`admin_${accountEpoch}`}
                language={language}
                user={user}
                onNavigateHome={() => setCurrentView('home')}
                showToast={showToast}
              />
            )}
          </Suspense>
        </main>

        {/* Bottom Navigation */}
        <BottomNav
          currentView={currentView}
          onNavigate={navigateTo}
          language={language}
        />

        {/* Side Navigation Drawer */}
        {isDrawerOpen && (
          <Suspense fallback={null}>
            <NavigationDrawer
              isOpen={isDrawerOpen}
              onClose={() => setIsDrawerOpen(false)}
              currentView={currentView}
              onNavigate={navigateTo}
              language={language}
              onLanguageChange={handleLanguageChange}
              currency={currency}
              onCurrencyChange={handleCurrencyChange}
              user={user}
              userRole={allowAdminOptions ? userRole : 'user'}
              isUnlocked={allowAdminOptions && isSuperAdminUnlocked}
              onOpenProfileModal={() => setIsProfileModalOpen(true)}
              onOpenLoginModal={() => setIsLoginModalOpen(true)}
              onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
            />
          </Suspense>
        )}

        <Suspense fallback={null}>
          {/* 3D Startup Animation Modal */}
          {is3DModalOpen && (
            <StartupAnimationModal
              isOpen={is3DModalOpen}
              onClose={() => setIs3DModalOpen(false)}
              language={language}
            />
          )}

          {/* Android APK & WebAPK Install & Troubleshooting Modal */}
          {isApkModalOpen && (
            <ApkInstallModal
              isOpen={isApkModalOpen}
              onClose={() => setIsApkModalOpen(false)}
              language={language}
              onDirectAccess={() => {
                const wasLoggedOut = !user;
                if (!user) {
                  const guestUser = authManager.loginAsGuest();
                  setUser(guestUser);
                  setIsLoginModalOpen(false);
                }
                setIsApkModalOpen(false);
                if (wasLoggedOut) {
                  const reset = resetNavigationToHome();
                  setNavHistory(reset.navHistory);
                  setCurrentView(reset.currentView);
                }
              }}
            />
          )}

          {/* Reminders & Alerts Modal */}
          {isRemindersOpen && (
            <RemindersModal
              isOpen={isRemindersOpen}
              onClose={() => setIsRemindersOpen(false)}
              language={language}
              showToast={showToast}
            />
          )}
        </Suspense>

        {/* 4-Method Firebase Authentication & Guest Upgrade System */}
        <LoginModal
          isOpen={isLoginModalOpen || !user}
          canClose={!!user}
          initialMode={loginModalMode}
          onClose={() => {
            setIsLoginModalOpen(false);
            setLoginModalMode('login');
          }}
          language={language}
          onLanguageChange={handleLanguageChange}
          onLoginSuccess={(loggedUser) => {
            const uidActuallyChanged = loggedUser.uid !== prevUidRef.current;
            prevUidRef.current = loggedUser.uid;
            setUser(loggedUser);
            setIsLoginModalOpen(false);
            setIsAppLocked(false);
            setLoginModalMode('login');
            if (uidActuallyChanged) {
              setAccountEpoch(Date.now());
            }
            showToast(
              loggedUser.isGuest
                ? loggedUser.provider === 'anonymous'
                  ? language === 'en'
                    ? 'Guest session started'
                    : language === 'hi'
                    ? 'अतिथि सत्र शुरू हुआ'
                    : language === 'bho'
                    ? 'गेस्ट खाता शुरू भइल'
                    : language === 'mai'
                    ? 'अतिथि सत्र शुरू भेल'
                    : 'अतिथि सत्र सुरु भयो'
                  : language === 'en'
                  ? 'Guest session started (Offline)'
                  : language === 'hi'
                  ? 'अतिथि सत्र शुरू हुआ (ऑफलाइन)'
                  : language === 'bho'
                  ? 'गेस्ट खाता शुरू भइल (ऑफलाइन)'
                  : language === 'mai'
                  ? 'अतिथि सत्र शुरू भेल (ऑफलाइन)'
                  : 'अतिथि खाता सुरु भयो (अफलाइन)'
                : language === 'en'
                ? `Welcome, ${translateUserData(loggedUser.name, language)}!`
                : language === 'hi' || language === 'mai'
                ? `स्वागत है, ${translateUserData(loggedUser.name, language)}!`
                : language === 'bho'
                ? `रउआ स्वागत बा, ${translateUserData(loggedUser.name, language)}!`
                : `स्वागत छ, ${translateUserData(loggedUser.name, language)}!`
            );
          }}
          onOpenPrivacyPolicy={() => setIsPrivacyModalOpen(true)}
          onOpenApkModal={() => setIsApkModalOpen(true)}
          onSecretSuperAdminTrigger={allowAdminOptions ? () => setIsSuperAdminLoginOpen(true) : undefined}
        />

        {/* Hidden Super Admin Login Modal (7-Tap Trigger Only; disabled in APK) */}
        {allowAdminOptions && (
          <SuperAdminLoginModal
            isOpen={isSuperAdminLoginOpen}
            onClose={() => setIsSuperAdminLoginOpen(false)}
            onUnlockSuccess={() => {
              setIsSuperAdminLoginOpen(false);
              setUserRole('super_admin');
              setIsSuperAdminUnlocked(true);
              navigateTo('admin_panel');
              showToast('Super Admin Console Unlocked');
            }}
          />
        )}

        {/* Screen 3: My Account Modal */}
        {isProfileModalOpen && (
          <Suspense fallback={null}>
            <UserProfileModal
              isOpen={isProfileModalOpen}
              onClose={() => setIsProfileModalOpen(false)}
              user={user}
              language={language}
              isSuperAdminUnlocked={allowAdminOptions && isSuperAdminUnlocked}
              onOpenAdminPanel={allowAdminOptions ? () => navigateTo('admin_panel') : undefined}
              onOpenLoginModal={(mode = 'login') => {
                setIsProfileModalOpen(false);
                setLoginModalMode(mode);
                setIsLoginModalOpen(true);
              }}
              onOpenSessionSettings={() => {
                setIsProfileModalOpen(false);
                setIsSessionModalOpen(true);
              }}
              onLogout={() => {
                void superAdminAuth.logoutSuperAdmin();
                setUserRole('user');
                setUser(null);
                setAccountEpoch(Date.now());
                const reset = resetNavigationToHome();
                setNavHistory(reset.navHistory);
                setCurrentView(reset.currentView);
                clearNavigationSession();
                setIsLoginModalOpen(true);
              }}
              showToast={showToast}
            />
          </Suspense>
        )}

        {/* Screen 5: Dedicated Account & Session Management Modal */}
        {isSessionModalOpen && (
          <Suspense fallback={null}>
            <SessionManagementModal
              isOpen={isSessionModalOpen}
              onClose={() => setIsSessionModalOpen(false)}
              user={user}
              language={language}
              onOpenLoginModal={() => {
                setIsSessionModalOpen(false);
                setIsLoginModalOpen(true);
              }}
              onOpenPrivacyModal={() => {
                setIsPrivacyModalOpen(true);
              }}
              onLogout={() => {
                void superAdminAuth.logoutSuperAdmin();
                setUserRole('user');
                setUser(null);
                setAccountEpoch(Date.now());
                const reset = resetNavigationToHome();
                setNavHistory(reset.navHistory);
                setCurrentView(reset.currentView);
                clearNavigationSession();
                setIsLoginModalOpen(true);
              }}
              showToast={showToast}
            />
          </Suspense>
        )}

        {/* Dedicated Privacy Policy Modal */}
        {isPrivacyModalOpen && (
          <Suspense fallback={null}>
            <PrivacyPolicyModal
              isOpen={isPrivacyModalOpen}
              onClose={() => setIsPrivacyModalOpen(false)}
              language={language}
            />
          </Suspense>
        )}

        {/* Offline-First & Cloud Sync Status Modal */}
        {isSyncModalOpen && (
          <Suspense fallback={null}>
            <SyncStatusModal
              isOpen={isSyncModalOpen}
              onClose={() => setIsSyncModalOpen(false)}
              language={language}
              user={user}
            />
          </Suspense>
        )}

        {/* Offline Status Indicator */}
        <OfflineIndicator language={language} />

        {/* Calm User-Friendly Error Notification Banner */}
        <FriendlyErrorBanner language={language} />

        {/* Ephemeral Snackbar Notification */}
        {toastMessage && (
          <div className="fixed top-[calc(4.75rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-[65] neu-blue-panel text-white text-xs font-bold py-2 px-4 rounded-2xl max-w-[calc(100vw-2rem)] text-center break-words shadow-xl pointer-events-none">
            {toastMessage}
          </div>
        )}

        {/* Optional Enterprise App Lock Screen (Biometric + Salted PIN) */}
        {isAppLocked && user && (
          <div className="fixed inset-0 z-[90] bg-[#EAF0F8] dark:bg-[#151E2E] flex items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] overflow-y-auto">
            <div className="w-full max-w-sm neu-card rounded-3xl p-5 sm:p-6 space-y-4 sm:space-y-5 text-center my-auto">
              <div className="w-16 h-16 mx-auto rounded-2xl neu-blue-panel text-white flex items-center justify-center">
                <Lock className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-[#18243A] dark:text-[#EFF4FB]">
                  AAYUSHI Calculator Hub Locked
                </h2>
                <p className="text-xs text-[#68758A] dark:text-[#94A3B8] truncate">
                  {user.email || user.name}
                </p>
              </div>

              {appLockManager.isBiometricHardwareAvailable() && (
                <button
                  type="button"
                  disabled={isUnlockingBio}
                  onClick={async () => {
                    setLockError('');
                    setIsUnlockingBio(true);
                    const res = await appLockManager.authenticateBiometric(user.uid);
                    setIsUnlockingBio(false);
                    if (res.success) {
                      setIsAppLocked(false);
                      setLockPinInput('');
                    } else {
                      setLockError(res.error || 'Biometric unlock failed.');
                    }
                  }}
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-2xl neu-btn-blue text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Fingerprint className="w-4.5 h-4.5" />
                  <span>{isUnlockingBio ? 'Verifying...' : 'Unlock with Fingerprint / Device Lock'}</span>
                </button>
              )}

              {ownerSecurity.isPinEnabled() && (
                <form
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setLockError('');
                    const res = await ownerSecurity.verifyPinAsync(lockPinInput);
                    if (res.ok) {
                      setIsAppLocked(false);
                      setLockPinInput('');
                    } else if (res.locked) {
                      setLockError(`Too many wrong attempts. Try again in ${res.remainingSeconds}s.`);
                    } else {
                      setLockError('Incorrect Security PIN.');
                    }
                  }}
                >
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={lockPinInput}
                    onChange={(e) => setLockPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter Security PIN"
                    className="w-full min-h-[46px] py-2 px-4 rounded-2xl neu-inset-sm text-center text-sm font-extrabold tracking-widest text-[#18243A] dark:text-[#EFF4FB] outline-none"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[44px] py-2 px-4 rounded-2xl neu-btn text-xs font-extrabold text-[#18243A] dark:text-[#EFF4FB] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#2455C5]" />
                    <span>Unlock with PIN</span>
                  </button>
                </form>
              )}

              {!appLockManager.isBiometricHardwareAvailable() && !ownerSecurity.isPinEnabled() && (
                <button
                  type="button"
                  onClick={() => setIsAppLocked(false)}
                  className="w-full min-h-[44px] py-2 px-4 rounded-2xl neu-btn-blue text-white text-xs font-extrabold cursor-pointer"
                >
                  Continue
                </button>
              )}

              {lockError && (
                <p className="text-[11px] font-bold text-red-600 dark:text-red-400">{lockError}</p>
              )}

              <button
                type="button"
                onClick={async () => {
                  await authManager.logout();
                  setIsAppLocked(false);
                  setUser(null);
                  const reset = resetNavigationToHome();
                  setNavHistory(reset.navHistory);
                  setCurrentView(reset.currentView);
                  clearNavigationSession();
                  setIsLoginModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#68758A] dark:text-[#94A3B8] hover:text-[#18243A] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out & Switch Account</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
