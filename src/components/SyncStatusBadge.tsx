import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, RefreshCw, AlertCircle, Clock, CheckCircle2 } from 'lucide-react';
import { Language, SyncStatusSummary, UserProfile } from '../types';
import { syncEngine } from '../firebase/syncEngine';
import { playTapSound } from '../utils/audio';
import { getUserSyncPresentation } from '../utils/syncStatusLabels';

interface SyncStatusBadgeProps {
  language: Language;
  user?: UserProfile | null;
  onClick?: () => void;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  language,
  user,
  onClick,
}) => {
  const [summary, setSummary] = useState<SyncStatusSummary>(() =>
    syncEngine.getStatusSummary(user && !user.isGuest ? user.uid : null)
  );

  useEffect(() => {
    const unsub = syncEngine.subscribeSummary((next) => {
      setSummary(next);
    });
    return () => unsub();
  }, [user?.uid]);

  if (!user || user.isGuest) {
    return null;
  }

  const presentation = getUserSyncPresentation(summary, language);

  let badgeClass = 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100';
  let Icon = CheckCircle2;
  let iconSpin = false;

  if (presentation.state === 'offline_pending' || presentation.state === 'offline_saved') {
    Icon = CloudOff;
    badgeClass = 'bg-amber-500/25 border-amber-300/50 text-amber-100';
  } else if (presentation.state === 'syncing') {
    Icon = RefreshCw;
    iconSpin = true;
    badgeClass = 'bg-sky-400/25 border-sky-200/50 text-white';
  } else if (presentation.state === 'failed') {
    Icon = AlertCircle;
    badgeClass = 'bg-rose-500/30 border-rose-300/60 text-rose-100';
  } else if (presentation.state === 'pending_online') {
    Icon = Clock;
    badgeClass = 'bg-amber-500/25 border-amber-300/50 text-amber-100';
  } else if (presentation.state === 'saved_safely') {
    Icon = Cloud;
    badgeClass = 'bg-white/15 border-white/25 text-white';
  }

  return (
    <button
      type="button"
      onClick={() => {
        playTapSound();
        onClick?.();
      }}
      className={`h-9 px-2 flex items-center gap-1 rounded-xl border text-[10px] font-extrabold transition-all active:scale-95 cursor-pointer shrink-0 max-w-[126px] ${badgeClass}`}
      aria-label={presentation.statusMessage}
      title={`${presentation.statusMessage} — ${presentation.detailMessage}`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${iconSpin ? 'animate-spin' : ''}`} />
      <span className="tabular-nums truncate">{presentation.badgeLabel}</span>
    </button>
  );
};
