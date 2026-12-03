import React, { useEffect, useState } from 'react';
import { WifiOff, Clock } from 'lucide-react';
import { Language, SyncStatusSummary } from '../types';
import { syncEngine } from '../firebase/syncEngine';
import { getUserSyncPresentation } from '../utils/syncStatusLabels';

interface OfflineIndicatorProps {
  language: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const [summary, setSummary] = useState<SyncStatusSummary>(() => syncEngine.getStatusSummary());

  useEffect(() => {
    const unsub = syncEngine.subscribeSummary((next) => setSummary(next));
    return () => unsub();
  }, []);

  if (summary.isOnline) return null;

  const presentation = getUserSyncPresentation(summary, language);
  const pendingTotal = presentation.pendingTotal;

  return (
    <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-[45] flex items-center gap-2 rounded-2xl neu-card-sm px-3 py-1.5 text-[11px] font-bold text-[#9A5B13] dark:text-[#FDE68A] w-max max-w-[calc(100vw-1.5rem)]">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">
        {pendingTotal > 0
          ? `${presentation.statusMessage} • ${presentation.detailMessage}`
          : presentation.statusMessage}
      </span>
      {pendingTotal > 0 && (
        <span className="inline-flex items-center gap-1 pl-1.5 border-l border-[#9A5B13]/30 dark:border-[#FDE68A]/30 tabular-nums shrink-0">
          <Clock className="w-3 h-3 shrink-0" />
          <span>{pendingTotal}</span>
        </span>
      )}
    </div>
  );
};
