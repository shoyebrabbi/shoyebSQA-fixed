import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  ADMIN_EMAIL,
  ALL_PUBLIC_TABS,
  BRAND_TITLE_COLOR_DEFAULTS,
  COMPONENT_STYLE_DEFAULTS,
  DEFAULT_BUG_TOGGLES,
  DEFAULT_SITE_SETTINGS,
  LIGHT_THEME_DEFAULTS,
  STORAGE_KEYS,
  SUPABASE_KEY,
  SUPABASE_URL,
  THEMES,
} from '../config/sqaConfig';
import { supabase } from '../lib/supabaseClient';
import {
  clearGuestSessionStorage,
  isGuestModeActive,
  loadGuestCollabMap,
  loadGuestSnapshot,
  resetGuestSandboxData,
  saveGuestCollabMap,
  saveGuestField,
  setGuestModeFlag,
} from '../lib/guestStorage';
import { createLocalId, getErrorMessage, themeContrastRatio } from '../lib/formatters';
import type {
  ApiTraceSnapshot,
  AppearanceMode,
  AutomationEntry,
  BugCollaborationRecord,
  BugComment,
  BugEvidence,
  BugTimelineEntry,
  BugToggles,
  ButtonOverrides,
  ChallengeProgress,
  ComponentStyleOverrides,
  ContentOverrides,
  CustomCaseStatus,
  CustomTestCase,
  Language,
  RegistrationPrefillPayload,
  SiteSettings,
  SqaBugReport,
  SqaOrder,
  SqaUser,
  TabKey,
  ThemeName,
  ThemeOverrides,
  ToastItem,
} from '../types/sqa';

export interface BugShortcutPayload {
  requirementId: string;
  module: string;
  title: string;
  severity: 'Critical' | 'Major' | 'Minor' | 'Trivial';
  steps: string;
  expected: string;
  actual: string;
}

interface SqaContextValue {
  language: Language;
  setLanguage: (lang: Language, persist?: boolean) => void;
  toggleLanguage: () => void;
  theme: ThemeName;
  setTheme: (theme: ThemeName, persist?: boolean, appearanceOverride?: AppearanceMode) => void;
  appearance: AppearanceMode;
  toggleAppearance: () => void;
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  authUser: User | null;
  isAdmin: boolean;
  isGuestMode: boolean;
  enterGuestMode: () => void;
  leaveGuestMode: () => void;
  resetGuestSandbox: () => void;
  connectionStatus: 'checking' | 'live' | 'guest' | 'error';
  users: SqaUser[];
  setUsers: React.Dispatch<React.SetStateAction<SqaUser[]>>;
  orders: SqaOrder[];
  setOrders: React.Dispatch<React.SetStateAction<SqaOrder[]>>;
  bugs: SqaBugReport[];
  setBugs: React.Dispatch<React.SetStateAction<SqaBugReport[]>>;
  loadingDb: boolean;
  dbStatusMessage: string;
  refreshDatabase: () => Promise<void>;
  suiteResults: Map<number, 'pass' | 'fail'>;
  setSuiteResult: (index: number, result: 'pass' | 'fail') => void;
  clearSuiteResults: () => void;
  customTestCases: CustomTestCase[];
  addCustomTestCases: (items: Array<Omit<CustomTestCase, 'id' | 'status'>>) => CustomTestCase[];
  updateCustomTestCaseStatus: (id: string, status: CustomCaseStatus) => void;
  deleteCustomTestCase: (id: string) => void;
  automationEntries: AutomationEntry[];
  setAutomationEntries: React.Dispatch<React.SetStateAction<AutomationEntry[]>>;
  siteSettings: SiteSettings;
  setSiteSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  componentStyles: ComponentStyleOverrides;
  setComponentStyles: React.Dispatch<React.SetStateAction<ComponentStyleOverrides>>;
  bugToggles: BugToggles;
  setBugToggles: React.Dispatch<React.SetStateAction<BugToggles>>;
  challenge: ChallengeProgress;
  markChallengeBug: (bugId: string) => void;
  markChallengeActivity: (key: keyof Omit<ChallengeProgress, 'discoveredBugs'>) => void;
  resetChallengeProgress: () => void;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  bugShortcutDraft: BugShortcutPayload | null;
  setBugShortcutDraft: React.Dispatch<React.SetStateAction<BugShortcutPayload | null>>;
  logBugShortcut: (payload: BugShortcutPayload) => void;
  orderPrefillUserId: string | null;
  setOrderPrefillUserId: React.Dispatch<React.SetStateAction<string | null>>;
  navigateToOrderForUser: (userId: string) => void;
  announcementDismissed: boolean;
  setAnnouncementDismissed: React.Dispatch<React.SetStateAction<boolean>>;
  inlineCmsEnabled: boolean;
  setInlineCmsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  cmsText: (key: string, defaultBn: string, defaultEn: string) => string;
  updateContentOverride: (key: string, bn: string, en: string) => void;
  visiblePublicTabs: TabKey[];
  lastApiTrace: ApiTraceSnapshot | null;
  setLastApiTrace: React.Dispatch<React.SetStateAction<ApiTraceSnapshot | null>>;
  regPrefill: RegistrationPrefillPayload | null;
  setRegPrefill: React.Dispatch<React.SetStateAction<RegistrationPrefillPayload | null>>;
  injectTestUserToRegistration: (payload: RegistrationPrefillPayload) => void;
  bugCollabMap: Record<string, BugCollaborationRecord>;
  initBugAuditTrail: (bugId: string, initialEvidence?: BugEvidence) => void;
  recordBugAuditEvent: (bugId: string, entry: Omit<BugTimelineEntry, 'id' | 'timestamp'>) => void;
  attachBugEvidence: (bugId: string, evidencePatch: Partial<BugEvidence>) => void;
  addBugComment: (bugId: string, comment: Omit<BugComment, 'id' | 'timestamp'>) => void;
}

