import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Keyboard, X } from 'lucide-react';
import { useSqa } from '../context/SqaContext';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  const { language } = useSqa();
  const bn = language === 'bn';

  const shortcuts: Array<{ keys: string[]; bn: string; en: string }> = [
    { keys: ['Ctrl', 'K'], bn: 'কুইক কমান্ড প্যালেট খুলুন (সব মডিউল ও বাগ খুঁজুন)', en: 'Open Quick Command Palette (jump to any module or bug)' },
    { keys: ['?'], bn: 'এই কীবোর্ড শর্টকাট চিট-শিট দেখান / লুকান', en: 'Toggle this Keyboard Shortcuts Cheat Sheet' },
    { keys: ['←', '→'], bn: 'সাইডবার মডিউল ট্যাবের মধ্যে দ্রুত নেভিগেট করুন', en: 'Navigate between focused module tabs' },
    { keys: ['Ctrl', 'Enter'], bn: 'SQL Query Playground-এ কুয়েরি চালান', en: 'Execute query inside SQL Query Playground' },
    { keys: ['Esc'], bn: 'খোলা ড্রয়ার, পপওভার বা মোডাল বন্ধ করুন', en: 'Dismiss active modal, palette, or drawer' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={bn ? 'কীবোর্ড শর্টকাট' : 'Keyboard Shortcuts'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="sqa-instrument-deck w-full max-w-md rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-sm font-bold">
                  {bn ? 'কীবোর্ড শর্টকাট (Keyboard Shortcuts)' : 'Keyboard Shortcuts'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                className="sqa-subtle inline-flex h-8 w-8 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              {shortcuts.map((sc, idx) => (
                <div
                  key={idx}
                  className="sqa-subtle flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs transition hover:border-[var(--accent)]/45"
                >
                  <span className="min-w-0 flex-1 text-[var(--text-primary)]">
                    {bn ? sc.bn : sc.en}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {sc.keys.map((k, kIdx) => (
                      <React.Fragment key={k}>
                        {kIdx > 0 && <span className="text-[10px] text-[var(--text-muted)]">+</span>}
                        <kbd className="sqa-surface rounded-md border border-b-2 border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent)] shadow-xs">
                          {k}
                        </kbd>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[var(--text-muted)]">
              {bn
                ? 'টিপস: যেকোনো জায়গায় ? (প্রশ্নবোধক) কী চাপলে এই চিট-শিট দ্রুত খুলে যাবে।'
                : 'Tip: Press ? outside text inputs anytime to open or close this cheat sheet.'}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
