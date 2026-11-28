/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  Award,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Database,
  Keyboard,
  LogOut,
  Maximize2,
  Megaphone,
  Menu,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { DEFAULT_BUG_TOGGLES, STORAGE_KEYS, SUITE_CASES, TAB_CATEGORIES, TAB_META, THEMES } from './config/sqaConfig';
import { SqaProvider, useSqa } from './context/SqaContext';
import { bnNumber, getErrorMessage } from './lib/formatters';
import { supabase } from './lib/supabaseClient';
import type { TabKey, ThemeName } from './types/sqa';
import { AuthScreen } from './components/AuthScreen';
import { BrandTitle } from './components/BrandTitle';
import { ChallengeScoreboard } from './components/ChallengeScoreboard';
import { CommandPalette } from './components/CommandPalette';
import { MobileBottomDock } from './components/MobileBottomDock';
import { ModuleNavRail } from './components/ModuleNavRail';
import { OfflineBanner } from './components/OfflineBanner';
import { OnboardingTour } from './components/OnboardingTour';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SharePanel } from './components/SharePanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SqaGuideModal } from './components/SqaGuideModal';
import { SqaPipelineMap } from './components/SqaPipelineMap';
import { THEME_SWATCHES, ThemeSwatchMenu } from './components/ThemeSwatchMenu';
import { RadialGauge } from './components/ui/MotionPrimitives';
import { AdminModule } from './components/modules/AdminModule';
import { AiCopilotModule } from './components/modules/AiCopilotModule';
import { ApiSandboxModule } from './components/modules/ApiSandboxModule';
import { AutomationModule } from './components/modules/AutomationModule';
import { BugsModule } from './components/modules/BugsModule';
import { DatabaseModule } from './components/modules/DatabaseModule';
import { EdgeCasesModule } from './components/modules/EdgeCasesModule';
import { OrdersModule } from './components/modules/OrdersModule';
import { RegistrationModule } from './components/modules/RegistrationModule';
import { SecurityPerfModule } from './components/modules/SecurityPerfModule';
import { TestSuiteModule } from './components/modules/TestSuiteModule';
import { UiAuditModule } from './components/modules/UiAuditModule';

