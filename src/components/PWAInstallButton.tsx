import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/sqa';

export const PWAInstallButton: React.FC<{ language: Language }> = ({ language }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showIOSGuide]);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        data-button-cms-key="btn-pwa-install"
        className="sqa-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{language === 'bn' ? 'ইনস্টল' : 'Install'}</span>
      </button>
    );
  }

  if (isIOS) {
    const bn = language === 'bn';
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          data-button-cms-key="btn-pwa-ios"
          className="sqa-subtle inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 hover:border-[var(--accent)]"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span>{bn ? 'iOS ইনস্টল' : 'Install iOS'}</span>
        </button>

        <AnimatePresence>
          {showIOSGuide && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setShowIOSGuide(false)}
              role="dialog"
              aria-modal="true"
              aria-label={bn ? 'iOS ইনস্টল নির্দেশিকা' : 'iOS Install Guide'}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="sqa-surface w-full max-w-sm rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    <h3 className="text-sm sm:text-base font-bold">
                      {bn ? 'iPhone / iPad-এ ইনস্টল করুন' : 'Install on iPhone / iPad'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                    className="sqa-subtle inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="sqa-subtle flex items-start gap-3 rounded-xl p-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Share className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold">
                        {bn ? 'ধাপ ১ · Share বাটন' : 'Step 1 · Share Button'}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[var(--text-muted)]">
                        {bn
                          ? 'Safari ব্রাউজারের নিচের বা উপরের টুলবারের Share আইকনে ট্যাপ করুন।'
                          : 'Tap the Share icon in the Safari browser toolbar.'}
                      </p>
                    </div>
                  </div>

                  <div className="sqa-subtle flex items-start gap-3 rounded-xl p-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <PlusSquare className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold">
                        {bn ? 'ধাপ ২ · হোম স্ক্রিনে যোগ' : 'Step 2 · Add to Home Screen'}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[var(--text-muted)]">
                        {bn
                          ? 'মেনু নিচে স্ক্রল করে "Add to Home Screen"-এ ট্যাপ করে কনফার্ম করুন।'
                          : 'Scroll down the sheet and tap "Add to Home Screen", then confirm.'}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="sqa-btn-primary w-full rounded-xl py-2.5 text-xs font-bold"
                >
                  {bn ? 'বুঝেছি, বন্ধ করুন' : 'Got It, Close'}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return null;
};
