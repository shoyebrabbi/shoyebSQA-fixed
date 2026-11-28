import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Moon, Palette, Sun } from 'lucide-react';
import { THEMES } from '../config/sqaConfig';
import { useSqa } from '../context/SqaContext';
import type { ThemeName } from '../types/sqa';

export const THEME_SWATCHES: Record<ThemeName, { bg: string; surface: string; accent: string; accent2: string }> = {
  aurora: {
    bg: '#040d17',
    surface: '#0a182a',
    accent: '#10b981',
    accent2: '#06b6d4',
  },
  'midnight-violet': {
    bg: '#080513',
    surface: '#120c25',
    accent: '#a855f7',
    accent2: '#ec4899',
  },
  'arctic-light': {
    bg: '#eef4fa',
    surface: '#ffffff',
    accent: '#087f8c',
    accent2: '#0284c7',
  },
};

export const ThemeSwatchMenu: React.FC = () => {
  const { language, theme, setTheme, appearance, toggleAppearance, isAdmin, siteSettings } = useSqa();
  const bn = language === 'bn';
  const themeLocked = siteSettings.lock_theme && !isAdmin;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentSwatch = THEME_SWATCHES[theme];
  const currentMeta = THEMES[theme];

  return (
    <div ref={rootRef} className="relative hidden md:block">
      <button
        type="button"
        disabled={themeLocked}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={bn ? 'রঙের থিম প্রিভিউ ও নির্বাচন' : 'Theme Swatch Selector'}
        onClick={() => setOpen((v) => !v)}
        className="sqa-subtle inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition hover:border-[var(--accent)] disabled:opacity-50"
      >
        <span className="inline-flex items-center -space-x-1" aria-hidden="true">
          <span
            className="h-3.5 w-3.5 rounded-full border border-white/30 shadow-xs"
            style={{ backgroundColor: currentSwatch.accent }}
          />
          <span
            className="h-3.5 w-3.5 rounded-full border border-white/30 shadow-xs"
            style={{ backgroundColor: currentSwatch.accent2 }}
          />
        </span>
        <span className="hidden max-w-[104px] truncate xl:inline">
          {bn ? currentMeta.bn : currentMeta.en}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="sqa-surface absolute right-0 top-11 z-50 w-64 rounded-2xl p-3 shadow-2xl space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                <Palette className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>{bn ? 'স্টুডিও থিম প্রিসেট' : 'Studio Theme Presets'}</span>
              </span>
              <button
                type="button"
                onClick={toggleAppearance}
                className="sqa-subtle inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold hover:border-[var(--accent)]"
              >
                {appearance === 'dark' ? (
                  <Sun className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                ) : (
                  <Moon className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{bn ? (appearance === 'dark' ? 'দিন' : 'রাত') : appearance === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {(Object.keys(THEMES) as ThemeName[]).map((key) => {
                const meta = THEMES[key];
                const sw = THEME_SWATCHES[key];
                const active = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => {
                      setTheme(key);
                      setOpen(false);
                    }}
                    className={`relative flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? 'font-bold text-[var(--text-primary)]'
                        : 'hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="theme-swatch-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)]"
                      />
                    )}
                    <div className="relative z-10 flex min-w-0 items-center gap-2.5">
                      {/* Mini UI Card Preview Tile */}
                      <span
                        className="relative flex h-8 w-11 shrink-0 flex-col justify-between overflow-hidden rounded-lg border border-black/20 p-1 shadow-xs"
                        style={{ backgroundColor: sw.bg }}
                        aria-hidden="true"
                      >
                        <span
                          className="h-1.5 w-full rounded-xs"
                          style={{ backgroundColor: sw.surface }}
                        />
                        <span className="flex items-center justify-between gap-1">
                          <span
                            className="h-1.5 w-5 rounded-full"
                            style={{ backgroundColor: sw.accent }}
                          />
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: sw.accent2 }}
                          />
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p className="truncate">{bn ? meta.bn : meta.en}</p>
                        <p className="font-mono text-[10px] font-normal text-[var(--text-muted)]">
                          {meta.mode === 'dark' ? (bn ? 'ডার্ক অপ্টিমাইজড' : 'Dark Optimized') : bn ? 'লাইট অপ্টিমাইজড' : 'Light Optimized'}
                        </p>
                      </div>
                    </div>
                    {active && <Check className="relative z-10 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
