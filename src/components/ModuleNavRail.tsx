import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bot,
  Bug,
  ChevronDown,
  ClipboardCheck,
  Database,
  LayoutGrid,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sliders,
  Sparkles,
  UserCheck,
  Webhook,
  X,
  Zap,
} from 'lucide-react';
import { TAB_CATEGORIES } from '../config/sqaConfig';
import type { Language, TabCategory, TabKey } from '../types/sqa';

export interface NavTabItem {
  key: TabKey;
  num: string;
  bn: string;
  en: string;
  category: TabCategory;
  adminOnly?: boolean;
}

export const MODULE_ICON_MAP: Record<TabKey, React.FC<{ className?: string }>> = {
  registration: UserCheck,
  orders: ShoppingCart,
  ui: LayoutGrid,
  suite: ClipboardCheck,
  api: Webhook,
  database: Database,
  security: ShieldCheck,
  bugs: Bug,
  automation: Bot,
  'edge-cases': Zap,
  'ai-copilot': Sparkles,
  admin: Sliders,
};

interface ModuleNavRailProps {
  language: Language;
  availableTabs: NavTabItem[];
  activeTab: TabKey;
  collapsed?: boolean;
  openBugsCount?: number;
  layoutNamespace?: string;
  onSelect: (key: TabKey) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => void;
  setTabRef: (key: TabKey, el: HTMLButtonElement | null) => void;
}

export const ModuleNavRail: React.FC<ModuleNavRailProps> = ({
  language,
  availableTabs,
  activeTab,
  collapsed = false,
  openBugsCount = 0,
  layoutNamespace = 'desktop',
  onSelect,
  onKeyDown,
  setTabRef,
}) => {
  const bn = language === 'bn';
  const [navFilter, setNavFilter] = useState('');
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  const normalizedFilter = navFilter.trim().toLowerCase();
  const visibleTabs = useMemo(() => {
    if (!normalizedFilter) return availableTabs;
    return availableTabs.filter(
      (t) =>
        t.num.toLowerCase().includes(normalizedFilter) ||
        t.bn.toLowerCase().includes(normalizedFilter) ||
        t.en.toLowerCase().includes(normalizedFilter) ||
        t.key.toLowerCase().includes(normalizedFilter)
    );
  }, [availableTabs, normalizedFilter]);

  const toggleCategory = (catKey: string) => {
    setCollapsedCats((prev) => ({ ...prev, [catKey]: !prev[catKey] }));
  };

  return (
    <div className={collapsed ? 'space-y-3' : 'space-y-3.5'}>
      {!collapsed && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={navFilter}
            onChange={(e) => setNavFilter(e.target.value)}
            aria-label={bn ? 'মডিউল খুঁজুন' : 'Filter modules'}
            placeholder={bn ? 'মডিউল খুঁজুন…' : 'Filter modules…'}
            className="sqa-input min-h-[32px] h-8 w-full pl-8 pr-7 text-xs"
          />
          {navFilter && (
            <button
              type="button"
              onClick={() => setNavFilter('')}
              aria-label={bn ? 'ফিল্টার মুছুন' : 'Clear filter'}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {!collapsed && normalizedFilter && (
        <div className="flex items-center justify-between px-1 font-mono text-[10px] font-semibold text-[var(--accent)] tabular-nums">
          <span>{bn ? 'খোঁজার ফলাফল' : 'Matches'}</span>
          <span>{visibleTabs.length} / {availableTabs.length}</span>
        </div>
      )}

      {visibleTabs.length === 0 && !collapsed ? (
        <p className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">
          {bn ? 'কোনো মডিউল পাওয়া যায়নি।' : 'No matching modules.'}
        </p>
      ) : (
        TAB_CATEGORIES.map((cat) => {
          const items = visibleTabs.filter((t) => t.category === cat.key);
          if (items.length === 0) return null;
          const isCatCollapsed = !collapsed && !normalizedFilter && Boolean(collapsedCats[cat.key]);

          return (
            <div key={cat.key}>
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.key)}
                  aria-expanded={!isCatCollapsed}
                  className="mb-1 flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-left text-[11px] font-semibold tracking-wide text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{bn ? cat.bn : cat.en}</span>
                    <span className="font-mono text-[10px] opacity-60 tabular-nums">({items.length})</span>
                  </span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 transition-transform duration-150 ${isCatCollapsed ? '-rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <div className="mx-auto my-2 h-px w-6 bg-[var(--border-subtle)]" aria-hidden="true" />
              )}

              <AnimatePresence initial={false}>
                {!isCatCollapsed && (
                  <motion.div
                    initial={collapsed ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-1 overflow-hidden"
                  >
                  {items.map((tab) => {
                    const idx = availableTabs.findIndex((t) => t.key === tab.key);
                    const selected = activeTab === tab.key;
                    const Icon = MODULE_ICON_MAP[tab.key];
                    const label = bn ? tab.bn : tab.en;
                    const showBugCount = tab.key === 'bugs' && openBugsCount > 0;

                    return (
                      <button
                        key={tab.key}
                        ref={(el) => setTabRef(tab.key, el)}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-label={`${tab.num} · ${label}`}
                        title={collapsed ? `${tab.num} · ${label}` : undefined}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => onSelect(tab.key)}
                        onKeyDown={(e) => onKeyDown(e, idx)}
                        className={`group relative flex w-full items-center transition-colors duration-150 ${
                          collapsed
                            ? 'min-h-[42px] justify-center rounded-xl px-2 py-2'
                            : 'min-h-[38px] gap-2.5 rounded-xl px-2.5 py-2 text-left'
                        } ${
                          selected
                            ? 'text-[var(--accent-on)] font-semibold'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] font-medium'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId={`sqa-nav-pill-${layoutNamespace}`}
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="sqa-btn-primary absolute inset-0 rounded-xl shadow-sm"
                            aria-hidden="true"
                          />
                        )}

                        <Icon
                          className={`relative z-10 h-4 w-4 shrink-0 transition-transform duration-150 ${
                            selected ? 'scale-105' : 'text-[var(--accent)] group-hover:scale-105'
                          }`}
                          aria-hidden="true"
                        />

                        {!collapsed && (
                          <>
                            <span className="relative z-10 min-w-0 flex-1 truncate text-xs">{label}</span>
                            {showBugCount ? (
                              <span
                                className={`relative z-10 font-mono text-[10px] font-bold tabular-nums ${
                                  selected ? 'opacity-95' : 'text-rose-600 dark:text-rose-300'
                                }`}
                              >
                                {openBugsCount}
                              </span>
                            ) : (
                              <span
                                className={`relative z-10 font-mono text-[10px] tabular-nums ${
                                  selected ? 'opacity-80' : 'opacity-55'
                                }`}
                              >
                                {tab.num}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })
      )}
    </div>
  );
};
