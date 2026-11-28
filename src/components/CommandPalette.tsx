import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookOpen,
  Bug,
  Compass,
  CornerDownLeft,
  Keyboard,
  Languages,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  PanelLeft,
  RotateCcw,
  Search,
  Sliders,
  Sun,
  X,
} from 'lucide-react';
import { useSqa } from '../context/SqaContext';
import { DEFAULT_BUG_TOGGLES, THEMES } from '../config/sqaConfig';
import type { TabKey, ThemeName } from '../types/sqa';
import { MODULE_ICON_MAP, type NavTabItem } from './ModuleNavRail';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  availableTabs: NavTabItem[];
  onSelectTab: (key: TabKey) => void;
  onOpenGuide: () => void;
  onToggleScoreboard: () => void;
  onToggleSidebar: () => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  onOpenShortcuts?: () => void;
  onRestartTour?: () => void;
}

interface PaletteEntry {
  id: string;
  group: 'module' | 'action' | 'bug';
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  availableTabs,
  onSelectTab,
  onOpenGuide,
  onToggleScoreboard,
  onToggleSidebar,
  focusMode = false,
  onToggleFocusMode,
  onOpenShortcuts,
  onRestartTour,
}) => {
  const {
    language,
    toggleLanguage,
    theme,
    setTheme,
    appearance,
    toggleAppearance,
    isAdmin,
    isGuestMode,
    siteSettings,
    bugToggles,
    setBugToggles,
    resetGuestSandbox,
    bugs,
    showToast,
  } = useSqa();

  const bn = language === 'bn';
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const themeLocked = siteSettings.lock_theme && !isAdmin;
  const languageLocked = siteSettings.lock_language && !isAdmin;
  const canToggleBugs = isAdmin || siteSettings.allow_guest_bug_toggle;
  const activeBugsCount = [
    bugToggles.age17Bypass,
    bugToggles.resetNoOp,
    bugToggles.negativeQuantity,
    bugToggles.uiOverlapAndBrokenImage,
  ].filter(Boolean).length;

  const entries = useMemo<PaletteEntry[]>(() => {
    const items: PaletteEntry[] = [];

    for (const tab of availableTabs) {
      const Icon = MODULE_ICON_MAP[tab.key];
      items.push({
        id: `mod-${tab.key}`,
        group: 'module',
        label: `${tab.num} · ${bn ? tab.bn : tab.en}`,
        hint: bn ? tab.en : tab.bn,
        icon: <Icon className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          onSelectTab(tab.key);
          onClose();
        },
      });
    }

    if (!themeLocked) {
      items.push({
        id: 'act-appearance',
        group: 'action',
        label: bn
          ? appearance === 'dark'
            ? 'লাইট মোড চালু করুন'
            : 'ডার্ক মোড চালু করুন'
          : appearance === 'dark'
          ? 'Switch to Light Mode'
          : 'Switch to Dark Mode',
        hint: 'Appearance',
        icon:
          appearance === 'dark' ? (
            <Sun className="h-4 w-4 text-[var(--accent)]" />
          ) : (
            <Moon className="h-4 w-4 text-[var(--accent)]" />
          ),
        run: () => {
          toggleAppearance();
          onClose();
        },
      });

      (Object.keys(THEMES) as ThemeName[]).forEach((tKey) => {
        const meta = THEMES[tKey];
        const isCurrent = theme === tKey;
        items.push({
          id: `act-theme-${tKey}`,
          group: 'action',
          label: bn
            ? `থিম: ${meta.bn}${isCurrent ? ' (সক্রিয়)' : ''}`
            : `Theme: ${meta.en}${isCurrent ? ' (Active)' : ''}`,
          hint: 'Color Theme',
          icon: <Palette className="h-4 w-4 text-[var(--accent)]" />,
          run: () => {
            setTheme(tKey);
            showToast(bn ? `থিম পরিবর্তিত: ${meta.bn}` : `Theme switched: ${meta.en}`, 'info');
            onClose();
          },
        });
      });
    }

    if (!languageLocked) {
      items.push({
        id: 'act-language',
        group: 'action',
        label: bn ? 'ভাষা পরিবর্তন করুন (BN / EN)' : 'Switch Language (BN / EN)',
        hint: 'BN / EN',
        icon: <Languages className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          toggleLanguage();
          onClose();
        },
      });
    }

    if (canToggleBugs) {
      items.push({
        id: 'act-toggle-build',
        group: 'action',
        label:
          activeBugsCount === 0
            ? bn
              ? 'অনুশীলন মোড চালু করুন (Buggy Build v1.0)'
              : 'Switch to Practice Buggy Build (v1.0)'
            : bn
            ? 'সব বাগ ফিক্সড মোড চালু করুন (Fixed v1.1)'
            : 'Switch to Fixed Regression Build (v1.1)',
        hint: 'Sandbox Build',
        icon: <Sliders className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          if (activeBugsCount === 0) {
            setBugToggles(DEFAULT_BUG_TOGGLES);
            showToast(bn ? 'বাগ চালু (v1.0) মোড সক্রিয়।' : 'Switched to Buggy Build (v1.0).', 'info');
          } else {
            setBugToggles({
              age17Bypass: false,
              resetNoOp: false,
              negativeQuantity: false,
              uiOverlapAndBrokenImage: false,
            });
            showToast(bn ? 'ফিক্সড মোড (v1.1) সক্রিয়।' : 'Switched to Fixed Build (v1.1).');
          }
          onClose();
        },
      });
    }

    items.push(
      {
        id: 'act-guide',
        group: 'action',
        label: bn ? 'SQA A–Z থিওরি ও ইন্টারভিউ গাইড খুলুন' : 'Open SQA A–Z Theory & Interview Guide',
        hint: 'Glossary & Q&A',
        icon: <BookOpen className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          onOpenGuide();
          onClose();
        },
      },
      {
        id: 'act-scoreboard',
        group: 'action',
        label: bn ? 'QA অগ্রগতি স্কোরবোর্ড দেখুন/লুকান' : 'Toggle QA Progress Scoreboard',
        hint: 'Scoreboard',
        icon: <Award className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          onToggleScoreboard();
          onClose();
        },
      },
      {
        id: 'act-sidebar',
        group: 'action',
        label: bn ? 'সাইডবার সংকুচিত/বিস্তৃত করুন' : 'Collapse / Expand Sidebar Rail',
        hint: 'Layout',
        icon: <PanelLeft className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          onToggleSidebar();
          onClose();
        },
      }
    );

    if (onToggleFocusMode) {
      items.push({
        id: 'act-focus-mode',
        group: 'action',
        label: bn
          ? focusMode
            ? 'সাধারণ ড্যাশবোর্ড মোডে ফিরুন'
            : 'ফোকাস / থিয়েটার মোড চালু করুন'
          : focusMode
          ? 'Exit Focus / Theater Mode'
          : 'Enter Focus / Theater Mode',
        hint: 'Focus View',
        icon: focusMode ? (
          <Minimize2 className="h-4 w-4 text-[var(--accent)]" />
        ) : (
          <Maximize2 className="h-4 w-4 text-[var(--accent)]" />
        ),
        run: () => {
          onToggleFocusMode();
          onClose();
        },
      });
    }

    if (onOpenShortcuts) {
      items.push({
        id: 'act-shortcuts',
        group: 'action',
        label: bn ? 'কীবোর্ড শর্টকাট চিট-শিট (?)' : 'Keyboard Shortcuts Cheat Sheet (?)',
        hint: 'Shortcut ?',
        icon: <Keyboard className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          onOpenShortcuts();
          onClose();
        },
      });
    }

    if (onRestartTour) {
      items.push({
        id: 'act-tour',
        group: 'action',
        label: bn ? '৩-ধাপের দ্রুত শুরু ওয়াকথ্রু চালু করুন' : 'Show 3-Step Quick Start Walkthrough',
        hint: 'Onboarding',
        icon: <Compass className="h-4 w-4 text-[var(--accent)]" />,
        run: () => {
          onRestartTour();
          onClose();
        },
      });
    }

    if (isGuestMode) {
      items.push({
        id: 'act-reset-guest',
        group: 'action',
        label: bn ? 'গেস্ট স্যান্ডবক্স ডেমো রিসেট করুন' : 'Reset Guest Sandbox Demo Data',
        hint: 'Guest Sandbox',
        icon: <RotateCcw className="h-4 w-4 text-rose-500" />,
        run: () => {
          resetGuestSandbox();
          onClose();
        },
      });
    }

    for (const b of bugs.slice(0, 6)) {
      items.push({
        id: `bug-${b.bug_id}`,
        group: 'bug',
        label: `${b.bug_id} · ${b.bug_title}`,
        hint: `${b.severity} · ${b.status}`,
        icon: <Bug className="h-4 w-4 text-rose-500" />,
        run: () => {
          onSelectTab('bugs');
          onClose();
        },
      });
    }

    return items;
  }, [
    availableTabs,
    bn,
    themeLocked,
    theme,
    setTheme,
    appearance,
    languageLocked,
    canToggleBugs,
    activeBugsCount,
    isGuestMode,
    bugs,
    focusMode,
    onSelectTab,
    onClose,
    toggleAppearance,
    toggleLanguage,
    setBugToggles,
    showToast,
    onOpenGuide,
    onToggleScoreboard,
    onToggleSidebar,
    onToggleFocusMode,
    onOpenShortcuts,
    onRestartTour,
    resetGuestSandbox,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.label.toLowerCase().includes(q) ||
        e.hint.toLowerCase().includes(q) ||
        e.group.toLowerCase().includes(q)
    );
  }, [entries, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[selectedIdx]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIdx, open]);

  const groupedEntries = useMemo(() => {
    const groups: Array<{ key: PaletteEntry['group']; title: string; items: Array<{ entry: PaletteEntry; flatIdx: number }> }> = [
      { key: 'module', title: bn ? 'মডিউল নেভিগেশন' : 'Modules', items: [] },
      { key: 'action', title: bn ? 'দ্রুত অ্যাকশন ও থিম' : 'Quick Actions', items: [] },
      { key: 'bug', title: bn ? 'সক্রিয় বাগ প্রতিবেদন' : 'Active Bug Reports', items: [] },
    ];
    filtered.forEach((entry, flatIdx) => {
      const target = groups.find((g) => g.key === entry.group);
      if (target) target.items.push({ entry, flatIdx });
    });
    return groups.filter((g) => g.items.length > 0);
  }, [filtered, bn]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[selectedIdx]) {
      e.preventDefault();
      filtered[selectedIdx].run();
    }
  };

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
          aria-label={bn ? 'কুইক কমান্ড প্যালেট' : 'Quick Command Palette'}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 backdrop-blur-xs px-3 pt-[10vh] sm:px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
            className="sqa-surface w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  bn
                    ? 'মডিউল, অ্যাকশন বা বাগ খুঁজুন… (যেমন: SQL, Bug, Dark, Guide)'
                    : 'Jump to module, run action, or search bugs…'
                }
                className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label={bn ? 'সার্চ মুছুন' : 'Clear search'}
                  className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  {bn ? 'মুছুন' : 'Clear'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                className="sqa-subtle inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="sqa-scroll max-h-[58dvh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                  {bn ? 'কোনো মডিউল বা কমান্ড মেলেনি।' : 'No matching modules or commands.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {groupedEntries.map((group) => (
                    <div key={group.key} className="space-y-0.5">
                      <div className="flex items-center justify-between px-3 py-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                        <span>{group.title}</span>
                        <span className="font-mono tabular-nums">{group.items.length}</span>
                      </div>
                      {group.items.map(({ entry: item, flatIdx }) => {
                        const active = flatIdx === selectedIdx;
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              itemRefs.current[flatIdx] = el;
                            }}
                            type="button"
                            onMouseEnter={() => setSelectedIdx(flatIdx)}
                            onClick={item.run}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition ${
                              active
                                ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                                : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="shrink-0">{item.icon}</span>
                              <span className="truncate font-semibold text-[var(--text-primary)]">
                                {(() => {
                                  const q = query.trim();
                                  if (!q) return item.label;
                                  const idxMatch = item.label.toLowerCase().indexOf(q.toLowerCase());
                                  if (idxMatch === -1) return item.label;
                                  return (
                                    <>
                                      {item.label.slice(0, idxMatch)}
                                      <mark className="rounded bg-[var(--accent)]/20 px-0.5 text-[var(--accent)] font-bold">
                                        {item.label.slice(idxMatch, idxMatch + q.length)}
                                      </mark>
                                      {item.label.slice(idxMatch + q.length)}
                                    </>
                                  );
                                })()}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="hidden font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                                {item.hint}
                              </span>
                              {active && <CornerDownLeft className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 font-mono text-[10px] text-[var(--text-muted)]">
              <span>↑↓ {bn ? 'নির্বাচন' : 'Navigate'} · Enter {bn ? 'খুলুন' : 'Open'}</span>
              <span className="tabular-nums">
                {filtered.length}/{entries.length} · Esc {bn ? 'বন্ধ' : 'Close'}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