const DashboardShell: React.FC = () => {
  const {
    language,
    toggleLanguage,
    theme,
    setTheme,
    appearance,
    toggleAppearance,
    activeTab,
    setActiveTab,
    authUser,
    isAdmin,
    isGuestMode,
    leaveGuestMode,
    resetGuestSandbox,
    users,
    orders,
    bugs,
    suiteResults,
    siteSettings,
    componentStyles,
    bugToggles,
    setBugToggles,
    visiblePublicTabs,
    toasts,
    announcementDismissed,
    setAnnouncementDismissed,
    inlineCmsEnabled,
    setInlineCmsEnabled,
    updateContentOverride,
    showToast,
    dismissToast,
  } = useSqa();

  const bn = language === 'bn';
  const [shareOpen, setShareOpen] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sqa-onboarding-dismissed') !== '1';
    } catch {
      return false;
    }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Design variant switch (top bar): 'classic' = current look (default),
  // 'polished' = subtle refined variant — same layout, nothing moved.
  const [designVariant, setDesignVariant] = useState<'classic' | 'polished'>(() => {
    try {
      return localStorage.getItem('sqa-design-variant') === 'polished' ? 'polished' : 'classic';
    } catch {
      return 'classic';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.design = designVariant;
    try {
      localStorage.setItem('sqa-design-variant', designVariant);
    } catch {
      // Ignore storage failures
    }
  }, [designVariant]);
  const [focusMode, setFocusMode] = useState(false);
  const [bugCustomizerOpen, setBugCustomizerOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [inlineDraft, setInlineDraft] = useState<{ key: string; bn: string; en: string } | null>(null);
  const [savingInline, setSavingInline] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const el = mobileTabRefs.current[activeTab];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setShowScrollTop(y > 360);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, y / maxScroll)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dismissTour = () => {
    setTourOpen(false);
    try {
      localStorage.setItem('sqa-onboarding-dismissed', '1');
    } catch {
      // Ignore storage failures
    }
  };

  const availableTabs = useMemo(() => {
    const allowed: TabKey[] = isAdmin ? [...visiblePublicTabs, 'admin'] : [...visiblePublicTabs];
    return TAB_META.filter((tab) => allowed.includes(tab.key));
  }, [isAdmin, visiblePublicTabs]);

  useEffect(() => {
    if (!availableTabs.some((t) => t.key === activeTab) && availableTabs[0]) {
      setActiveTab(availableTabs[0].key);
    }
  }, [availableTabs, activeTab, setActiveTab]);

  // Global Keyboard Shortcuts: Ctrl/Cmd+K (Command Palette), ? (Shortcuts), Escape (Dismiss)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !target?.isContentEditable) {
          e.preventDefault();
          setShortcutsOpen((v) => !v);
          return;
        }
      }
      if (e.key === 'Escape') {
        setInlineDraft(null);
        setMobileNavOpen(false);
        setGuideOpen(false);
        setPaletteOpen(false);
        setShortcutsOpen(false);
        setScoreboardOpen(false);
        setShareOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Global Inline Click-to-Edit CMS listener for Admins
  useEffect(() => {
    if (!inlineCmsEnabled || !isAdmin || isGuestMode) return;
    const handleClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest('[data-cms-key]') as HTMLElement | null;
      if (!target) return;
      const key = target.getAttribute('data-cms-key');
      if (!key) return;
      event.preventDefault();
      event.stopPropagation();
      const currentBn = siteSettings.content_overrides.bn[key] ?? target.textContent?.trim() ?? '';
      const currentEn = siteSettings.content_overrides.en[key] ?? target.textContent?.trim() ?? '';
      setInlineDraft({ key, bn: currentBn, en: currentEn });
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [inlineCmsEnabled, isAdmin, isGuestMode, siteSettings.content_overrides]);

  if (!authUser && !isGuestMode) {
    return (
      <>
        <AuthScreen />
        <OfflineBanner language={language} />
      </>
    );
  }

  const themeLocked = siteSettings.lock_theme && !isAdmin;
  const languageLocked = siteSettings.lock_language && !isAdmin;
  const rawAnnouncement = (bn ? siteSettings.announcement_bn : siteSettings.announcement_en).trim();

  const isLegacyGuestPrompt = /click guest mode below|guest mode বাটনে ক্লিক|without login/i.test(rawAnnouncement);
  const showAnnouncement =
    siteSettings.show_announcement &&
    !announcementDismissed &&
    Boolean(rawAnnouncement) &&
    !isLegacyGuestPrompt;

  const openBugsCount = bugs.filter((b) => b.status === 'Open' || b.status === 'In Progress').length;
  const suitePercent = Math.round((suiteResults.size / SUITE_CASES.length) * 100);

  const activeTabIndex = Math.max(
    0,
    availableTabs.findIndex((t) => t.key === activeTab)
  );
  const currentTabMeta = availableTabs[activeTabIndex] ?? availableTabs[0];
  const currentCategoryMeta = TAB_CATEGORIES.find((c) => c.key === currentTabMeta?.category);
  const prevTab = activeTabIndex > 0 ? availableTabs[activeTabIndex - 1] : null;
  const nextTab = activeTabIndex < availableTabs.length - 1 ? availableTabs[activeTabIndex + 1] : null;

  const handleSignOut = async () => {
    if (isGuestMode) {
      leaveGuestMode();
      if (authUser) {
        await supabase.auth.signOut().catch(() => {});
      }
      return;
    }
    await supabase.auth.signOut();
    showToast(bn ? 'সফলভাবে সাইন আউট হয়েছে।' : 'Signed out successfully.');
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    let nextIndex = currentIndex;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIndex = (currentIndex + 1) % availableTabs.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIndex = (currentIndex - 1 + availableTabs.length) % availableTabs.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = availableTabs.length - 1;
    const nextItem = availableTabs[nextIndex];
    if (nextItem) {
      setActiveTab(nextItem.key);
      tabRefs.current[nextItem.key]?.focus();
    }
  };

  const handleSaveInlineCms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineDraft) return;
    setSavingInline(true);
    try {
      updateContentOverride(inlineDraft.key, inlineDraft.bn, inlineDraft.en);
      const nextOverrides = {
        bn: { ...siteSettings.content_overrides.bn, [inlineDraft.key]: inlineDraft.bn },
        en: { ...siteSettings.content_overrides.en, [inlineDraft.key]: inlineDraft.en },
      };
      localStorage.setItem(STORAGE_KEYS.CONTENT_CMS, JSON.stringify(nextOverrides));
      const { error } = await supabase
        .from('sqa_site_settings')
        .update({
          content_overrides: nextOverrides,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);
      if (error) {
        const msg = String(error.message || '');
        if (/42703|PGRST204|column.*does not exist/i.test(msg)) {
          const { error: compErr } = await supabase
            .from('sqa_component_style_settings')
            .update({
              component_overrides: {
                ...componentStyles,
                __site_content: nextOverrides,
                __site_themes: siteSettings.theme_overrides,
                __allow_guest_bug_toggle: siteSettings.allow_guest_bug_toggle,
              },
            })
            .eq('id', 1);
          if (compErr) throw compErr;
        } else {
          throw error;
        }
      }
      showToast(bn ? 'ইনলাইন টেক্সট সংরক্ষিত হয়েছে।' : 'Inline text saved.');
      setInlineDraft(null);
    } catch (error) {
      showToast(getErrorMessage(error, 'Inline CMS save failed'), 'error');
    } finally {
      setSavingInline(false);
    }
  };

  const renderActiveModule = () => {
    switch (activeTab) {
      case 'registration':
        return <RegistrationModule />;
      case 'orders':
        return <OrdersModule />;
      case 'ui':
        return <UiAuditModule />;
      case 'suite':
        return <TestSuiteModule />;
      case 'api':
        return <ApiSandboxModule />;
      case 'database':
        return <DatabaseModule />;
      case 'security':
        return <SecurityPerfModule />;
      case 'bugs':
        return <BugsModule />;
      case 'automation':
        return <AutomationModule />;
      case 'edge-cases':
        return <EdgeCasesModule />;
      case 'ai-copilot':
        return <AiCopilotModule />;
      case 'admin':
        return <AdminModule />;
      default:
        return <RegistrationModule />;
    }
  };

  const selectModule = (key: TabKey) => {
    setActiveTab(key);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col">
      {/* Studio Top Bar */}
      <header className="sqa-glass sticky top-0 z-30 border-b border-[var(--border-subtle)]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-5 sm:py-2.5 lg:px-7">
          {/* Left Zone */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label={bn ? 'মডিউল মেনু' : 'Module Navigation'}
              className="sqa-subtle inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={
                sidebarCollapsed
                  ? bn
                    ? 'সাইডবার বড় করুন'
                    : 'Expand Sidebar'
                  : bn
                  ? 'সাইডবার ছোট করুন'
                  : 'Collapse Sidebar'
              }
              aria-label={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className="sqa-subtle hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg md:inline-flex hover:border-[var(--accent)]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-extrabold tracking-tight sm:text-base lg:text-lg">
                <BrandTitle
                  language={language}
                  componentStyles={componentStyles}
                  themeOverrides={siteSettings.theme_overrides}
                  isDark={appearance === 'dark'}
                />
              </h1>
              <p className="hidden truncate text-[11px] text-[var(--text-muted)] sm:block">
                {isGuestMode
                  ? bn
                    ? 'অতিথি সেশন · ব্রাউজার ট্যাবে সংরক্ষিত'
                    : 'Guest Sandbox · Saved in current tab'
                  : `${authUser?.email ?? ''}${isAdmin ? (bn ? ' · অ্যাডমিন' : ' · Admin') : ''}`}
              </p>
            </div>
          </div>

          {/* Right Zone */}
          <div className="flex shrink-0 items-center justify-end gap-1.5 lg:gap-2">
            {/* Global Quick Command Trigger (Ctrl+K) */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title={bn ? 'দ্রুত খুঁজুন (Ctrl+K)' : 'Quick Jump (Ctrl+K)'}
              aria-label={bn ? 'দ্রুত খুঁজুন (Ctrl+K)' : 'Quick Jump (Ctrl+K)'}
              className="sqa-subtle inline-flex h-9 w-9 items-center justify-center gap-2 rounded-lg text-xs font-medium text-[var(--text-muted)] whitespace-nowrap shrink-0 hover:border-[var(--accent)] hover:text-[var(--text-primary)] lg:w-auto lg:px-2.5"
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden lg:inline">{bn ? 'খুঁজুন' : 'Search'}</span>
              <kbd className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-primary)] shadow-[0_1.5px_0_var(--border-subtle)] xl:inline">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              data-button-cms-key="btn-sqa-guide"
              title={bn ? 'SQA A–Z থিওরি ও ইন্টারভিউ গাইড' : 'SQA A–Z Theory & Interview Guide'}
              aria-label={bn ? 'SQA A–Z গাইড' : 'SQA A–Z Guide'}
              className="sqa-subtle hidden h-9 w-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 sm:inline-flex xl:w-auto xl:px-3"
            >
              <BookOpen className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">{bn ? 'A–Z গাইড' : 'A–Z Guide'}</span>
            </button>

            <button
              type="button"
              onClick={() => setScoreboardOpen((v) => !v)}
              data-button-cms-key="btn-scoreboard"
              title={bn ? 'QA অগ্রগতি স্কোরবোর্ড' : 'QA Progress Scoreboard'}
              aria-label={bn ? 'QA অগ্রগতি' : 'QA Progress'}
              className="sqa-subtle hidden h-9 w-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 sm:inline-flex xl:w-auto xl:px-3"
            >
              <Award className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">{bn ? 'QA অগ্রগতি' : 'QA Progress'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen((v) => !v)}
              data-button-cms-key="btn-share"
              title={bn ? 'শেয়ার করুন' : 'Share'}
              aria-label={bn ? 'শেয়ার' : 'Share'}
              className="sqa-subtle hidden h-9 w-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 sm:inline-flex xl:w-auto xl:px-3"
            >
              <Share2 className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">{bn ? 'শেয়ার' : 'Share'}</span>
            </button>

            <div className="hidden lg:block">
              <PWAInstallButton language={language} />
            </div>

            <button
              type="button"
              disabled={themeLocked}
              onClick={toggleAppearance}
              aria-pressed={appearance === 'light'}
              data-button-cms-key="btn-header-appearance"
              title={bn ? 'দিন/রাত পরিবর্তন' : 'Toggle Light/Dark'}
              aria-label={bn ? 'দিন/রাত পরিবর্তন' : 'Toggle Light/Dark'}
              className="sqa-subtle inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-50 lg:w-auto lg:px-2.5"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={appearance}
                  initial={{ opacity: 0, rotate: -35, scale: 0.75 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 35, scale: 0.75 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-flex items-center justify-center"
                >
                  {appearance === 'dark' ? (
                    <Sun className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Moon className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </motion.span>
              </AnimatePresence>
              <span className="hidden lg:inline">{bn ? (appearance === 'dark' ? 'দিন' : 'রাত') : appearance === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              disabled={languageLocked}
              onClick={toggleLanguage}
              data-button-cms-key="btn-header-language"
              aria-label={bn ? 'ভাষা পরিবর্তন (BN / EN)' : 'Switch Language (BN / EN)'}
              className="sqa-subtle inline-flex h-9 items-center gap-0.5 rounded-lg p-1 font-mono text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {(['bn', 'en'] as const).map((langKey) => {
                const active = language === langKey;
                return (
                  <span
                    key={langKey}
                    className={`relative rounded-md px-2 py-1 text-[11px] font-bold uppercase transition-colors ${
                      active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="header-lang-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="sqa-surface absolute inset-0 rounded-md shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{langKey}</span>
                  </span>
                );
              })}
            </button>

            <ThemeSwatchMenu />

            {/* Design variant switch: আগের ডিজাইন (Classic, default) / নতুন ডিজাইন (Polished) */}
            <div
              role="group"
              aria-label={bn ? 'ডিজাইন বেছে নিন' : 'Choose design'}
              title={bn ? 'ডিজাইন: আগের / নতুন' : 'Design: Classic / New'}
              className="sqa-subtle inline-flex h-9 items-center gap-0.5 rounded-lg p-1 font-mono text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {(
                [
                  ['classic', bn ? 'আগের' : 'Classic'],
                  ['polished', bn ? 'নতুন' : 'New'],
                ] as const
              ).map(([key, label]) => {
                const active = designVariant === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDesignVariant(key)}
                    aria-pressed={active}
                    className={`relative rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                      active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="header-design-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="sqa-surface absolute inset-0 rounded-md shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title={bn ? 'কীবোর্ড শর্টকাট (?)' : 'Keyboard Shortcuts (?)'}
              aria-label={bn ? 'কীবোর্ড শর্টকাট' : 'Keyboard Shortcuts'}
              className="sqa-subtle hidden h-9 w-9 items-center justify-center rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 hover:border-[var(--accent)] sm:inline-flex"
            >
              <Keyboard className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              data-button-cms-key="btn-sign-out"
              aria-label={isGuestMode ? (bn ? 'গেস্ট বন্ধ' : 'Exit Guest') : bn ? 'সাইন আউট' : 'Sign Out'}
              title={isGuestMode ? (bn ? 'গেস্ট বন্ধ' : 'Exit Guest') : bn ? 'সাইন আউট' : 'Sign Out'}
              className="sqa-subtle inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0 lg:w-auto lg:px-3"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">
                {isGuestMode ? (bn ? 'গেস্ট বন্ধ' : 'Exit Guest') : bn ? 'সাইন আউট' : 'Sign Out'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer (< 768px) */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs md:hidden"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              className="sqa-surface sqa-scroll h-[100dvh] w-[min(86vw,21rem)] overflow-y-auto p-4 shadow-2xl space-y-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="sqa-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold"
                    aria-hidden="true"
                  >
                    {isGuestMode
                      ? 'G'
                      : (authUser?.email?.trim()[0] ?? 'Q').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold tracking-wide text-[var(--accent)]">
                      {bn ? 'মডিউল নেভিগেশন' : 'Module Navigation'}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                      {isGuestMode ? (bn ? 'অতিথি সেশন' : 'Guest Sandbox') : authUser?.email ?? ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation"
                  className="sqa-subtle inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setGuideOpen(true);
                  }}
                  className="sqa-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span className="truncate">{bn ? 'A–Z গাইড' : 'A–Z Guide'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setScoreboardOpen((v) => !v);
                  }}
                  className="sqa-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <Award className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span className="truncate">{bn ? 'QA অগ্রগতি' : 'QA Progress'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setShareOpen((v) => !v);
                  }}
                  className="sqa-subtle flex min-h-[42px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span className="truncate">{bn ? 'শেয়ার' : 'Share'}</span>
                </button>
                <div className="flex items-center">
                  <PWAInstallButton language={language} />
                </div>
              </div>

              <div className="block md:hidden space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[var(--text-muted)]">{bn ? 'রঙের থিম' : 'Color Theme'}</span>
                  <button
                    type="button"
                    disabled={themeLocked}
                    onClick={toggleAppearance}
                    className="sqa-subtle inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold disabled:opacity-50"
                  >
                    {appearance === 'dark' ? (
                      <Sun className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                    ) : (
                      <Moon className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                    )}
                    <span>{bn ? (appearance === 'dark' ? 'দিন' : 'রাত') : appearance === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(THEMES) as ThemeName[]).map((key) => {
                    const sw = THEME_SWATCHES[key];
                    const meta = THEMES[key];
                    const active = theme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={themeLocked}
                        onClick={() => setTheme(key)}
                        className={`relative flex flex-col items-start gap-1.5 overflow-hidden rounded-xl border p-2 text-left text-[11px] transition disabled:opacity-50 ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-bold text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="mobile-theme-pill"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            className="absolute inset-0 rounded-xl ring-1 ring-inset ring-[var(--accent)]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="relative z-10 flex w-full items-center justify-between">
                          <span
                            className="inline-flex h-5 w-8 items-end justify-end gap-0.5 rounded border border-black/15 p-0.5"
                            style={{ backgroundColor: sw.bg }}
                            aria-hidden="true"
                          >
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: sw.accent }} />
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: sw.accent2 }} />
                          </span>
                          {active && <Check className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />}
                        </div>
                        <span className="relative z-10 w-full truncate">{bn ? meta.bn : meta.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div role="tablist" aria-orientation="vertical">
                <ModuleNavRail
                  language={language}
                  availableTabs={availableTabs}
                  activeTab={activeTab}
                  openBugsCount={openBugsCount}
                  layoutNamespace="mobile"
                  onSelect={selectModule}
                  onKeyDown={handleTabKeyDown}
                  setTabRef={(key, el) => {
                    tabRefs.current[key] = el;
                  }}
                />
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Studio Container */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-3 pt-3.5 pb-20 sm:space-y-5 sm:px-5 sm:py-5 lg:px-7">
        {/* Dismissible Dashboard Announcement Banner */}
        <AnimatePresence>
          {showAnnouncement && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="break-words">{rawAnnouncement}</span>
              </div>
              <button
                type="button"
                onClick={() => setAnnouncementDismissed(true)}
                aria-label={bn ? 'ঘোষণা বন্ধ করুন' : 'Dismiss announcement'}
                className="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline CMS Active Indicator */}
        <AnimatePresence>
          {inlineCmsEnabled && isAdmin && !isGuestMode && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold"
            >
              <span>
                {bn
                  ? 'ইনলাইন CMS এডিট মোড চালু: যেকোনো টেক্সটে ক্লিক করে বাংলা/ইংরেজি লেখা পরিবর্তন করুন।'
                  : 'Inline CMS Edit Mode active: Click any highlighted heading or description to edit copy.'}
              </span>
              <button
                type="button"
                onClick={() => setInlineCmsEnabled(false)}
                className="sqa-surface rounded-lg px-3 py-1 text-xs font-bold"
              >
                {bn ? 'মোড বন্ধ করুন' : 'Exit Edit Mode'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Focus Mode Quick Exit Indicator */}
        <AnimatePresence>
          {focusMode && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="sqa-subtle flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2 text-xs"
            >
              <span className="font-semibold text-[var(--text-muted)]">
                {bn
                  ? `ফোকাস মোড সক্রিয় · ${currentTabMeta?.num ?? ''} ${currentTabMeta?.bn ?? ''}`
                  : `Focus Mode Active · ${currentTabMeta?.num ?? ''} ${currentTabMeta?.en ?? ''}`}
              </span>
              <button
                type="button"
                onClick={() => setFocusMode(false)}
                className="sqa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-[var(--accent)] hover:border-[var(--accent)]"
              >
                <Minimize2 className="h-3 w-3" aria-hidden="true" />
                <span>{bn ? 'সাধারণ মোডে ফিরুন' : 'Exit Focus Mode'}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsible Scoreboard & Share Panel */}
        <ChallengeScoreboard
          open={scoreboardOpen}
          onClose={() => setScoreboardOpen(false)}
          onJumpToTab={(tab) => {
            selectModule(tab);
            setScoreboardOpen(false);
          }}
        />
        <AnimatePresence>
          {shareOpen && <SharePanel onClose={() => setShareOpen(false)} />}
        </AnimatePresence>

        {!focusMode && (
          <>
            {/* 4-Card Precision Telemetry Ribbon */}
            <section
              aria-label={bn ? 'সারাংশ পরিসংখ্যান' : 'Summary KPIs'}
          className="grid grid-cols-2 auto-rows-fr gap-2.5 sm:gap-3.5 lg:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => selectModule('database')}
            className="sqa-surface-interactive group flex h-full min-w-0 flex-col justify-between rounded-2xl p-3.5 sm:p-4 text-left"
          >
            <div className="flex w-full items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              <span className="break-words leading-tight max-[480px]:text-[11px]">{bn ? 'নিবন্ধিত ব্যবহারকারী' : 'Registered Test Users'}</span>
              <Users className="sqa-ui-icon h-4 w-4 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-[1.65rem] font-extrabold tabular-nums">
                {bnNumber(users.length, language)}
              </p>
              <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors">
                <span>{bn ? 'DB দেখুন' : 'Inspect DB'}</span>
                <ArrowUpRight className="h-3 w-3 opacity-0 -translate-x-0.5 translate-y-0.5 transition-all group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0" aria-hidden="true" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectModule('orders')}
            className="sqa-surface-interactive group flex h-full min-w-0 flex-col justify-between rounded-2xl p-3.5 sm:p-4 text-left"
          >
            <div className="flex w-full items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              <span className="break-words leading-tight max-[480px]:text-[11px]">{bn ? 'সংরক্ষিত অর্ডার' : 'Saved Orders'}</span>
              <ShoppingBag className="sqa-ui-icon h-4 w-4 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-[1.65rem] font-extrabold tabular-nums">
                {bnNumber(orders.length, language)}
              </p>
              <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors">
                <span>{bn ? 'নিয়ম যাচাই' : 'Verify Rules'}</span>
                <ArrowUpRight className="h-3 w-3 opacity-0 -translate-x-0.5 translate-y-0.5 transition-all group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0" aria-hidden="true" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectModule('bugs')}
            className="sqa-surface-interactive group flex h-full min-w-0 flex-col justify-between rounded-2xl p-3.5 sm:p-4 text-left"
          >
            <div className="flex w-full items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
              <span className="break-words leading-tight max-[480px]:text-[11px]">{bn ? 'সক্রিয় বাগ প্রতিবেদন' : 'Open Bug Reports'}</span>
              <Bug className="sqa-ui-icon h-4 w-4 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl sm:text-[1.65rem] font-extrabold tabular-nums">
                {bnNumber(openBugsCount, language)}
              </p>
              <span className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors">
                <span>{bn ? 'বাগ ট্র্যাকার' : 'Bug Tracker'}</span>
                <ArrowUpRight className="h-3 w-3 opacity-0 -translate-x-0.5 translate-y-0.5 transition-all group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0" aria-hidden="true" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectModule('suite')}
            className="sqa-surface-interactive group flex h-full min-w-0 items-center justify-between gap-3 rounded-2xl p-3.5 sm:p-4 text-left"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[var(--text-muted)]">
                <ClipboardCheck className="sqa-ui-icon h-3.5 w-3.5 shrink-0 transition-transform group-hover:scale-110" aria-hidden="true" />
                <span className="break-words leading-tight max-[480px]:text-[11px]">{bn ? 'টেস্ট স্যুট চেকলিস্ট' : 'Suite Checklist'}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <p className="font-mono text-xl sm:text-[1.5rem] font-extrabold tabular-nums whitespace-nowrap">
                  {bnNumber(suiteResults.size, language)} / {bnNumber(SUITE_CASES.length, language)}
                </p>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent)] opacity-0 -translate-x-0.5 translate-y-0.5 transition-all group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0" aria-hidden="true" />
              </div>
            </div>
            <RadialGauge
              percent={suitePercent}
              size={50}
              strokeWidth={4.5}
              label={bn ? 'টেস্ট স্যুট অগ্রগতি' : 'Suite Progress'}
              tone={suitePercent >= 80 ? 'emerald' : 'accent'}
            />
          </button>
        </section>

        {/* Dismissible 3-Step First-Time Onboarding Walkthrough */}
        <OnboardingTour
          open={tourOpen}
          onDismiss={dismissTour}
          onJumpToTab={selectModule}
        />

        {/* Collapsible Interactive 4-Stage SQA A–Z Pipeline Map */}
        <SqaPipelineMap
          activeTab={activeTab}
          availableKeys={availableTabs.map((t) => t.key)}
          onSelectTab={selectModule}
        />
          </>
        )}

        {/* Mobile Compact Horizontal Module Strip (< 768px) */}
        <nav aria-label={bn ? 'মোবাইল মডিউল ট্যাব' : 'Mobile Module Tabs'} className="md:hidden">
          <div className="sqa-scroll -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
            {availableTabs.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    mobileTabRefs.current[tab.key] = el;
                  }}
                  type="button"
                  onClick={() => selectModule(tab.key)}
                  className={`relative min-h-[40px] overflow-hidden rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    selected
                      ? 'text-white shadow-xs'
                      : 'sqa-surface text-[var(--text-muted)]'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="mobile-strip-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="sqa-btn-primary absolute inset-0 rounded-xl"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">
                    {tab.num} · {bn ? tab.bn : tab.en}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Responsive Tablet (md+) / Laptop (lg+) / Desktop (xl+) Split Studio Layout */}
        <div
          className={`grid items-start gap-4 lg:gap-5 xl:gap-6 ${
            sidebarCollapsed
              ? 'md:grid-cols-[68px_minmax(0,1fr)]'
              : 'md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[252px_minmax(0,1fr)]'
          }`}
        >
          <aside
            aria-label={bn ? 'SQA মডিউলসমূহ' : 'SQA Modules'}
            className="sqa-surface sqa-scroll sticky top-24 hidden max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-2xl p-2.5 md:block lg:p-3"
          >
            <div role="tablist" aria-orientation="vertical">
              <ModuleNavRail
                language={language}
                availableTabs={availableTabs}
                activeTab={activeTab}
                collapsed={sidebarCollapsed}
                openBugsCount={openBugsCount}
                layoutNamespace="desktop"
                onSelect={selectModule}
                onKeyDown={handleTabKeyDown}
                setTabRef={(key, el) => {
                  tabRefs.current[key] = el;
                }}
              />
            </div>

            <div className="mt-3 border-t border-[var(--border-subtle)] pt-2.5">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                title={sidebarCollapsed ? (bn ? 'A–Z থিওরি ও ইন্টারভিউ' : 'A–Z Theory & Interview') : undefined}
                className={`sqa-subtle flex w-full items-center rounded-xl text-xs font-bold text-[var(--accent)] transition hover:border-[var(--accent)] ${
                  sidebarCollapsed ? 'min-h-[40px] justify-center p-2' : 'gap-2 px-3 py-2 text-left'
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && (
                  <span className="truncate">{bn ? 'A–Z থিওরি ও ইন্টারভিউ' : 'A–Z Theory & Interview'}</span>
                )}
              </button>
            </div>
          </aside>

          {/* Main Active Module Canvas */}
          <section
            role="tabpanel"
            className="@container sqa-instrument-deck min-w-0 w-full scroll-mt-24 rounded-2xl p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-5"
          >
            {/* Contextual Breadcrumb & Sequential A–Z Module Stepper */}
            {currentTabMeta && (
              <div className="space-y-2.5 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium text-[var(--text-muted)]">
                      {bn ? currentCategoryMeta?.bn : currentCategoryMeta?.en}
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">
                      /
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                      {currentTabMeta.num}
                    </span>
                    <span className="truncate font-bold text-[var(--text-primary)]">
                      {bn ? currentTabMeta.bn : currentTabMeta.en}
                    </span>
                    <span aria-hidden="true" className="hidden text-[var(--text-muted)] sm:inline">
                      ·
                    </span>
                    <span className="hidden font-mono text-[11px] text-[var(--text-muted)] tabular-nums sm:inline">
                      {bnNumber(activeTabIndex + 1, language)}/{bnNumber(availableTabs.length, language)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFocusMode((v) => !v)}
                      aria-pressed={focusMode}
                      title={bn ? 'ফোকাস মোড টগল করুন' : 'Toggle Focus Mode'}
                      className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap transition ${
                        focusMode ? 'sqa-btn-primary' : 'sqa-subtle hover:border-[var(--accent)]'
                      }`}
                    >
                      {focusMode ? (
                        <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span className="hidden sm:inline">{bn ? (focusMode ? 'সাধারণ মোড' : 'ফোকাস') : focusMode ? 'Exit Focus' : 'Focus'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!prevTab}
                      onClick={() => prevTab && selectModule(prevTab.key)}
                      title={prevTab ? `${prevTab.num} · ${bn ? prevTab.bn : prevTab.en}` : undefined}
                      className="sqa-subtle inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap disabled:opacity-40 hover:border-[var(--accent)]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{bn ? 'আগের' : 'Prev'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!nextTab}
                      onClick={() => nextTab && selectModule(nextTab.key)}
                      title={nextTab ? `${nextTab.num} · ${bn ? nextTab.bn : nextTab.en}` : undefined}
                      className="sqa-subtle inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap disabled:opacity-40 hover:border-[var(--accent)]"
                    >
                      <span className="hidden sm:inline">{bn ? 'পরবর্তী' : 'Next'}</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <motion.div
                    className="h-full rounded-full bg-[var(--accent)]"
                    initial={false}
                    animate={{ width: `${Math.round(((activeTabIndex + 1) / Math.max(1, availableTabs.length)) * 100)}%` }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            )}

            {/* Sandbox Build Switcher Control Bar */}
            {(isAdmin || siteSettings.allow_guest_bug_toggle || isGuestMode) && (() => {
              const activeBugsCount = [
                bugToggles.age17Bypass,
                bugToggles.resetNoOp,
                bugToggles.negativeQuantity,
                bugToggles.uiOverlapAndBrokenImage,
              ].filter(Boolean).length;
              const isBuggyMode = activeBugsCount === 4;
              const isFixedMode = activeBugsCount === 0;
              const canToggleBugs = isAdmin || siteSettings.allow_guest_bug_toggle;
              const bugItems: Array<{ key: keyof typeof bugToggles; bn: string; en: string }> = [
                { key: 'age17Bypass', bn: 'বয়স ১৭ বাইপাস (REQ-01)', en: 'Age 17 Bypass (REQ-01)' },
                { key: 'resetNoOp', bn: 'রিসেট বাটন অকার্যকর (REQ-01)', en: 'Reset No-Op Bug (REQ-01)' },
                { key: 'negativeQuantity', bn: 'ঋণাত্মক পরিমাণ গ্রহণ (REQ-02)', en: 'Negative Qty Bug (REQ-02)' },
                { key: 'uiOverlapAndBrokenImage', bn: 'UI ওভারল্যাপ ও ভাঙা ছবি (REQ-04)', en: 'UI Overlap & Broken Img (REQ-04)' },
              ];
              return (
                <div
                  data-testid="sandbox-build-switcher"
                  className="sqa-subtle space-y-2.5 rounded-xl px-3.5 py-2.5 sm:px-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex min-w-0 items-center gap-2 text-xs">
                      <Bug className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                      <span className="font-bold">
                        {bn ? 'স্যান্ডবক্স বিল্ড:' : 'Sandbox Build:'}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {isFixedMode
                          ? bn
                            ? 'সব বাগ ফিক্সড · রিগ্রেশন পাস (v1.1)'
                            : 'All Bugs Fixed · Regression Pass (v1.1)'
                          : isBuggyMode
                          ? bn
                            ? 'অনুশীলন মোড · ৪টি ইচ্ছাকৃত বাগ (v1.0)'
                            : 'Practice Mode · 4 Intentional Bugs (v1.0)'
                          : bn
                          ? `কাস্টম · ${bnNumber(activeBugsCount, language)}টি বাগ চালু`
                          : `Custom · ${activeBugsCount}/4 Bugs Active`}
                      </span>
                    </div>

                    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
                      {canToggleBugs && (
                        <>
                          <div className="flex flex-1 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 sm:flex-initial">
                            <button
                              type="button"
                              data-button-cms-key="btn-build-buggy"
                              onClick={() => {
                                setBugToggles(DEFAULT_BUG_TOGGLES);
                                showToast(
                                  bn
                                    ? 'অনুশীলন মোড (Buggy Build v1.0) চালু — ৪টি ইচ্ছাকৃত বাগ সক্রিয়।'
                                    : 'Switched to Buggy Build (v1.0) — 4 intentional bugs active.',
                                  'info'
                                );
                              }}
                              className={`relative flex-1 overflow-hidden rounded-md px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors sm:flex-initial sm:py-1 ${
                                !isFixedMode
                                  ? 'text-white'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {!isFixedMode && (
                                <motion.span
                                  layoutId="sandbox-build-pill"
                                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                  className="sqa-btn-primary absolute inset-0 rounded-md"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="relative z-10">{bn ? 'বাগ চালু (v1.0)' : 'Buggy (v1.0)'}</span>
                            </button>
                            <button
                              type="button"
                              data-button-cms-key="btn-build-fixed"
                              onClick={() => {
                                setBugToggles({
                                  age17Bypass: false,
                                  resetNoOp: false,
                                  negativeQuantity: false,
                                  uiOverlapAndBrokenImage: false,
                                });
                                showToast(
                                  bn
                                    ? 'ফিক্সড বিল্ড (v1.1) চালু — এখন নিবন্ধন, অর্ডার, UI ও অটোমেশনে রিগ্রেশন পাস যাচাই করুন।'
                                    : 'Switched to Fixed Build (v1.1) — re-test modules & Automation Runner for Regression Pass.'
                                );
                              }}
                              className={`relative flex-1 overflow-hidden rounded-md px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors sm:flex-initial sm:py-1 ${
                                isFixedMode
                                  ? 'text-white'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {isFixedMode && (
                                <motion.span
                                  layoutId="sandbox-build-pill"
                                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                  className="sqa-btn-primary absolute inset-0 rounded-md"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="relative z-10">{bn ? 'ফিক্সড মোড (v1.1)' : 'Fixed (v1.1)'}</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            aria-expanded={bugCustomizerOpen}
                            onClick={() => setBugCustomizerOpen((v) => !v)}
                            className={`sqa-surface inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition hover:border-[var(--accent)] ${
                              bugCustomizerOpen ? 'border-[var(--accent)] text-[var(--accent)]' : ''
                            }`}
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                            <span>{bn ? '৪টি বাগ' : '4 Bugs'}</span>
                          </button>
                        </>
                      )}

                      {isGuestMode && (
                        <button
                          type="button"
                          onClick={resetGuestSandbox}
                          className="sqa-surface inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 hover:border-[var(--accent)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                          <span>{bn ? 'ডেমো রিসেট' : 'Reset Demo'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {canToggleBugs && bugCustomizerOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="grid gap-2 border-t border-[var(--border-subtle)] pt-2.5 sm:grid-cols-2 lg:grid-cols-4">
                          {bugItems.map((item) => (
                            <label
                              key={item.key}
                              className="sqa-surface flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition hover:border-[var(--accent)]"
                            >
                              <input
                                type="checkbox"
                                checked={bugToggles[item.key]}
                                onChange={(e) =>
                                  setBugToggles((prev) => ({
                                    ...prev,
                                    [item.key]: e.target.checked,
                                  }))
                                }
                                className="h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                              />
                              <span className="truncate">{bn ? item.bn : item.en}</span>
                            </label>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })()}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                {renderActiveModule()}
              </motion.div>
            </AnimatePresence>

            {/* Bottom Prev / Next Module Continuity Bar */}
            {(prevTab || nextTab) && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
                {prevTab ? (
                  <button
                    type="button"
                    onClick={() => {
                      selectModule(prevTab.key);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="sqa-subtle group flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ChevronLeft className="h-4 w-4 shrink-0 text-[var(--accent)] transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                          {bn ? 'আগের মডিউল' : 'Previous Module'}
                        </p>
                        <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                          {prevTab.num} · {bn ? prevTab.bn : prevTab.en}
                        </p>
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {nextTab ? (
                  <button
                    type="button"
                    onClick={() => {
                      selectModule(nextTab.key);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="sqa-subtle group flex items-center justify-end gap-3 rounded-xl px-3.5 py-2.5 text-right transition hover:border-[var(--accent)]"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                        {bn ? 'পরবর্তী মডিউল' : 'Next Module'}
                      </p>
                      <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                        {nextTab.num} · {bn ? nextTab.bn : nextTab.en}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Interactive Studio Action Footer */}
      <footer className="hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 py-3.5 text-xs text-[var(--text-muted)] sm:block">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 lg:px-7">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span className="font-medium text-[var(--text-primary)]">
              {bn
                ? 'SQA এ টু জেড লাইভ টেস্টিং হাব · ১১টি মডিউল'
                : 'SQA A to Z Live Testing Hub · 11 Modules'}
            </span>
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              <span>{bn ? 'দ্রুত খুঁজুন' : 'Search'}</span>
              <kbd className="font-mono text-[10px] opacity-75">Ctrl+K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <Keyboard className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              <span>{bn ? 'শর্টকাট' : 'Shortcuts'}</span>
              <kbd className="font-mono text-[10px] opacity-75">?</kbd>
            </button>
            <button
              type="button"
              onClick={() => {
                setTourOpen(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <Compass className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              <span>{bn ? '৩-ধাপ গাইড' : '3-Step Tour'}</span>
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              <BookOpen className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
              <span>{bn ? 'A–Z গাইড' : 'A–Z Guide'}</span>
            </button>
          </div>

          <span>
            {bn
              ? 'নির্মাতা: Md Shoyeb Rabbi · © ২০২৬ সর্বস্বত্ব সংরক্ষিত'
              : 'Architected & Built by Md Shoyeb Rabbi · © 2026'}
          </span>
        </div>
      </footer>

      {/* Floating Scroll-to-Top Action with Live Scroll Progress Ring */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 10 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label={bn ? 'উপরে ফিরে যান' : 'Scroll to top'}
            className="sqa-glass fixed bottom-16 right-3 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--accent)] shadow-lg transition hover:border-[var(--accent)] sm:bottom-6 sm:right-6"
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              viewBox="0 0 44 44"
              aria-hidden="true"
            >
              <circle
                cx="22"
                cy="22"
                r="19"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 19}
                strokeDashoffset={2 * Math.PI * 19 * (1 - scrollProgress)}
              />
            </svg>
            <ArrowUp className="relative z-10 h-4 w-4" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Ergonomic Thumb-Zone Mobile Bottom Dock (< 640px) */}
      <MobileBottomDock
        language={language}
        activeTab={activeTab}
        openBugsCount={openBugsCount}
        onOpenDrawer={() => setMobileNavOpen(true)}
        onSelectTab={selectModule}
        onOpenGuide={() => setGuideOpen(true)}
      />

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        availableTabs={availableTabs}
        onSelectTab={selectModule}
        onOpenGuide={() => setGuideOpen(true)}
        onToggleScoreboard={() => setScoreboardOpen((v) => !v)}
        onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onRestartTour={() => {
          setTourOpen(true);
          try {
            localStorage.removeItem('sqa-onboarding-dismissed');
          } catch {
            // Ignore storage failures
          }
        }}
      />

      {/* Keyboard Shortcuts Cheat Sheet (?) */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Inline CMS Modal (Escape & backdrop dismissible) */}
      <AnimatePresence>
        {inlineDraft && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setInlineDraft(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveInlineCms}
              className="sqa-surface w-full max-w-md space-y-3 rounded-2xl p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  CMS · <span className="font-mono text-xs text-[var(--accent)]">{inlineDraft.key}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setInlineDraft(null)}
                  aria-label="Close"
                  className="sqa-subtle inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <label className="block text-xs font-medium">
                <span>BN</span>
                <textarea
                  rows={2}
                  value={inlineDraft.bn}
                  onChange={(e) => setInlineDraft({ ...inlineDraft, bn: e.target.value })}
                  className="sqa-input mt-1 w-full px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs font-medium">
                <span>EN</span>
                <textarea
                  rows={2}
                  value={inlineDraft.en}
                  onChange={(e) => setInlineDraft({ ...inlineDraft, en: e.target.value })}
                  className="sqa-input mt-1 w-full px-3 py-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setInlineDraft(null)} className="sqa-subtle rounded-lg px-3 py-1.5 text-xs font-semibold">
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" disabled={savingInline} className="sqa-btn-primary rounded-lg px-4 py-1.5 text-xs font-bold">
                  {savingInline ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : bn ? 'সংরক্ষণ করুন' : 'Save'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toasts: max 2 visible (capped in SqaContext), auto-dismiss ~4s,
          raised above the mobile bottom dock so they never cover navigation */}
      <div aria-live="polite" className="fixed bottom-20 left-3 right-3 z-50 flex flex-col gap-2 sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-sm">
        <AnimatePresence>
          {toasts.map((toast) => {
            const ToastIcon =
              toast.type === 'error'
                ? XCircle
                : toast.type === 'info'
                ? AlertTriangle
                : CheckCircle2;
            const iconColor =
              toast.type === 'error'
                ? 'text-rose-400'
                : toast.type === 'info'
                ? 'text-amber-400'
                : 'text-emerald-400';
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={`relative overflow-hidden rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-lg backdrop-blur sm:px-4 ${
                  toast.type === 'error'
                    ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                    : toast.type === 'info'
                    ? 'border-amber-500/40 bg-amber-950/90 text-amber-100'
                    : 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-start gap-2">
                    <ToastIcon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
                    <span className="min-w-0 break-words leading-snug">{toast.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(toast.id)}
                    aria-label={bn ? 'বন্ধ করুন' : 'Dismiss'}
                    className="shrink-0 rounded p-0.5 opacity-70 transition hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <motion.span
                  aria-hidden="true"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: 4.2, ease: 'linear' }}
                  style={{ transformOrigin: 'left' }}
                  className={`absolute bottom-0 left-0 right-0 h-0.5 ${
                    toast.type === 'error'
                      ? 'bg-rose-400/80'
                      : toast.type === 'info'
                      ? 'bg-amber-400/80'
                      : 'bg-emerald-400/80'
                  }`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <SqaGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onJumpToModule={(tab) => {
          selectModule(tab);
          setGuideOpen(false);
        }}
      />

      <OfflineBanner language={language} />
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SqaProvider>
        <DashboardShell />
      </SqaProvider>
    </MotionConfig>
  );
}