const SqaContext = createContext<SqaContextValue | null>(null);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readStringPref(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStringPref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

function loadUserSuiteResults(userId: string): Map<number, 'pass' | 'fail'> {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.SUITE_RESULTS}:${userId}`);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Map(parsed) : new Map();
  } catch {
    return new Map();
  }
}

function saveUserSuiteResults(userId: string, map: Map<number, 'pass' | 'fail'>): void {
  try {
    localStorage.setItem(`${STORAGE_KEYS.SUITE_RESULTS}:${userId}`, JSON.stringify([...map.entries()]));
  } catch {
    // Ignore storage quota errors
  }
}

function loadUserBugCollab(userId: string): Record<string, BugCollaborationRecord> {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.BUG_COLLAB}:${userId}`);
    return raw ? (JSON.parse(raw) as Record<string, BugCollaborationRecord>) : {};
  } catch {
    return {};
  }
}

function saveUserBugCollab(userId: string, data: Record<string, BugCollaborationRecord>): void {
  try {
    localStorage.setItem(`${STORAGE_KEYS.BUG_COLLAB}:${userId}`, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export const SqaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const reqLang = params.get('lang');
  const reqTheme = params.get('theme') as ThemeName | null;
  const reqMode = params.get('mode') as AppearanceMode | null;

  const initialLang: Language =
    reqLang === 'en' || reqLang === 'bn'
      ? reqLang
      : readStringPref(STORAGE_KEYS.LANGUAGE, 'bn') === 'en'
      ? 'en'
      : 'bn';

  const storedTheme = readStringPref(STORAGE_KEYS.THEME, 'arctic-light') as ThemeName;
  const initialTheme: ThemeName =
    reqTheme && reqTheme in THEMES
      ? reqTheme
      : storedTheme in THEMES
      ? storedTheme
      : 'arctic-light';

  const initialAppearance: AppearanceMode =
    reqMode === 'light' || reqMode === 'dark'
      ? reqMode
      : reqTheme && reqTheme in THEMES
      ? THEMES[reqTheme].mode
      : (readStringPref(STORAGE_KEYS.APPEARANCE, THEMES[initialTheme].mode) as AppearanceMode);

  const [language, setLanguageState] = useState<Language>(initialLang);
  const [theme, setThemeState] = useState<ThemeName>(initialTheme);
  const [appearance, setAppearanceState] = useState<AppearanceMode>(initialAppearance);
  const [activeTab, setActiveTab] = useState<TabKey>('registration');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => isGuestModeActive());
  const [connectionStatus, setConnectionStatus] = useState<'checking' | 'live' | 'guest' | 'error'>('checking');

  const [users, setUsers] = useState<SqaUser[]>([]);
  const [orders, setOrders] = useState<SqaOrder[]>([]);
  const [bugs, setBugs] = useState<SqaBugReport[]>([]);
  const [loadingDb, setLoadingDb] = useState(false);
  const [dbStatusMessage, setDbStatusMessage] = useState('');

  const [suiteResults, setSuiteResults] = useState<Map<number, 'pass' | 'fail'>>(() => new Map());
  const [customTestCases, setCustomTestCases] = useState<CustomTestCase[]>(() =>
    readStorage<CustomTestCase[]>(STORAGE_KEYS.CUSTOM_TEST_CASES, [])
  );
  const [automationEntries, setAutomationEntries] = useState<AutomationEntry[]>([]);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => {
    const cachedContent = readStorage<ContentOverrides>(STORAGE_KEYS.CONTENT_CMS, { bn: {}, en: {} });
    const cachedButtons = readStorage<ButtonOverrides>(STORAGE_KEYS.BUTTON_CMS, {});
    const cachedThemes = readStorage<ThemeOverrides>(STORAGE_KEYS.THEME_CMS, {});
    const cachedExtra = readStorage<{ allow_guest_bug_toggle?: boolean }>(STORAGE_KEYS.SITE_SETTINGS_EXTRA, {});
    return {
      ...DEFAULT_SITE_SETTINGS,
      allow_guest_bug_toggle:
        typeof cachedExtra.allow_guest_bug_toggle === 'boolean'
          ? cachedExtra.allow_guest_bug_toggle
          : DEFAULT_SITE_SETTINGS.allow_guest_bug_toggle,
      content_overrides: cachedContent,
      button_overrides: cachedButtons,
      theme_overrides: cachedThemes,
    };
  });

  const [componentStyles, setComponentStyles] = useState<ComponentStyleOverrides>(() =>
    readStorage<ComponentStyleOverrides>(STORAGE_KEYS.COMPONENT_STYLE, {})
  );

  const [bugToggles, setBugToggles] = useState<BugToggles>(() =>
    readStorage<BugToggles>(STORAGE_KEYS.BUG_TOGGLES, DEFAULT_BUG_TOGGLES)
  );

  const [challenge, setChallenge] = useState<ChallengeProgress>(() => ({
    discoveredBugs: [],
    ranAutomation: false,
    testedApiSandbox: false,
    testedUploadEdgeCase: false,
    usedAiCopilot: false,
    auditedSecurityHeaders: false,
    completedExploratorySession: false,
    testedSqlLab: false,
    ...readStorage<Partial<ChallengeProgress>>(STORAGE_KEYS.CHALLENGE_PROGRESS, {}),
  }));

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [bugShortcutDraft, setBugShortcutDraft] = useState<BugShortcutPayload | null>(null);
  const [orderPrefillUserId, setOrderPrefillUserId] = useState<string | null>(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [inlineCmsEnabled, setInlineCmsEnabled] = useState(false);
  const [lastApiTrace, setLastApiTrace] = useState<ApiTraceSnapshot | null>(null);
  const [regPrefill, setRegPrefill] = useState<RegistrationPrefillPayload | null>(null);
  const [bugCollabMap, setBugCollabMap] = useState<Record<string, BugCollaborationRecord>>(() =>
    isGuestModeActive() ? loadGuestCollabMap<Record<string, BugCollaborationRecord>>({}) : {}
  );

  const isAdmin = useMemo(
    () => authUser?.email?.toLowerCase() === ADMIN_EMAIL,
    [authUser]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = createLocalId();
    // Max 2 visible toasts: older ones are dropped so toasts can never
    // stack up and cover the Next button / footer navigation.
    setToasts((prev) => [...prev.slice(-1), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const setLanguage = useCallback((lang: Language, persist = true) => {
    setLanguageState(lang);
    document.documentElement.lang = lang;
    if (persist) writeStringPref(STORAGE_KEYS.LANGUAGE, lang);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'bn' ? 'en' : 'bn', true);
  }, [language, setLanguage]);

  const setTheme = useCallback(
    (nextTheme: ThemeName, persist = true, appearanceOverride?: AppearanceMode) => {
      setThemeState(nextTheme);
      const nextAppearance = appearanceOverride ?? THEMES[nextTheme].mode;
      setAppearanceState(nextAppearance);
      if (persist) {
        writeStringPref(STORAGE_KEYS.THEME, nextTheme);
        writeStringPref(STORAGE_KEYS.APPEARANCE, nextAppearance);
      }
    },
    []
  );

  const toggleAppearance = useCallback(() => {
    const next: AppearanceMode = appearance === 'dark' ? 'light' : 'dark';
    setAppearanceState(next);
    writeStringPref(STORAGE_KEYS.APPEARANCE, next);
  }, [appearance]);

  // Apply theme, dark class, component CSS vars, custom light theme vars, and dynamic button overrides
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle('dark', appearance === 'dark');
    root.style.colorScheme = appearance;

    // Component style overrides
    const mergedComp = { ...COMPONENT_STYLE_DEFAULTS, ...componentStyles };
    const mode = appearance;
    root.style.setProperty('--component-icon-color', mergedComp[`icon_${mode}`]);
    root.style.setProperty('--component-icon-size', `${mergedComp.icon_size}px`);
    root.style.setProperty('--component-form-bg', mergedComp[`form_background_${mode}`]);
    root.style.setProperty('--component-form-text', mergedComp[`form_text_${mode}`]);
    root.style.setProperty('--component-form-border', mergedComp[`form_border_${mode}`]);
    root.style.setProperty('--component-form-focus', mergedComp[`form_focus_${mode}`]);
    const clampedRadius = Math.min(12, Math.max(4, Number(mergedComp.form_radius ?? 10)));
    root.style.setProperty('--component-form-radius', `${clampedRadius}px`);

    // Brand title color overrides
    const brand = siteSettings.theme_overrides.brand ?? BRAND_TITLE_COLOR_DEFAULTS;
    root.style.setProperty('--brand-primary', appearance === 'dark' ? brand.primary_dark : brand.primary_light);
    root.style.setProperty('--brand-accent', appearance === 'dark' ? brand.accent_dark : brand.accent_light);

    // Custom Clean Light theme overrides
    const isCustomLight = theme === 'arctic-light' && appearance === 'light' && !!siteSettings.theme_overrides['arctic-light'];
    root.classList.toggle('theme-customized', isCustomLight);
    if (isCustomLight) {
      const custom = siteSettings.theme_overrides['arctic-light'] ?? LIGHT_THEME_DEFAULTS;
      const accentOn =
        themeContrastRatio(custom.accent, '#172033') >= themeContrastRatio(custom.accent, '#ffffff')
          ? '#172033'
          : '#ffffff';
      root.style.setProperty('--custom-theme-background', custom.background);
      root.style.setProperty('--custom-theme-surface', custom.surface);
      root.style.setProperty('--custom-theme-accent', custom.accent);
      root.style.setProperty('--custom-theme-accent-on', accentOn);
      root.style.setProperty('--custom-theme-text', custom.text);
      root.style.setProperty('--custom-theme-border', custom.border);
    } else {
      ['background', 'surface', 'accent', 'accent-on', 'text', 'border'].forEach((prop) =>
        root.style.removeProperty(`--custom-theme-${prop}`)
      );
    }

    // Dynamic button style overrides stylesheet
    const rules: string[] = [];
    for (const [key, cfg] of Object.entries(siteSettings.button_overrides || {})) {
      const selector = `button[data-button-cms-key="${key}"]`;
      const decls: string[] = [];
      if (cfg.background) decls.push(`background:${cfg.background}!important`);
      if (cfg.text) decls.push(`color:${cfg.text}!important`);
      if (cfg.border) decls.push(`border-color:${cfg.border}!important`);
      if (typeof cfg.radius === 'number') decls.push(`border-radius:${cfg.radius}px!important`);
      if (decls.length) rules.push(`${selector}{${decls.join(';')}}`);
      if (cfg.hover) rules.push(`${selector}:hover{background:${cfg.hover}!important}`);
      if (cfg.icon) rules.push(`${selector} svg{color:${cfg.icon}!important}`);
      const iconDecls: string[] = [];
      if (typeof cfg.iconSize === 'number') {
        iconDecls.push(`width:${cfg.iconSize}px!important`, `height:${cfg.iconSize}px!important`);
      }
      if (cfg.iconBackground) iconDecls.push(`background-color:${cfg.iconBackground}!important`, 'padding:3px!important');
      if (typeof cfg.iconRadius === 'number' || cfg.iconBackground) {
        iconDecls.push(`border-radius:${typeof cfg.iconRadius === 'number' ? cfg.iconRadius : 6}px!important`);
      }
      if (iconDecls.length) rules.push(`${selector} svg{${iconDecls.join(';')}}`);
    }

    let styleEl = document.getElementById('sqa-button-style-overrides') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'sqa-button-style-overrides';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = rules.join('\n');
  }, [theme, appearance, componentStyles, siteSettings.theme_overrides, siteSettings.button_overrides]);

  // Persist bug toggles and challenge progress locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BUG_TOGGLES, JSON.stringify(bugToggles));
    } catch {
      // Ignore
    }
  }, [bugToggles]);

  // Enforce all intentional bugs when Admin disables Guest Bug-Fix Toggle
  useEffect(() => {
    if (!isAdmin && !siteSettings.allow_guest_bug_toggle) {
      setBugToggles((prev) => {
        if (
          prev.age17Bypass === DEFAULT_BUG_TOGGLES.age17Bypass &&
          prev.resetNoOp === DEFAULT_BUG_TOGGLES.resetNoOp &&
          prev.negativeQuantity === DEFAULT_BUG_TOGGLES.negativeQuantity &&
          prev.uiOverlapAndBrokenImage === DEFAULT_BUG_TOGGLES.uiOverlapAndBrokenImage
        ) {
          return prev;
        }
        return DEFAULT_BUG_TOGGLES;
      });
    }
  }, [isAdmin, siteSettings.allow_guest_bug_toggle]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CHALLENGE_PROGRESS, JSON.stringify(challenge));
    } catch {
      // Ignore
    }
  }, [challenge]);

  useEffect(() => {
    document.body.classList.toggle('cms-inline-edit', inlineCmsEnabled && isAdmin && !isGuestMode);
  }, [inlineCmsEnabled, isAdmin, isGuestMode]);

  // Re-open announcement if admin updates text
  useEffect(() => {
    setAnnouncementDismissed(false);
  }, [siteSettings.announcement_bn, siteSettings.announcement_en, siteSettings.show_announcement]);

  const refreshDatabase = useCallback(async () => {
    if (isGuestMode) {
      const snap = loadGuestSnapshot();
      setUsers(snap.users);
      setOrders(snap.orders);
      setBugs(snap.bugs);
      setSuiteResults(new Map(snap.suite));
      setAutomationEntries(snap.automation);
      setConnectionStatus('guest');
      setDbStatusMessage(
        language === 'bn'
          ? `${snap.users.length} জন ডেমো ব্যবহারকারী, ${snap.orders.length}টি ডেমো অর্ডার ও ${snap.bugs.length}টি ডেমো বাগ লোড হয়েছে।`
          : `Loaded ${snap.users.length} demo users, ${snap.orders.length} demo orders, and ${snap.bugs.length} demo bugs.`
      );
      return;
    }
    if (!authUser) return;
    setLoadingDb(true);
    try {
      // Never select password column from sqa_users
      const [usersRes, ordersRes, bugsRes] = await Promise.all([
        supabase
          .from('sqa_users')
          .select('id, full_name, email, age, status, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase
          .from('sqa_orders')
          .select('order_id, user_id, product_name, quantity, total_price, order_status, ordered_at')
          .order('ordered_at', { ascending: false })
          .limit(200),
        supabase
          .from('sqa_bug_reports')
          .select('bug_id, module_name, bug_title, severity, priority, status, steps_to_reproduce, expected_result, actual_result, reported_at')
          .order('reported_at', { ascending: false })
          .limit(100),
      ]);
      if (usersRes.error) throw usersRes.error;
      if (ordersRes.error) throw ordersRes.error;
      if (bugsRes.error) throw bugsRes.error;

      const u = ((usersRes.data ?? []) as SqaUser[]).map((row) => ({
        ...row,
        id: String(row.id),
      }));
      const o = ((ordersRes.data ?? []) as SqaOrder[]).map((row) => ({
        ...row,
        order_id: String(row.order_id),
        user_id: String(row.user_id),
      }));
      const b = (bugsRes.data ?? []) as SqaBugReport[];
      setUsers(u);
      setOrders(o);
      setBugs(b);
      setConnectionStatus('live');
      setDbStatusMessage(
        language === 'bn'
          ? `${u.length} জন ব্যবহারকারী, ${o.length}টি অর্ডার এবং ${b.length}টি বাগ প্রতিবেদন লোড হয়েছে।`
          : `Loaded ${u.length} users, ${o.length} orders, and ${b.length} bug reports.`
      );
    } catch (error) {
      setConnectionStatus('error');
      const msg = getErrorMessage(error, 'Database fetch failed');
      setDbStatusMessage(msg);
      showToast(msg, 'error');
    } finally {
      setLoadingDb(false);
    }
  }, [authUser, isGuestMode, language, showToast]);

  // Fetch remote site_settings & component_style_settings on boot
  useEffect(() => {
    const loadRemoteConfig = async () => {
      try {
        const [siteRes, compRes] = await Promise.all([
          fetch(`${SUPABASE_URL}/rest/v1/sqa_site_settings?id=eq.1&select=*`, {
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
          }),
          fetch(`${SUPABASE_URL}/rest/v1/sqa_component_style_settings?id=eq.1&select=id,component_overrides`, {
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
          }),
        ]);
        let fallbackContent: ContentOverrides | null = null;
        let fallbackThemes: ThemeOverrides | null = null;
        let fallbackAllowGuestBugToggle: boolean | null = null;

        if (compRes.ok) {
          const compRows = await compRes.json();
          const rawOverrides = Array.isArray(compRows) ? compRows[0]?.component_overrides : null;
          if (rawOverrides && typeof rawOverrides === 'object') {
            const {
              __site_content,
              __site_themes,
              __allow_guest_bug_toggle,
              ...cleanComp
            } = rawOverrides as Record<string, unknown>;
            if (__site_content && typeof __site_content === 'object') {
              fallbackContent = __site_content as ContentOverrides;
            }
            if (__site_themes && typeof __site_themes === 'object') {
              fallbackThemes = __site_themes as ThemeOverrides;
            }
            if (typeof __allow_guest_bug_toggle === 'boolean') {
              fallbackAllowGuestBugToggle = __allow_guest_bug_toggle;
            }
            const compPending = localStorage.getItem(STORAGE_KEYS.COMPONENT_STYLE_PENDING) === 'true';
            if (!compPending) {
              setComponentStyles(cleanComp as ComponentStyleOverrides);
            }
          }
        }

        if (siteRes.ok) {
          const rows = await siteRes.json();
          if (Array.isArray(rows) && rows[0]) {
            const row = rows[0];
            const remoteVisible: TabKey[] = Array.isArray(row.visible_tabs)
              ? Array.from(
                  new Set([
                    ...row.visible_tabs.filter((k: TabKey) => ALL_PUBLIC_TABS.includes(k)),
                    'edge-cases' as TabKey,
                    'ai-copilot' as TabKey,
                  ])
                )
              : ALL_PUBLIC_TABS;

            const contentPending = localStorage.getItem(STORAGE_KEYS.CONTENT_CMS_PENDING) === 'true';
            const buttonPending = localStorage.getItem(STORAGE_KEYS.BUTTON_CMS_PENDING) === 'true';
            const themePending = localStorage.getItem(STORAGE_KEYS.THEME_CMS_PENDING) === 'true';

            const nextLang: Language = row.default_language === 'en' ? 'en' : 'bn';
            const nextTheme: ThemeName = row.default_theme in THEMES ? row.default_theme : 'arctic-light';

            const nextAllowGuestBugToggle =
              typeof row.allow_guest_bug_toggle === 'boolean'
                ? row.allow_guest_bug_toggle
                : fallbackAllowGuestBugToggle !== null
                ? fallbackAllowGuestBugToggle
                : DEFAULT_SITE_SETTINGS.allow_guest_bug_toggle;

            try {
              localStorage.setItem(
                STORAGE_KEYS.SITE_SETTINGS_EXTRA,
                JSON.stringify({ allow_guest_bug_toggle: nextAllowGuestBugToggle })
              );
            } catch {
              // Ignore storage quota errors
            }

            setSiteSettings((prev) => ({
              default_theme: nextTheme,
              lock_theme: row.lock_theme === true,
              default_language: nextLang,
              lock_language: row.lock_language === true,
              guest_enabled: row.guest_enabled !== false,
              allow_guest_export: row.allow_guest_export !== false,
              allow_guest_bug_toggle: nextAllowGuestBugToggle,
              visible_tabs: remoteVisible,
              content_overrides: contentPending
                ? prev.content_overrides
                : row.content_overrides || fallbackContent || { bn: {}, en: {} },
              button_overrides: buttonPending ? prev.button_overrides : row.button_overrides || {},
              theme_overrides: themePending
                ? prev.theme_overrides
                : row.theme_overrides || fallbackThemes || {},
              show_announcement: row.show_announcement === true,
              announcement_bn: typeof row.announcement_bn === 'string' ? row.announcement_bn : '',
              announcement_en: typeof row.announcement_en === 'string' ? row.announcement_en : '',
            }));

            // Respect remote default language/theme on first visit if user has no explicit preference
            if (!reqLang && !localStorage.getItem(STORAGE_KEYS.LANGUAGE)) {
              setLanguage(nextLang, false);
            }
            if (!reqTheme && !localStorage.getItem(STORAGE_KEYS.THEME)) {
              setTheme(nextTheme, false);
            }
          }
        }
      } catch {
        // Offline or unreachable Supabase falls back cleanly to local defaults
      }
    };
    loadRemoteConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth listener (mount once cleanly)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user ?? null;
      setAuthUser(user);
      if (user) {
        clearGuestSessionStorage();
        setIsGuestMode(false);
        setSuiteResults(loadUserSuiteResults(user.id));
        setBugCollabMap(loadUserBugCollab(user.id));
        setConnectionStatus('live');
      } else if (isGuestModeActive()) {
        setBugCollabMap(loadGuestCollabMap<Record<string, BugCollaborationRecord>>({}));
        setConnectionStatus('guest');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setAuthUser(nextUser);
      if (nextUser) {
        clearGuestSessionStorage();
        setIsGuestMode(false);
        setSuiteResults(loadUserSuiteResults(nextUser.id));
        setBugCollabMap(loadUserBugCollab(nextUser.id));
        setAutomationEntries([]);
        setConnectionStatus('live');
      } else if (!isGuestModeActive()) {
        setUsers([]);
        setOrders([]);
        setBugs([]);
        setSuiteResults(new Map());
        setBugCollabMap({});
        setAutomationEntries([]);
        setConnectionStatus('checking');
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (isGuestMode || authUser) {
      refreshDatabase();
    }
  }, [isGuestMode, authUser, refreshDatabase]);

  const enterGuestMode = useCallback(() => {
    if (authUser) {
      setAuthUser(null);
      supabase.auth.signOut().catch(() => {});
    }
    setGuestModeFlag(true);
    setIsGuestMode(true);
    const snap = loadGuestSnapshot();
    setUsers(snap.users);
    setOrders(snap.orders);
    setBugs(snap.bugs);
    setSuiteResults(new Map(snap.suite));
    setBugCollabMap(loadGuestCollabMap<Record<string, BugCollaborationRecord>>({}));
    setAutomationEntries(snap.automation);
    setConnectionStatus('guest');
  }, [authUser]);

  const leaveGuestMode = useCallback(() => {
    clearGuestSessionStorage();
    setIsGuestMode(false);
    setAuthUser(null);
    setUsers([]);
    setOrders([]);
    setBugs([]);
    setSuiteResults(new Map());
    setBugCollabMap({});
    setAutomationEntries([]);
    setConnectionStatus('checking');
    showToast(language === 'bn' ? 'গেস্ট সেশন বন্ধ করা হয়েছে।' : 'Guest session ended.');
  }, [language, showToast]);

  const resetGuestSandbox = useCallback(() => {
    const snap = resetGuestSandboxData();
    setIsGuestMode(true);
    setUsers(snap.users);
    setOrders(snap.orders);
    setBugs(snap.bugs);
    setSuiteResults(new Map(snap.suite));
    setBugCollabMap({});
    setAutomationEntries(snap.automation);
    setConnectionStatus('guest');
    showToast(
      language === 'bn'
        ? 'গেস্ট স্যান্ডবক্স ডেটা প্রাথমিক অবস্থায় রিসেট হয়েছে।'
        : 'Guest sandbox data reset to defaults.'
    );
  }, [language, showToast]);

  const setSuiteResult = useCallback(
    (index: number, result: 'pass' | 'fail') => {
      setSuiteResults((prev) => {
        const next = new Map(prev);
        next.set(index, result);
        if (isGuestMode) saveGuestField('suite', [...next.entries()]);
        else if (authUser) saveUserSuiteResults(authUser.id, next);
        return next;
      });
    },
    [authUser, isGuestMode]
  );

  const clearSuiteResults = useCallback(() => {
    const empty = new Map<number, 'pass' | 'fail'>();
    setSuiteResults(empty);
    if (isGuestMode) saveGuestField('suite', []);
    else if (authUser) saveUserSuiteResults(authUser.id, empty);
  }, [authUser, isGuestMode]);

  const persistCustomCases = useCallback((next: CustomTestCase[]) => {
    setCustomTestCases(next);
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_TEST_CASES, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const addCustomTestCases = useCallback(
    (items: Array<Omit<CustomTestCase, 'id' | 'status'>>): CustomTestCase[] => {
      let maxNum = customTestCases.reduce((max, c) => {
        const m = /^TC-(\d+)$/.exec(c.id);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 10);
      const created: CustomTestCase[] = items.map((item) => {
        maxNum += 1;
        return {
          ...item,
          id: `TC-${String(maxNum).padStart(3, '0')}`,
          status: 'Not Run',
        };
      });
      persistCustomCases([...created, ...customTestCases]);
      return created;
    },
    [customTestCases, persistCustomCases]
  );

  const updateCustomTestCaseStatus = useCallback(
    (id: string, status: CustomCaseStatus) => {
      persistCustomCases(customTestCases.map((tc) => (tc.id === id ? { ...tc, status } : tc)));
    },
    [customTestCases, persistCustomCases]
  );

  const deleteCustomTestCase = useCallback(
    (id: string) => {
      persistCustomCases(customTestCases.filter((tc) => tc.id !== id));
    },
    [customTestCases, persistCustomCases]
  );

  const markChallengeBug = useCallback((bugKey: string) => {
    setChallenge((prev) => {
      if (prev.discoveredBugs.includes(bugKey)) return prev;
      return { ...prev, discoveredBugs: [...prev.discoveredBugs, bugKey] };
    });
  }, []);

  const markChallengeActivity = useCallback((key: keyof Omit<ChallengeProgress, 'discoveredBugs'>) => {
    setChallenge((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const resetChallengeProgress = useCallback(() => {
    setChallenge({
      discoveredBugs: [],
      ranAutomation: false,
      testedApiSandbox: false,
      testedUploadEdgeCase: false,
      usedAiCopilot: false,
      auditedSecurityHeaders: false,
      completedExploratorySession: false,
      testedSqlLab: false,
    });
  }, []);

  const logBugShortcut = useCallback(
    (payload: BugShortcutPayload) => {
      setBugShortcutDraft(payload);
      setActiveTab('bugs');
      markChallengeBug(payload.requirementId || payload.module);
    },
    [markChallengeBug]
  );

  const navigateToOrderForUser = useCallback((userId: string) => {
    setOrderPrefillUserId(userId);
    setActiveTab('orders');
  }, []);

  const injectTestUserToRegistration = useCallback((payload: RegistrationPrefillPayload) => {
    setRegPrefill(payload);
    setActiveTab('registration');
  }, []);

  const persistBugCollab = useCallback(
    (updater: (prev: Record<string, BugCollaborationRecord>) => Record<string, BugCollaborationRecord>) => {
      setBugCollabMap((prev) => {
        const next = updater(prev);
        if (isGuestMode) saveGuestCollabMap(next);
        else if (authUser) saveUserBugCollab(authUser.id, next);
        return next;
      });
    },
    [authUser, isGuestMode]
  );

  const actorLabel = useMemo(
    () => (isGuestMode ? 'Guest QA' : authUser?.email || 'Authenticated QA'),
    [authUser, isGuestMode]
  );

  const initBugAuditTrail = useCallback(
    (bugId: string, initialEvidence?: BugEvidence) => {
      const now = new Date().toISOString();
      const timeline: BugTimelineEntry[] = [
        {
          id: createLocalId(),
          type: 'created',
          labelBn: 'নতুন বাগ প্রতিবেদন তৈরি করা হয়েছে (অবস্থা: Open)',
          labelEn: 'Bug report logged (Status: Open)',
          actor: actorLabel,
          timestamp: now,
        },
      ];
      if (initialEvidence && (initialEvidence.screenshotDataUrl || initialEvidence.apiTrace || initialEvidence.environmentSummary)) {
        timeline.unshift({
          id: createLocalId(),
          type: 'evidence',
          labelBn: 'প্রাথমিক প্রমাণ/ট্রেস সংযুক্ত করা হয়েছে',
          labelEn: 'Initial evidence / trace attached',
          actor: actorLabel,
          timestamp: now,
        });
      }
      persistBugCollab((prev) => ({
        ...prev,
        [bugId]: {
          timeline,
          comments: prev[bugId]?.comments ?? [],
          evidence: initialEvidence ?? prev[bugId]?.evidence,
        },
      }));
    },
    [actorLabel, persistBugCollab]
  );

  const recordBugAuditEvent = useCallback(
    (bugId: string, entry: Omit<BugTimelineEntry, 'id' | 'timestamp'>) => {
      const item: BugTimelineEntry = {
        ...entry,
        id: createLocalId(),
        timestamp: new Date().toISOString(),
      };
      persistBugCollab((prev) => {
        const existing = prev[bugId] ?? { timeline: [], comments: [] };
        return {
          ...prev,
          [bugId]: {
            ...existing,
            timeline: [item, ...existing.timeline],
          },
        };
      });
    },
    [persistBugCollab]
  );

  const attachBugEvidence = useCallback(
    (bugId: string, evidencePatch: Partial<BugEvidence>) => {
      const now = new Date().toISOString();
      persistBugCollab((prev) => {
        const existing = prev[bugId] ?? { timeline: [], comments: [] };
        const mergedEvidence: BugEvidence = {
          ...(existing.evidence ?? { attachedAt: now }),
          ...evidencePatch,
          attachedAt: now,
        };
        const event: BugTimelineEntry = {
          id: createLocalId(),
          type: 'evidence',
          labelBn: evidencePatch.screenshotDataUrl
            ? `স্ক্রিনশট প্রমাণ যুক্ত হয়েছে (${evidencePatch.screenshotName || 'image'})`
            : evidencePatch.apiTrace
            ? `API ট্রেস সংযুক্ত (${evidencePatch.apiTrace.method} ${evidencePatch.apiTrace.endpoint})`
            : 'সিস্টেম/এনভায়রনমেন্ট স্ন্যাপশট সংযুক্ত হয়েছে',
          labelEn: evidencePatch.screenshotDataUrl
            ? `Attached screenshot (${evidencePatch.screenshotName || 'image'})`
            : evidencePatch.apiTrace
            ? `Attached API trace (${evidencePatch.apiTrace.method} ${evidencePatch.apiTrace.endpoint})`
            : 'Attached runtime environment snapshot',
          actor: actorLabel,
          timestamp: now,
        };
        return {
          ...prev,
          [bugId]: {
            ...existing,
            evidence: mergedEvidence,
            timeline: [event, ...existing.timeline],
          },
        };
      });
    },
    [actorLabel, persistBugCollab]
  );

  const addBugComment = useCallback(
    (bugId: string, comment: Omit<BugComment, 'id' | 'timestamp'>) => {
      const now = new Date().toISOString();
      const item: BugComment = {
        ...comment,
        id: createLocalId(),
        timestamp: now,
      };
      const event: BugTimelineEntry = {
        id: createLocalId(),
        type: 'comment',
        labelBn: `[${comment.tag}] মন্তব্য যোগ করা হয়েছে`,
        labelEn: `Added [${comment.tag}] comment`,
        actor: comment.author || actorLabel,
        timestamp: now,
      };
      persistBugCollab((prev) => {
        const existing = prev[bugId] ?? { timeline: [], comments: [] };
        return {
          ...prev,
          [bugId]: {
            ...existing,
            comments: [item, ...existing.comments],
            timeline: [event, ...existing.timeline],
          },
        };
      });
    },
    [actorLabel, persistBugCollab]
  );

  const cmsText = useCallback(
    (key: string, defaultBn: string, defaultEn: string) => {
      const override = siteSettings.content_overrides?.[language]?.[key];
      if (typeof override === 'string' && override.length > 0) return override;
      return language === 'bn' ? defaultBn : defaultEn;
    },
    [language, siteSettings.content_overrides]
  );

  const updateContentOverride = useCallback((key: string, bn: string, en: string) => {
    setSiteSettings((prev) => ({
      ...prev,
      content_overrides: {
        bn: { ...prev.content_overrides.bn, [key]: bn },
        en: { ...prev.content_overrides.en, [key]: en },
      },
    }));
  }, []);

  const visiblePublicTabs = useMemo(() => {
    if (isAdmin) return ALL_PUBLIC_TABS;
    return ALL_PUBLIC_TABS.filter((t) => siteSettings.visible_tabs.includes(t));
  }, [isAdmin, siteSettings.visible_tabs]);

  useEffect(() => {
    if (!isAdmin) {
      if (siteSettings.lock_theme) {
        setTheme(siteSettings.default_theme, false);
      }
      if (siteSettings.lock_language) {
        setLanguage(siteSettings.default_language, false);
      }
    }
  }, [
    isAdmin,
    siteSettings.lock_theme,
    siteSettings.default_theme,
    siteSettings.lock_language,
    siteSettings.default_language,
    setTheme,
    setLanguage,
  ]);

  const value: SqaContextValue = {
    language,
    setLanguage,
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
    enterGuestMode,
    leaveGuestMode,
    resetGuestSandbox,
    connectionStatus,
    users,
    setUsers,
    orders,
    setOrders,
    bugs,
    setBugs,
    loadingDb,
    dbStatusMessage,
    refreshDatabase,
    suiteResults,
    setSuiteResult,
    clearSuiteResults,
    customTestCases,
    addCustomTestCases,
    updateCustomTestCaseStatus,
    deleteCustomTestCase,
    automationEntries,
    setAutomationEntries,
    siteSettings,
    setSiteSettings,
    componentStyles,
    setComponentStyles,
    bugToggles,
    setBugToggles,
    challenge,
    markChallengeBug,
    markChallengeActivity,
    resetChallengeProgress,
    toasts,
    showToast,
    dismissToast,
    bugShortcutDraft,
    setBugShortcutDraft,
    logBugShortcut,
    orderPrefillUserId,
    setOrderPrefillUserId,
    navigateToOrderForUser,
    announcementDismissed,
    setAnnouncementDismissed,
    inlineCmsEnabled,
    setInlineCmsEnabled,
    cmsText,
    updateContentOverride,
    visiblePublicTabs,
    lastApiTrace,
    setLastApiTrace,
    regPrefill,
    setRegPrefill,
    injectTestUserToRegistration,
    bugCollabMap,
    initBugAuditTrail,
    recordBugAuditEvent,
    attachBugEvidence,
    addBugComment,
  };

  return <SqaContext.Provider value={value}>{children}</SqaContext.Provider>;
};

export function useSqa() {
  const ctx = useContext(SqaContext);
  if (!ctx) throw new Error('useSqa must be used inside SqaProvider');
  return ctx;
}
