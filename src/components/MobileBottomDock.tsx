import React from 'react';
import { motion } from 'motion/react';
import { BookOpen, Bug, ClipboardCheck, LayoutGrid } from 'lucide-react';
import type { Language, TabKey } from '../types/sqa';

interface MobileBottomDockProps {
  language: Language;
  activeTab: TabKey;
  openBugsCount: number;
  onOpenDrawer: () => void;
  onSelectTab: (key: TabKey) => void;
  onOpenGuide: () => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  language,
  activeTab,
  openBugsCount,
  onOpenDrawer,
  onSelectTab,
  onOpenGuide,
}) => {
  const bn = language === 'bn';

  return (
    <nav
      aria-label={bn ? 'মোবাইল দ্রুত নেভিগেশন' : 'Mobile Quick Navigation'}
      className="sqa-glass fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-subtle)] sm:hidden"
    >
      <div className="grid h-14 grid-cols-4 items-center px-1 max-[480px]:h-[3.25rem] max-[480px]:px-0.5">
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[var(--text-muted)] active:scale-95 transition"
        >
          <LayoutGrid className="h-[18px] w-[18px] text-[var(--accent)]" aria-hidden="true" />
          <span className="text-[10px] max-[480px]:text-[9px] font-semibold tracking-tight whitespace-nowrap">
            {bn ? 'মডিউল' : 'Modules'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('suite')}
          className={`relative flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg active:scale-95 transition ${
            activeTab === 'suite' ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)] font-medium'
          }`}
        >
          {activeTab === 'suite' && (
            <>
              <motion.span
                layoutId="mobile-dock-bar"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute top-0 left-3.5 right-3.5 h-0.5 rounded-full bg-[var(--accent)]"
                aria-hidden="true"
              />
              <motion.span
                layoutId="mobile-dock-bg"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-x-2 inset-y-1 rounded-xl bg-[var(--accent-soft)]/70"
                aria-hidden="true"
              />
            </>
          )}
          <ClipboardCheck className="relative z-10 h-[18px] w-[18px]" aria-hidden="true" />
          <span className="relative z-10 text-[10px] max-[480px]:text-[9px] tracking-tight whitespace-nowrap">
            <span className="hidden min-[481px]:inline">{bn ? 'টেস্ট স্যুট' : 'Test Suite'}</span>
            <span className="min-[481px]:hidden">{bn ? 'স্যুট' : 'Suite'}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('bugs')}
          className={`relative flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg active:scale-95 transition ${
            activeTab === 'bugs' ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)] font-medium'
          }`}
        >
          {activeTab === 'bugs' && (
            <>
              <motion.span
                layoutId="mobile-dock-bar"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute top-0 left-3.5 right-3.5 h-0.5 rounded-full bg-[var(--accent)]"
                aria-hidden="true"
              />
              <motion.span
                layoutId="mobile-dock-bg"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-x-2 inset-y-1 rounded-xl bg-[var(--accent-soft)]/70"
                aria-hidden="true"
              />
            </>
          )}
          <div className="relative z-10">
            <Bug className="h-[18px] w-[18px]" aria-hidden="true" />
            {openBugsCount > 0 && (
              <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-extrabold text-white ring-2 ring-[var(--bg-surface)] shadow-xs tabular-nums">
                {openBugsCount > 99 ? '99+' : openBugsCount}
              </span>
            )}
          </div>
          <span className="relative z-10 text-[10px] max-[480px]:text-[9px] tracking-tight whitespace-nowrap">
            {bn ? 'বাগ লগ' : 'Bugs'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          className="flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[var(--text-muted)] active:scale-95 transition"
        >
          <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />
          <span className="text-[10px] max-[480px]:text-[9px] font-semibold tracking-tight whitespace-nowrap">
            {bn ? 'A–Z গাইড' : 'Guide'}
          </span>
        </button>
      </div>
    </nav>
  );
};
