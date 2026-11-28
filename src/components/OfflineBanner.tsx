import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { fetchWithSimulation } from '../lib/simulatedBackend';
import type { Language } from '../types/sqa';

export const OfflineBanner: React.FC<{ language: Language }> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const [checking, setChecking] = useState(false);

  const checkConnection = async () => {
    setChecking(true);
    try {
      // Answered by the simulated backend on the static preview, so the
      // retry check works there too; only a real 200 + ok:true counts.
      const result = await fetchWithSimulation('/api/health', { cache: 'no-store' });
      const bodyOk =
        result.data && typeof result.data === 'object' && (result.data as { ok?: unknown }).ok === true;
      if (result.status === 200 && bodyOk) window.dispatchEvent(new Event('online'));
    } catch {
      // Remain in offline mode if unreachable
    } finally {
      window.setTimeout(() => setChecking(false), 350);
    }
  };

  return (
    <AnimatePresence>
      {!isOnline && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-16 left-3 right-3 z-50 flex items-center justify-between gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/95 px-3.5 py-2.5 text-xs font-semibold text-amber-100 shadow-xl backdrop-blur sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="min-w-0 break-words">
              {language === 'bn'
                ? 'অফলাইন মোড: ক্যাশ করা UI ও লোকাল সেশন সক্রিয় আছে।'
                : 'Offline mode: Cached UI and local session active.'}
            </span>
          </div>
          <button
            type="button"
            onClick={checkConnection}
            disabled={checking}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-900/60 px-2.5 py-1 text-[11px] font-bold text-amber-100 transition hover:bg-amber-800/70 disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{language === 'bn' ? 'চেষ্টা' : 'Retry'}</span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
