import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bug,
  Download,
  FileText,
  Palette,
  Paintbrush,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_PUBLIC_TABS,
  BRAND_TITLE_COLOR_DEFAULTS,
  BRAND_TITLE_FONTS,
  BRAND_TITLE_TEXT_DEFAULTS,
  COMPONENT_STYLE_DEFAULTS,
  DEFAULT_BUG_TOGGLES,
  LIGHT_THEME_DEFAULTS,
  STORAGE_KEYS,
  TAB_META,
  THEMES,
} from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { getErrorMessage, themeContrastRatio } from '../../lib/formatters';
import { supabase } from '../../lib/supabaseClient';
import type {
  BrandTitleColors,
  BrandTitleRun,
  ButtonStyleConfig,
  ComponentStyleOverrides,
  Language,
  LightThemeCustomColors,
  SiteSettings,
  TabKey,
  ThemeName,
} from '../../types/sqa';
import { BrandTitle } from '../BrandTitle';

const CURATED_BUTTON_KEYS = [
  { key: 'btn-save-user', label: 'Save User (Registration)' },
  { key: 'btn-reset-registration', label: 'Reset Form (Registration)' },
  { key: 'btn-fill-buggy-registration', label: 'Fill Buggy Input (Registration)' },
  { key: 'btn-log-bug-registration', label: 'Log This Bug (Registration)' },
  { key: 'btn-save-order', label: 'Save Order (Orders)' },
  { key: 'btn-suite-pass', label: 'Test Suite: Pass Buttons' },
  { key: 'btn-suite-fail', label: 'Test Suite: Fail Buttons' },
  { key: 'btn-reset-suite', label: 'Test Suite: Clear Results' },
  { key: 'btn-run-api', label: 'Send Request (REST API Sandbox)' },
  { key: 'btn-submit-bug', label: 'Submit Bug Report (Bugs)' },
  { key: 'btn-export-csv', label: 'Export CSV (Bugs)' },
  { key: 'btn-run-automation', label: 'Run All Assertions (Automation)' },
  { key: 'btn-ai-generate', label: 'Generate (AI QA Copilot)' },
  { key: 'btn-row-edit-user', label: 'Table Row: Edit User' },
  { key: 'btn-row-delete-user', label: 'Table Row: Delete User' },
  { key: 'btn-row-delete-order', label: 'Table Row: Delete Order' },
  { key: 'btn-row-edit-bug', label: 'Table Row: Edit Bug' },
  { key: 'btn-row-delete-bug', label: 'Table Row: Delete Bug' },
];

const CURATED_CMS_KEYS: Array<{ key: string; label: string; defaultBn: string; defaultEn: string }> = [
  {
    key: 'cms-auth-welcome',
    label: 'Auth Screen · Guest Welcome Notice',
    defaultBn: 'স্বাগতম! লগইন ছাড়াই সব ১১টি SQA মডিউল পরীক্ষা করতে নিচের Guest Mode বাটনে ক্লিক করুন।',
    defaultEn: 'Welcome! Click Guest Mode below to explore and test all 11 SQA modules without login.',
  },
  { key: 'cms-reg-kicker', label: 'Registration · Kicker', defaultBn: 'কার্যকরী · নেগেটিভ · সীমামান · ভূমিকা', defaultEn: 'Functional · Negative · Boundary · Roles' },
  { key: 'cms-reg-title', label: 'Registration · Title', defaultBn: 'ব্যবহারকারী নিবন্ধন পরীক্ষা', defaultEn: 'User Registration Testing' },
  { key: 'cms-orders-title', label: 'Orders · Title', defaultBn: 'পণ্য অর্ডার পরীক্ষা', defaultEn: 'Product Order Testing' },
  { key: 'cms-ui-title', label: 'UI Audit · Title', defaultBn: 'দৃশ্যমান UI নিরীক্ষা', defaultEn: 'Visual UI Audit' },
  { key: 'cms-api-title', label: 'REST API · Title', defaultBn: 'লাইভ REST API পরীক্ষণ স্যান্ডবক্স', defaultEn: 'Live REST API Testing Sandbox' },
  { key: 'cms-bugs-title', label: 'Bugs · Title', defaultBn: 'বাগ ট্র্যাকিং ও টেস্ট কেস', defaultEn: 'Bug Tracking & Test Cases' },
  { key: 'cms-auto-title', label: 'Automation · Title', defaultBn: 'স্বয়ংক্রিয় টেস্ট রানার (Automation Runner)', defaultEn: 'Automated Test Runner' },
  { key: 'cms-edge-title', label: 'Edge Cases · Title', defaultBn: 'ফাইল আপলোড, প্যাজিনেশন ও রেস-কন্ডিশন টেস্টিং', defaultEn: 'Upload, Pagination & Concurrency Testing' },
  { key: 'cms-ai-title', label: 'AI Copilot · Title', defaultBn: 'AI QA কো-পাইলট', defaultEn: 'AI QA Copilot' },
];

export const AdminModule: React.FC = () => {
  const {
    language,
    appearance,
    isAdmin,
    siteSettings,
    setSiteSettings,
    componentStyles,
    setComponentStyles,
    bugToggles,
    setBugToggles,
    inlineCmsEnabled,
    setInlineCmsEnabled,
    updateContentOverride,
    showToast,
  } = useSqa();

  const bn = language === 'bn';

  const [adminTab, setAdminTab] = useState<'site-bugs' | 'theme-brand' | 'cms' | 'ui-styles'>('site-bugs');
  const [savingSite, setSavingSite] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [savingContent, setSavingContent] = useState(false);
  const [savingButton, setSavingButton] = useState(false);
  const [savingComp, setSavingComp] = useState(false);

  const [lightDraft, setLightDraft] = useState<LightThemeCustomColors>(
    () => siteSettings.theme_overrides['arctic-light'] ?? LIGHT_THEME_DEFAULTS
  );
  const [brandColorsDraft, setBrandColorsDraft] = useState<BrandTitleColors>(
    () => siteSettings.theme_overrides.brand ?? BRAND_TITLE_COLOR_DEFAULTS
  );

  const [brandLangTab, setBrandLangTab] = useState<Language>('bn');
  const [brandRunsDraft, setBrandRunsDraft] = useState<Record<Language, BrandTitleRun[]>>(() => ({
    bn: componentStyles.brand_title?.bn ?? BRAND_TITLE_TEXT_DEFAULTS.bn,
    en: componentStyles.brand_title?.en ?? BRAND_TITLE_TEXT_DEFAULTS.en,
  }));

  const [selectedBtnKey, setSelectedBtnKey] = useState(CURATED_BUTTON_KEYS[0].key);
  const [btnDraft, setBtnDraft] = useState<ButtonStyleConfig>(
    () => siteSettings.button_overrides[CURATED_BUTTON_KEYS[0].key] ?? {}
  );
  const [cmsSearch, setCmsSearch] = useState('');

  const [compDraft, setCompDraft] = useState<Required<Omit<ComponentStyleOverrides, 'brand_title'>>>(() => ({
    ...COMPONENT_STYLE_DEFAULTS,
    ...componentStyles,
  }));

  // Keep draft inputs synchronized if remote Supabase settings load or reset externally
  useEffect(() => {
    if (siteSettings.theme_overrides['arctic-light']) {
      setLightDraft(siteSettings.theme_overrides['arctic-light']);
    }
    if (siteSettings.theme_overrides.brand) {
      setBrandColorsDraft(siteSettings.theme_overrides.brand);
    }
  }, [siteSettings.theme_overrides]);

  useEffect(() => {
    setBtnDraft(siteSettings.button_overrides[selectedBtnKey] ?? {});
  }, [siteSettings.button_overrides, selectedBtnKey]);

  useEffect(() => {
    setCompDraft({ ...COMPONENT_STYLE_DEFAULTS, ...componentStyles });
    if (componentStyles.brand_title?.bn && componentStyles.brand_title?.en) {
      setBrandRunsDraft({
        bn: componentStyles.brand_title.bn,
        en: componentStyles.brand_title.en,
      });
    }
  }, [componentStyles]);

  const contrastScore = useMemo(
    () => themeContrastRatio(lightDraft.text, lightDraft.surface),
    [lightDraft.text, lightDraft.surface]
  );

  const filteredCmsKeys = useMemo(() => {
    const q = cmsSearch.trim().toLowerCase();
    if (!q) return CURATED_CMS_KEYS;
    return CURATED_CMS_KEYS.filter((item) => {
      const valBn = siteSettings.content_overrides.bn[item.key] ?? item.defaultBn;
      const valEn = siteSettings.content_overrides.en[item.key] ?? item.defaultEn;
      return [item.key, item.label, valBn, valEn].some((s) => s.toLowerCase().includes(q));
    });
  }, [cmsSearch, siteSettings.content_overrides]);

  const selectedBtnMeta = useMemo(
    () => CURATED_BUTTON_KEYS.find((b) => b.key === selectedBtnKey) ?? CURATED_BUTTON_KEYS[0],
    [selectedBtnKey]
  );

  if (!isAdmin) {
    return (
      <div className="sqa-subtle rounded-xl p-8 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
        <h3 className="mt-2 text-base font-bold">
          {bn ? 'শুধুমাত্র অ্যাডমিনের জন্য সংরক্ষিত' : 'Admin Access Required'}
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {bn
            ? 'এই প্যানেলটি ব্যবহার করতে নির্ধারিত অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
            : 'Sign in with the designated administrator account to manage site settings.'}
        </p>
      </div>
    );
  }

  const persistSiteSettingsRow = async (patch: Partial<SiteSettings>) => {
    const nextSettings: SiteSettings = { ...siteSettings, ...patch };
    setSiteSettings(nextSettings);
    localStorage.setItem(STORAGE_KEYS.CONTENT_CMS, JSON.stringify(nextSettings.content_overrides));
    localStorage.setItem(STORAGE_KEYS.BUTTON_CMS, JSON.stringify(nextSettings.button_overrides));
    localStorage.setItem(STORAGE_KEYS.THEME_CMS, JSON.stringify(nextSettings.theme_overrides));
    localStorage.setItem(
      STORAGE_KEYS.SITE_SETTINGS_EXTRA,
      JSON.stringify({ allow_guest_bug_toggle: nextSettings.allow_guest_bug_toggle })
    );

    const basePayload = {
      id: 1,
      default_theme: nextSettings.default_theme,
      lock_theme: nextSettings.lock_theme,
      default_language: nextSettings.default_language,
      lock_language: nextSettings.lock_language,
      guest_enabled: nextSettings.guest_enabled,
      allow_guest_export: nextSettings.allow_guest_export,
      visible_tabs: nextSettings.visible_tabs,
      button_overrides: nextSettings.button_overrides,
      show_announcement: nextSettings.show_announcement,
      announcement_bn: nextSettings.announcement_bn,
      announcement_en: nextSettings.announcement_en,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('sqa_site_settings').upsert({
      ...basePayload,
      allow_guest_bug_toggle: nextSettings.allow_guest_bug_toggle,
      content_overrides: nextSettings.content_overrides,
      theme_overrides: nextSettings.theme_overrides,
    });

    if (error) {
      const msg = String(error.message || '');
      if (/42703|PGRST204|column.*does not exist/i.test(msg)) {
        const { data: updatedRows, error: updateErr } = await supabase
          .from('sqa_site_settings')
          .update(basePayload)
          .eq('id', 1)
          .select('id');
        if (updateErr) throw updateErr;
        if (!updatedRows || updatedRows.length === 0) {
          const { error: insertErr } = await supabase.from('sqa_site_settings').insert(basePayload);
          if (insertErr) throw insertErr;
        }
      } else {
        throw error;
      }
    }

    // Persist extended settings flags alongside component overrides (schema-safe, no updated_at column required)
    const compPayload = {
      id: 1,
      component_overrides: {
        ...componentStyles,
        ...compDraft,
        brand_title: brandRunsDraft,
        __site_content: nextSettings.content_overrides,
        __site_themes: nextSettings.theme_overrides,
        __allow_guest_bug_toggle: nextSettings.allow_guest_bug_toggle,
      },
    };
    const { data: compUpdated, error: compUpdateErr } = await supabase
      .from('sqa_component_style_settings')
      .update({ component_overrides: compPayload.component_overrides })
      .eq('id', 1)
      .select('id');
    if (compUpdateErr) throw compUpdateErr;
    if (!compUpdated || compUpdated.length === 0) {
      const { error: compInsertErr } = await supabase.from('sqa_component_style_settings').insert(compPayload);
      if (compInsertErr) throw compInsertErr;
    }

    localStorage.removeItem(STORAGE_KEYS.CONTENT_CMS_PENDING);
    localStorage.removeItem(STORAGE_KEYS.BUTTON_CMS_PENDING);
    localStorage.removeItem(STORAGE_KEYS.THEME_CMS_PENDING);
  };

  const persistComponentRow = async (nextComp: ComponentStyleOverrides) => {
    setComponentStyles(nextComp);
    localStorage.setItem(STORAGE_KEYS.COMPONENT_STYLE, JSON.stringify(nextComp));
    const mergedOverrides = {
      ...nextComp,
      __site_content: siteSettings.content_overrides,
      __site_themes: siteSettings.theme_overrides,
      __allow_guest_bug_toggle: siteSettings.allow_guest_bug_toggle,
    };
    const { data: updatedRows, error } = await supabase
      .from('sqa_component_style_settings')
      .update({ component_overrides: mergedOverrides })
      .eq('id', 1)
      .select('id');
    if (error) throw error;
    if (!updatedRows || updatedRows.length === 0) {
      const { error: insertErr } = await supabase
        .from('sqa_component_style_settings')
        .insert({ id: 1, component_overrides: mergedOverrides });
      if (insertErr) throw insertErr;
    }
    localStorage.removeItem(STORAGE_KEYS.COMPONENT_STYLE_PENDING);
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSite(true);
    try {
      await persistSiteSettingsRow({});
      showToast(bn ? 'সাইট সেটিংস Supabase-এ সংরক্ষিত হয়েছে।' : 'Site settings saved to Supabase.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to save site settings'), 'error');
    } finally {
      setSavingSite(false);
    }
  };

  const applyRecommendedDashboardAnnouncement = () => {
    setSiteSettings((prev) => ({
      ...prev,
      show_announcement: true,
      announcement_bn:
        'SQA লাইভ টেস্টিং হাবে স্বাগতম! বাম পাশের ১১টি মডিউলে অনুশীলন করুন এবং বাগ ট্র্যাকারে আপনার পাওয়া ডিফেক্টগুলো নথিভুক্ত করুন।',
      announcement_en:
        'Welcome to the SQA Live Testing Hub! Explore all 11 modules from the navigation and log discovered defects in Bug Tracking.',
    }));
    showToast(
      bn ? 'আধুনিক ড্যাশবোর্ড ঘোষণা প্রস্তুত—এখন "সাইট সেটিংস সংরক্ষণ" চাপুন।' : 'Updated announcement text—click Save Site Settings.',
      'info'
    );
  };

  const toggleVisibleTab = (key: TabKey) => {
    const exists = siteSettings.visible_tabs.includes(key);
    const next = exists
      ? siteSettings.visible_tabs.filter((t) => t !== key)
      : [...siteSettings.visible_tabs, key];
    setSiteSettings((prev) => ({ ...prev, visible_tabs: next.length ? next : ['registration'] }));
  };

  const handleSaveLightTheme = async () => {
    if (contrastScore < 4.5) {
      showToast(
        bn
          ? `কনট্রাস্ট অনুপাত (${contrastScore.toFixed(2)}:1) ৪.৫:১ এর নিচে—পাঠযোগ্যতার জন্য গাঢ় রং বেছে নিন।`
          : `Contrast ratio (${contrastScore.toFixed(2)}:1) is below 4.5:1 WCAG AA minimum.`,
        'error'
      );
      return;
    }
    setSavingTheme(true);
    try {
      await persistSiteSettingsRow({
        theme_overrides: {
          ...siteSettings.theme_overrides,
          'arctic-light': lightDraft,
          brand: brandColorsDraft,
        },
      });
      showToast(bn ? 'লাইট থিম ও ব্র্যান্ড কালার সংরক্ষিত হয়েছে।' : 'Light theme & brand colors saved.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Theme save failed'), 'error');
    } finally {
      setSavingTheme(false);
    }
  };

  const handleSaveBrandTitleRuns = async () => {
    setSavingComp(true);
    try {
      await persistComponentRow({
        ...componentStyles,
        ...compDraft,
        brand_title: brandRunsDraft,
      });
      showToast(bn ? 'ব্র্যান্ড শিরোনাম স্টাইল সংরক্ষিত হয়েছে।' : 'Brand title formatting saved.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Brand title save failed'), 'error');
    } finally {
      setSavingComp(false);
    }
  };

  const handleSaveContentCms = async () => {
    setSavingContent(true);
    try {
      await persistSiteSettingsRow({});
      showToast(bn ? 'কনটেন্ট ওভাররাইড সংরক্ষিত হয়েছে।' : 'Content overrides saved.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Content save failed'), 'error');
    } finally {
      setSavingContent(false);
    }
  };

  const handleSaveButtonStyle = async () => {
    setSavingButton(true);
    try {
      const nextMap = { ...siteSettings.button_overrides, [selectedBtnKey]: btnDraft };
      await persistSiteSettingsRow({ button_overrides: nextMap });
      showToast(bn ? `${selectedBtnKey} বোতামের স্টাইল সংরক্ষিত হয়েছে।` : `Saved style for ${selectedBtnKey}.`);
    } catch (error) {
      showToast(getErrorMessage(error, 'Button style save failed'), 'error');
    } finally {
      setSavingButton(false);
    }
  };

  const handleSaveComponentStyles = async () => {
    setSavingComp(true);
    try {
      await persistComponentRow({
        ...componentStyles,
        ...compDraft,
        brand_title: brandRunsDraft,
      });
      showToast(bn ? 'আইকন ও ফর্ম কম্পোনেন্ট স্টাইল সংরক্ষিত হয়েছে।' : 'Component styles saved.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Component styles save failed'), 'error');
    } finally {
      setSavingComp(false);
    }
  };

  const handleExportFullConfig = () => {
    const bundle = {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      site_settings: siteSettings,
      component_overrides: { ...compDraft, brand_title: brandRunsDraft },
      bug_toggles: bugToggles,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sqa-hub-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'সম্পূর্ণ কনফিগ JSON এক্সপোর্ট হয়েছে।' : 'Full config JSON exported.');
  };

  const handleImportConfig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.site_settings) {
        throw new Error('Invalid config JSON: missing site_settings object.');
      }
      const nextSite = { ...siteSettings, ...parsed.site_settings } as SiteSettings;
      const nextComp = (parsed.component_overrides ?? componentStyles) as ComponentStyleOverrides;
      if (parsed.bug_toggles) setBugToggles({ ...DEFAULT_BUG_TOGGLES, ...parsed.bug_toggles });

      await persistSiteSettingsRow(nextSite);
      await persistComponentRow(nextComp);
      if (nextSite.theme_overrides?.['arctic-light']) setLightDraft(nextSite.theme_overrides['arctic-light']);
      if (nextSite.theme_overrides?.brand) setBrandColorsDraft(nextSite.theme_overrides.brand);
      if (nextComp.brand_title?.bn && nextComp.brand_title?.en) {
        setBrandRunsDraft({ bn: nextComp.brand_title.bn, en: nextComp.brand_title.en });
      }
      showToast(bn ? 'কনফিগ সফলভাবে ইমপোর্ট ও সিঙ্ক হয়েছে।' : 'Config imported & synced to Supabase.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Config import failed'), 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            {bn ? 'সাইট সেটিংস · থিম · বাগ টগল · CMS' : 'Site Settings · Themes · Bug Toggles · CMS'}
          </p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold">
            {bn ? 'অ্যাডমিন কন্ট্রোল ও কাস্টমাইজার' : 'Admin Control & Live Customizer'}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportFullConfig}
            className="sqa-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'কনফিগ JSON এক্সপোর্ট' : 'Export Config JSON'}</span>
          </button>
          <label className="sqa-subtle inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold">
            <Upload className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'কনফিগ JSON ইমপোর্ট' : 'Import Config JSON'}</span>
            <input type="file" accept="application/json" onChange={handleImportConfig} className="sr-only" />
          </label>
        </div>
      </div>

      {/* Admin 4-Section Tab Bar */}
      <div className="sqa-scroll flex gap-1.5 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/75 p-1">
        {(
          [
            { key: 'site-bugs', bn: 'সাইট ও বাগ', en: 'Site & Bugs', icon: Sliders },
            { key: 'theme-brand', bn: 'থিম ও ব্র্যান্ড', en: 'Theme & Brand', icon: Palette },
            { key: 'cms', bn: 'CMS টেক্সট', en: 'CMS Copy', icon: FileText },
            { key: 'ui-styles', bn: 'বাটন ও কম্পোনেন্ট', en: 'Buttons & UI', icon: Paintbrush },
          ] as const
        ).map((tab) => {
          const active = adminTab === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setAdminTab(tab.key)}
              className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-section-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  className="sqa-btn-primary absolute inset-0 rounded-lg"
                  aria-hidden="true"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{bn ? tab.bn : tab.en}</span>
            </button>
          );
        })}
      </div>

      {adminTab === 'site-bugs' && (
        <div className="space-y-6">
          {/* 1. Intentional Educational Bug Toggles */}
          <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bug className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              {bn ? 'ইচ্ছাকৃত SQA বাগ টগল (ট্রেইনার কন্ট্রোল)' : 'Intentional SQA Bug Toggles (Trainer Control)'}
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBugToggles(DEFAULT_BUG_TOGGLES)}
              className="sqa-surface rounded-lg px-3 py-1 text-xs font-semibold"
            >
              {bn ? 'সব বাগ চালু (অনুশীলন)' : 'Enable All Bugs'}
            </button>
            <button
              type="button"
              onClick={() =>
                setBugToggles({
                  age17Bypass: false,
                  resetNoOp: false,
                  negativeQuantity: false,
                  uiOverlapAndBrokenImage: false,
                })
              }
              className="sqa-surface rounded-lg px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              {bn ? 'সব বাগ ফিক্স (পাস মোড)' : 'Fix All Bugs (Pass Mode)'}
            </button>
          </div>
        </div>

        <div className="grid gap-3 @sm:grid-cols-2">
          {(
            [
              { key: 'age17Bypass', bn: 'নিবন্ধনে বয়স ১৭ বাইপাস বাগ', en: 'Registration: Age 17 validation bypass' },
              { key: 'resetNoOp', bn: 'নিবন্ধন রিসেট বোতাম কাজ না করার বাগ', en: 'Registration: Reset button no-op bug' },
              { key: 'negativeQuantity', bn: 'অর্ডার ফর্মে ঋণাত্মক/শূন্য পরিমাণ বাগ', en: 'Orders: Allow negative / zero quantity' },
              { key: 'uiOverlapAndBrokenImage', bn: 'UI/UX ওভারল্যাপ ও ভাঙা ছবির বাগ', en: 'UI Audit: Overlapping CTA & broken image' },
            ] as const
          ).map((item) => (
            <label key={item.key} className="sqa-surface flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-semibold">
              <span>{bn ? item.bn : item.en}</span>
              <input
                type="checkbox"
                checked={bugToggles[item.key]}
                onChange={(e) => setBugToggles((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          ))}
        </div>

        {/* Instant Admin Master Switch for Guest Bug-Fix Toggle */}
        <div className="sqa-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-bold">
              {bn
                ? 'গেস্ট মোডে নিরাপদ বাগ-ফিক্স প্র্যাকটিস সুইচ (মাস্টার কন্ট্রোল)'
                : 'Guest Mode Safe Bug-Fix Practice Switch (Master Control)'}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {siteSettings.allow_guest_bug_toggle
                ? bn
                  ? 'চালু (ON): গেস্টরা নিজের সেশনে Buggy Build ও Fixed Build পরিবর্তন করে Retest পরীক্ষা করতে পারবেন।'
                  : 'ON: Guests can safely switch between Buggy Build & Fixed Build in their own browser to practice Retesting.'
                : bn
                ? 'বন্ধ (OFF): গেস্ট স্ক্রিন থেকে বাগ সুইচ লুকানো থাকবে এবং সব বাগ বাধ্যতামূলক চালু থাকবে (পরীক্ষা মোড)।'
                : 'OFF: Switch is hidden from Guests and all intentional bugs stay locked ON (Exam / Bug Hunt mode).'}
            </p>
          </div>
          <button
            type="button"
            disabled={savingSite}
            onClick={async () => {
              const nextVal = !siteSettings.allow_guest_bug_toggle;
              setSavingSite(true);
              try {
                await persistSiteSettingsRow({ allow_guest_bug_toggle: nextVal });
                showToast(
                  nextVal
                    ? bn
                      ? 'গেস্ট বাগ-ফিক্স সুইচ চালু (ON) ও Supabase-এ সংরক্ষিত হয়েছে।'
                      : 'Guest bug-fix switch enabled (ON) & saved.'
                    : bn
                    ? 'গেস্ট বাগ-ফিক্স সুইচ বন্ধ (OFF) করা হয়েছে (বাগ-হান্ট মোড)।'
                    : 'Guest bug-fix switch disabled (OFF — Exam mode).'
                );
              } catch (error) {
                showToast(getErrorMessage(error, 'Failed to update guest switch'), 'error');
              } finally {
                setSavingSite(false);
              }
            }}
            className={`w-full sm:w-auto sm:shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold text-center transition ${
              siteSettings.allow_guest_bug_toggle
                ? 'sqa-btn-primary'
                : 'sqa-subtle text-rose-700 dark:text-rose-300'
            }`}
          >
            {siteSettings.allow_guest_bug_toggle
              ? bn
                ? 'অবস্থা: চালু (ON) — বন্ধ করুন'
                : 'Status: ON — Turn OFF'
              : bn
              ? 'অবস্থা: বন্ধ (OFF) — চালু করুন'
              : 'Status: OFF — Turn ON'}
          </button>
        </div>
      </section>

      {/* 2. Site Settings & Dashboard Announcement */}
      <form onSubmit={handleSaveSiteSettings} className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">{bn ? 'সাইট সেটিংস ও ড্যাশবোর্ড ঘোষণা' : 'Site Settings & Dashboard Announcement'}</h3>
          </div>
          <button
            type="button"
            onClick={applyRecommendedDashboardAnnouncement}
            className="sqa-surface rounded-lg px-3 py-1 text-xs font-semibold text-[var(--accent)]"
          >
            {bn ? 'ড্যাশবোর্ড ঘোষণা আধুনিক করুন' : 'Use Clean Dashboard Notice'}
          </button>
        </div>

        <div className="grid gap-4 @sm:grid-cols-2 @xl:grid-cols-4">
          <label className="text-xs font-medium">
            <span>{bn ? 'ডিফল্ট থিম' : 'Default Theme'}</span>
            <select
              value={siteSettings.default_theme}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, default_theme: e.target.value as ThemeName }))}
              className="sqa-input mt-1 w-full px-3 py-2 text-xs"
            >
              {Object.entries(THEMES).map(([k, v]) => (
                <option key={k} value={k}>{bn ? v.bn : v.en}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium">
            <span>{bn ? 'ডিফল্ট ভাষা' : 'Default Language'}</span>
            <select
              value={siteSettings.default_language}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, default_language: e.target.value as Language }))}
              className="sqa-input mt-1 w-full px-3 py-2 text-xs"
            >
              <option value="bn">BN</option>
              <option value="en">EN</option>
            </select>
          </label>

          <label className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold self-end">
            <input
              type="checkbox"
              checked={siteSettings.lock_theme}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, lock_theme: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{bn ? 'থিম লক করুন' : 'Lock Theme'}</span>
          </label>

          <label className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold self-end">
            <input
              type="checkbox"
              checked={siteSettings.lock_language}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, lock_language: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{bn ? 'ভাষা লক করুন' : 'Lock Language'}</span>
          </label>
        </div>

        <div className="grid gap-3 @sm:grid-cols-2 @xl:grid-cols-4">
          <label className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={siteSettings.guest_enabled}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, guest_enabled: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{bn ? 'গেস্ট মোড চালু' : 'Enable Guest Mode'}</span>
          </label>
          <label className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={siteSettings.allow_guest_export}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, allow_guest_export: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{bn ? 'গেস্ট CSV এক্সপোর্ট অনুমতি' : 'Allow Guest CSV Export'}</span>
          </label>
          <label className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={siteSettings.allow_guest_bug_toggle}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, allow_guest_bug_toggle: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{bn ? 'গেস্ট বাগ-ফিক্স সুইচ' : 'Allow Guest Bug Toggle'}</span>
          </label>
          <label className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={siteSettings.show_announcement}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, show_announcement: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>{bn ? 'ড্যাশবোর্ড ঘোষণা দেখান' : 'Show Dashboard Announcement'}</span>
          </label>
        </div>

        <div className="grid gap-3 @sm:grid-cols-2">
          <label className="text-xs font-medium">
            <span>{bn ? 'ড্যাশবোর্ড ঘোষণা (BN)' : 'Dashboard Announcement (BN)'}</span>
            <input
              value={siteSettings.announcement_bn}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, announcement_bn: e.target.value }))}
              className="sqa-input mt-1 w-full px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-medium">
            <span>{bn ? 'ড্যাশবোর্ড ঘোষণা (EN)' : 'Dashboard Announcement (EN)'}</span>
            <input
              value={siteSettings.announcement_en}
              onChange={(e) => setSiteSettings((prev) => ({ ...prev, announcement_en: e.target.value }))}
              className="sqa-input mt-1 w-full px-3 py-2 text-xs"
            />
          </label>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold">{bn ? 'দৃশ্যমান মডিউল ট্যাব' : 'Visible Public Module Tabs'}</p>
          <div className="grid gap-2 @sm:grid-cols-2 @lg:grid-cols-3 @xl:grid-cols-4">
            {ALL_PUBLIC_TABS.map((key) => {
              const meta = TAB_META.find((m) => m.key === key);
              return (
                <label key={key} className="sqa-surface flex items-center gap-2 rounded-lg px-3 py-2 text-xs">
                  <input
                    type="checkbox"
                    checked={siteSettings.visible_tabs.includes(key)}
                    onChange={() => toggleVisibleTab(key)}
                    className="h-3.5 w-3.5 accent-[var(--accent)]"
                  />
                  <span className="truncate">{meta?.num} · {bn ? meta?.bn : meta?.en}</span>
                </label>
              );
            })}
          </div>
        </div>

        <button type="submit" disabled={savingSite} className="sqa-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold">
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{savingSite ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : (bn ? 'সাইট সেটিংস সংরক্ষণ' : 'Save Site Settings')}</span>
        </button>
      </form>
        </div>
      )}

      {adminTab === 'theme-brand' && (
        <div className="space-y-6">
          {/* 3. Light Theme & Brand Colors Customizer */}
          <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">{bn ? 'ক্লিন লাইট থিম ও ব্র্যান্ড কালার' : 'Clean Light Theme & Brand Colors'}</h3>
          </div>
          <span
            className={`font-mono text-xs font-bold ${
              contrastScore >= 7
                ? 'text-emerald-600 dark:text-emerald-400'
                : contrastScore >= 4.5
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            WCAG Contrast: {contrastScore.toFixed(2)}:1 {contrastScore >= 7 ? '✓ AAA' : contrastScore >= 4.5 ? '✓ AA' : '× Low'}
          </span>
        </div>

        {/* Live Theme & Contrast Preview Card */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs transition-colors"
          style={{
            backgroundColor: lightDraft.surface,
            color: lightDraft.text,
            borderColor: lightDraft.border,
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-extrabold text-sm shadow-xs"
              style={{ backgroundColor: lightDraft.accent, color: '#ffffff' }}
            >
              Aa
            </span>
            <div>
              <p className="font-bold">
                {bn ? 'লাইভ লাইট থিম প্রিভিউ (Surface ও Text)' : 'Live Light Theme Preview (Surface & Text)'}
              </p>
              <p className="text-[11px] opacity-75">
                {bn ? 'অ্যাক্সেসিবিলিটি মানদণ্ড AA >= 4.5:1 · AAA >= 7.0:1' : 'Accessibility Benchmark: AA >= 4.5:1 · AAA >= 7.0:1'}
              </p>
            </div>
          </div>
          <div className="w-full sm:w-40 space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10">
              <motion.div
                style={{ transformOrigin: 'left' }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.min(1, contrastScore / 12) }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full w-full rounded-full ${
                  contrastScore >= 7
                    ? 'bg-emerald-500'
                    : contrastScore >= 4.5
                    ? 'bg-sky-500'
                    : 'bg-rose-500'
                }`}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 @sm:grid-cols-3 sm:gap-3 @xl:grid-cols-5">
          {(['background', 'surface', 'accent', 'text', 'border'] as const).map((field) => (
            <label key={field} className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-xl p-2.5 sm:px-3 sm:py-2 text-xs font-semibold capitalize">
              <div className="min-w-0">
                <span className="block truncate">{field}</span>
                <span className="block font-mono text-[10px] font-normal uppercase text-[var(--text-muted)]">
                  {lightDraft[field]}
                </span>
              </div>
              <input
                type="color"
                value={lightDraft[field]}
                onChange={(e) => setLightDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                className="h-7 w-9 shrink-0 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3 @xl:grid-cols-4">
          {(['primary_light', 'primary_dark', 'accent_light', 'accent_dark'] as const).map((field) => (
            <label key={field} className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-xl p-2.5 sm:px-3 sm:py-2 text-xs font-semibold">
              <div className="min-w-0">
                <span className="block truncate">{field.replace('_', ' ')}</span>
                <span className="block font-mono text-[10px] font-normal uppercase text-[var(--text-muted)]">
                  {brandColorsDraft[field]}
                </span>
              </div>
              <input
                type="color"
                value={brandColorsDraft[field]}
                onChange={(e) => setBrandColorsDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                className="h-7 w-9 shrink-0 cursor-pointer rounded border-0 bg-transparent"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleSaveLightTheme} disabled={savingTheme} className="sqa-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
            {savingTheme ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : (bn ? 'থিম ও ব্র্যান্ড কালার সংরক্ষণ' : 'Save Theme & Brand Colors')}
          </button>
          <button
            type="button"
            onClick={() => {
              setLightDraft(LIGHT_THEME_DEFAULTS);
              setBrandColorsDraft(BRAND_TITLE_COLOR_DEFAULTS);
            }}
            className="sqa-surface rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {bn ? 'ডিফল্ট রিসেট' : 'Reset Defaults'}
          </button>
        </div>
      </section>

      {/* 4. Brand Title Studio (Add/Remove Runs + Live Preview) */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TypeIcon className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">{bn ? 'ব্র্যান্ড শিরোনাম স্টুডিও' : 'Brand Title Studio'}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="sqa-surface inline-flex rounded-lg p-0.5">
              {(['bn', 'en'] as const).map((langOption) => {
                const active = brandLangTab === langOption;
                return (
                  <button
                    key={langOption}
                    type="button"
                    onClick={() => setBrandLangTab(langOption)}
                    className={`relative rounded-md px-3 py-1 text-xs font-semibold uppercase transition-colors ${
                      active ? 'text-white' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-brand-lang-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="sqa-btn-primary absolute inset-0 rounded-md"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{langOption}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() =>
                setBrandRunsDraft((prev) => ({
                  ...prev,
                  [brandLangTab]: [...prev[brandLangTab], { text: ' Pro', part: 'accent' }],
                }))
              }
              className="sqa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--accent)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bn ? 'অংশ যোগ' : 'Add Run'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setBrandRunsDraft((prev) => ({
                  ...prev,
                  [brandLangTab]: BRAND_TITLE_TEXT_DEFAULTS[brandLangTab],
                }))
              }
              className="sqa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{bn ? 'ডিফল্ট' : 'Reset'}</span>
            </button>
          </div>
        </div>

        {/* Live Brand Preview */}
        <div className="sqa-surface rounded-xl px-4 py-3 text-lg font-extrabold">
          <BrandTitle
            language={brandLangTab}
            componentStyles={{ ...componentStyles, brand_title: brandRunsDraft }}
            themeOverrides={{ ...siteSettings.theme_overrides, brand: brandColorsDraft }}
            isDark={appearance === 'dark'}
          />
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          {bn
            ? 'প্রতিটি অক্ষর বা শব্দের (Run) জন্য আলাদা রঙ, Bold (B), Italic (I), ফন্ট ও আকার পরিবর্তন করতে পারবেন। কাস্টম রঙ বাদ দিলে Primary/Accent থিম রঙ ব্যবহৃত হবে।'
            : 'Customize individual color, Bold (B), Italic (I), font, and size for each letter or word run. Clear custom color to inherit theme Primary/Accent.'}
        </p>

        <div className="space-y-2.5">
          <div className="hidden @xl:grid @xl:grid-cols-[minmax(130px,1.5fr)_110px_84px_104px_minmax(130px,1.1fr)_76px_38px] items-center gap-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            <span>{bn ? 'টেক্সট অংশ' : 'Text Run'}</span>
            <span>{bn ? 'রঙ' : 'Color'}</span>
            <span>{bn ? 'স্টাইল' : 'Style'}</span>
            <span>{bn ? 'ভূমিকা' : 'Role'}</span>
            <span>{bn ? 'ফন্ট' : 'Font'}</span>
            <span>{bn ? 'আকার' : 'Size'}</span>
            <span className="sr-only">{bn ? 'মুছুন' : 'Delete'}</span>
          </div>

          {brandRunsDraft[brandLangTab].map((run, idx) => {
            const fallbackHex =
              run.part === 'accent'
                ? appearance === 'dark'
                  ? brandColorsDraft.accent_dark
                  : brandColorsDraft.accent_light
                : appearance === 'dark'
                ? brandColorsDraft.primary_dark
                : brandColorsDraft.primary_light;
            const isBold = (run.fontWeight ?? 700) >= 700;
            const isItalic = run.fontStyle === 'italic';

            return (
              <div
                key={idx}
                className="sqa-surface grid grid-cols-1 gap-2 rounded-xl p-3 @sm:grid-cols-2 @xl:grid-cols-[minmax(130px,1.5fr)_110px_84px_104px_minmax(130px,1.1fr)_76px_38px] items-center"
              >
                <input
                  value={run.text}
                  aria-label={`Run ${idx + 1} text`}
                  onChange={(e) => {
                    const next = [...brandRunsDraft[brandLangTab]];
                    next[idx] = { ...next[idx], text: e.target.value };
                    setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                  }}
                  className="sqa-input h-9 w-full min-w-0 px-2.5 text-xs font-semibold @sm:col-span-2 @xl:col-span-1"
                />

                {/* Per-run custom color picker + clear button */}
                <div className="sqa-subtle flex h-9 items-center justify-between gap-1.5 rounded-lg px-2">
                  <input
                    type="color"
                    title={bn ? 'এই অংশের রঙ নির্বাচন করুন' : 'Pick custom color for this run'}
                    aria-label={`Run ${idx + 1} color`}
                    value={run.color || fallbackHex}
                    onChange={(e) => {
                      const next = [...brandRunsDraft[brandLangTab]];
                      next[idx] = { ...next[idx], color: e.target.value };
                      setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                    }}
                    className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  {run.color ? (
                    <button
                      type="button"
                      title={bn ? 'থিম রঙে ফিরুন' : 'Reset to theme color'}
                      aria-label="Clear custom run color"
                      onClick={() => {
                        const next = [...brandRunsDraft[brandLangTab]];
                        const updated = { ...next[idx] };
                        delete updated.color;
                        next[idx] = updated;
                        setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                      }}
                      className="rounded p-1 text-[var(--text-muted)] hover:text-rose-500"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-[10px] font-medium text-[var(--text-muted)]">Auto</span>
                  )}
                </div>

                {/* Bold & Italic toggles */}
                <div className="flex h-9 items-center gap-1.5">
                  <button
                    type="button"
                    title={bn ? 'বোল্ড (Bold)' : 'Bold'}
                    onClick={() => {
                      const next = [...brandRunsDraft[brandLangTab]];
                      next[idx] = { ...next[idx], fontWeight: isBold ? 500 : 800 };
                      setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                    }}
                    className={`flex-1 h-9 rounded-lg border text-xs font-extrabold ${
                      isBold
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    B
                  </button>
                  <button
                    type="button"
                    title={bn ? 'ইটালিক (Italic)' : 'Italic'}
                    onClick={() => {
                      const next = [...brandRunsDraft[brandLangTab]];
                      next[idx] = { ...next[idx], fontStyle: isItalic ? 'normal' : 'italic' };
                      setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                    }}
                    className={`flex-1 h-9 rounded-lg border font-serif text-xs italic font-bold ${
                      isItalic
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    I
                  </button>
                </div>

                <select
                  value={run.part}
                  aria-label={`Run ${idx + 1} theme part`}
                  onChange={(e) => {
                    const next = [...brandRunsDraft[brandLangTab]];
                    next[idx] = { ...next[idx], part: e.target.value as 'primary' | 'accent' };
                    setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                  }}
                  className="sqa-input h-9 w-full min-w-0 px-2 text-xs"
                >
                  <option value="primary">Primary</option>
                  <option value="accent">Accent</option>
                </select>

                <select
                  value={run.fontFamily || ''}
                  aria-label={`Run ${idx + 1} font family`}
                  onChange={(e) => {
                    const next = [...brandRunsDraft[brandLangTab]];
                    next[idx] = { ...next[idx], fontFamily: e.target.value || undefined };
                    setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                  }}
                  className="sqa-input h-9 w-full min-w-0 px-2 text-xs"
                >
                  {BRAND_TITLE_FONTS.map((f) => (
                    <option key={f.labelEn} value={f.value}>{bn ? f.labelBn : f.labelEn}</option>
                  ))}
                </select>

                <input
                  type="number"
                  min={12}
                  max={36}
                  placeholder="px"
                  aria-label={`Run ${idx + 1} font size`}
                  value={run.fontSize || ''}
                  onChange={(e) => {
                    const next = [...brandRunsDraft[brandLangTab]];
                    next[idx] = { ...next[idx], fontSize: e.target.value ? Number(e.target.value) : undefined };
                    setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                  }}
                  className="sqa-input h-9 w-full min-w-0 px-2 text-xs font-mono"
                />

                <button
                  type="button"
                  disabled={brandRunsDraft[brandLangTab].length <= 1}
                  onClick={() => {
                    const next = brandRunsDraft[brandLangTab].filter((_, i) => i !== idx);
                    setBrandRunsDraft((prev) => ({ ...prev, [brandLangTab]: next }));
                  }}
                  aria-label="Remove run"
                  className="sqa-subtle inline-flex h-9 w-full @xl:w-9 shrink-0 items-center justify-center rounded-lg text-rose-600 disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        <button type="button" onClick={handleSaveBrandTitleRuns} disabled={savingComp} className="sqa-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
          {bn ? 'ব্র্যান্ড শিরোনাম সংরক্ষণ' : 'Save Brand Title'}
        </button>
      </section>
        </div>
      )}

      {adminTab === 'cms' && (
        /* 5. Content & Inline CMS Customizer */
        <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{bn ? 'কনটেন্ট, স্বাগতম বার্তা ও মডিউল টেক্সট CMS' : 'Content, Welcome Notice & Module Copy CMS'}</h3>
          <label className="sqa-surface flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={inlineCmsEnabled}
              onChange={(e) => setInlineCmsEnabled(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent)]"
            />
            <span>{bn ? 'ইনলাইন ক্লিক-এডিট মোড' : 'Inline Click-to-Edit Mode'}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              value={cmsSearch}
              onChange={(e) => setCmsSearch(e.target.value)}
              placeholder={bn ? 'কী, শিরোনাম বা টেক্সট খুঁজুন…' : 'Search CMS key, label, or copy…'}
              aria-label={bn ? 'CMS টেক্সট খুঁজুন' : 'Search CMS copy'}
              className="sqa-input h-9 w-full pl-8 pr-8 text-xs"
            />
            {cmsSearch && (
              <button
                type="button"
                onClick={() => setCmsSearch('')}
                aria-label={bn ? 'সার্চ মুছুন' : 'Clear search'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            {filteredCmsKeys.length} / {CURATED_CMS_KEYS.length} {bn ? 'কী' : 'keys'}
          </span>
        </div>

        {filteredCmsKeys.length === 0 ? (
          <div className="sqa-surface rounded-xl p-6 text-center text-xs text-[var(--text-muted)] space-y-2">
            <p>{bn ? `"${cmsSearch}" এর সাথে কোনো CMS কী মেলেনি।` : `No CMS keys matched "${cmsSearch}".`}</p>
            <button
              type="button"
              onClick={() => setCmsSearch('')}
              className="sqa-subtle rounded-lg px-3 py-1 font-semibold text-[var(--accent)]"
            >
              {bn ? 'ফিল্টার মুছুন' : 'Clear Filter'}
            </button>
          </div>
        ) : (
          <div className="grid gap-3 @sm:grid-cols-2">
            {filteredCmsKeys.map((item) => {
              const valBn = siteSettings.content_overrides.bn[item.key] ?? item.defaultBn;
              const valEn = siteSettings.content_overrides.en[item.key] ?? item.defaultEn;
              return (
                <div key={item.key} className="sqa-surface min-w-0 space-y-2 rounded-xl p-3">
                  <p className="font-mono text-[11px] font-semibold text-[var(--accent)] break-words">{item.label}</p>
                  <input
                    value={valBn}
                    onChange={(e) => updateContentOverride(item.key, e.target.value, valEn)}
                    placeholder="BN"
                    className="sqa-input w-full px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={valEn}
                    onChange={(e) => updateContentOverride(item.key, valBn, e.target.value)}
                    placeholder="EN"
                    className="sqa-input w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
              );
            })}
          </div>
        )}

        <button type="button" onClick={handleSaveContentCms} disabled={savingContent} className="sqa-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
          {savingContent ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : (bn ? 'কনটেন্ট CMS সংরক্ষণ' : 'Save Content Overrides')}
        </button>
      </section>
      )}

      {adminTab === 'ui-styles' && (
        /* 6. Button Style & Component Style Customizer */
        <div className="grid gap-6 @xl:grid-cols-[repeat(2,minmax(0,1fr))]">
        <section className="@container sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Paintbrush className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">{bn ? 'বোতাম স্টাইল কাস্টমাইজার' : 'Button Style Customizer'}</h3>
          </div>

          <select
            value={selectedBtnKey}
            onChange={(e) => {
              const key = e.target.value;
              setSelectedBtnKey(key);
              setBtnDraft(siteSettings.button_overrides[key] ?? {});
            }}
            className="sqa-input w-full min-w-0 px-3 py-2 text-xs font-semibold"
          >
            {CURATED_BUTTON_KEYS.map((b) => (
              <option key={b.key} value={b.key}>{b.label}</option>
            ))}
          </select>

          {/* Live Button Preview */}
          <div className="sqa-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[var(--text-muted)]">
                {bn ? 'লাইভ বোতাম প্রিভিউ' : 'Live Button Preview'}
              </p>
              <p className="truncate font-mono text-[10px] text-[var(--accent)]">{selectedBtnKey}</p>
            </div>
            <button
              type="button"
              style={{
                backgroundColor: btnDraft.background || '#087f8c',
                color: btnDraft.text || '#ffffff',
                borderColor: btnDraft.border || '#087f8c',
                borderRadius: `${btnDraft.radius ?? 10}px`,
              }}
              className="inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-bold shadow-xs transition-transform active:scale-95"
            >
              <span
                style={{
                  backgroundColor: btnDraft.iconBackground || '#065f6b',
                  color: btnDraft.icon || '#ffffff',
                  borderRadius: `${btnDraft.iconRadius ?? 6}px`,
                  padding: '3px',
                }}
                className="inline-flex items-center justify-center"
              >
                <Sparkles
                  style={{ width: `${btnDraft.iconSize ?? 14}px`, height: `${btnDraft.iconSize ?? 14}px` }}
                  aria-hidden="true"
                />
              </span>
              <span className="truncate max-w-[180px]">{selectedBtnMeta.label.split(' (')[0]}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 text-xs @sm:grid-cols-2">
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Background</span>
              <input type="color" value={btnDraft.background || '#087f8c'} onChange={(e) => setBtnDraft((p) => ({ ...p, background: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Hover Bg</span>
              <input type="color" value={btnDraft.hover || '#0e7490'} onChange={(e) => setBtnDraft((p) => ({ ...p, hover: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Text</span>
              <input type="color" value={btnDraft.text || '#ffffff'} onChange={(e) => setBtnDraft((p) => ({ ...p, text: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Border</span>
              <input type="color" value={btnDraft.border || '#087f8c'} onChange={(e) => setBtnDraft((p) => ({ ...p, border: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon Color</span>
              <input type="color" value={btnDraft.icon || '#ffffff'} onChange={(e) => setBtnDraft((p) => ({ ...p, icon: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon Bg</span>
              <input type="color" value={btnDraft.iconBackground || '#065f6b'} onChange={(e) => setBtnDraft((p) => ({ ...p, iconBackground: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Radius (px)</span>
              <input
                type="number"
                min={0}
                max={24}
                value={btnDraft.radius ?? 10}
                onChange={(e) => setBtnDraft((p) => ({ ...p, radius: Number(e.target.value) }))}
                className="w-14 shrink-0 bg-transparent text-right font-mono"
              />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon Size (px)</span>
              <input
                type="number"
                min={10}
                max={28}
                value={btnDraft.iconSize ?? 16}
                onChange={(e) => setBtnDraft((p) => ({ ...p, iconSize: Number(e.target.value) }))}
                className="w-14 shrink-0 bg-transparent text-right font-mono"
              />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon Radius (px)</span>
              <input
                type="number"
                min={0}
                max={16}
                value={btnDraft.iconRadius ?? 6}
                onChange={(e) => setBtnDraft((p) => ({ ...p, iconRadius: Number(e.target.value) }))}
                className="w-14 shrink-0 bg-transparent text-right font-mono"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleSaveButtonStyle} disabled={savingButton} className="sqa-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              {savingButton ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : (bn ? 'বোতাম স্টাইল সংরক্ষণ' : 'Save Button Style')}
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  const next = { ...siteSettings.button_overrides };
                  delete next[selectedBtnKey];
                  setBtnDraft({});
                  await persistSiteSettingsRow({ button_overrides: next });
                  showToast(bn ? 'বোতামের স্টাইল রিসেট হয়েছে।' : 'Button style reset.');
                } catch (error) {
                  showToast(getErrorMessage(error, 'Button reset failed'), 'error');
                }
              }}
              className="sqa-surface rounded-xl px-3 py-2 text-xs font-semibold"
            >
              {bn ? 'রিসেট' : 'Reset'}
            </button>
          </div>
        </section>

        <section className="@container sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5 space-y-4">
          <h3 className="text-sm font-bold">{bn ? 'গ্লোবাল আইকন ও ফর্ম স্টাইল' : 'Global Icon & Form Style'}</h3>
          <div className="grid grid-cols-1 gap-2.5 text-xs @sm:grid-cols-2">
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon (Light)</span>
              <input type="color" value={compDraft.icon_light} onChange={(e) => setCompDraft((p) => ({ ...p, icon_light: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon (Dark)</span>
              <input type="color" value={compDraft.icon_dark} onChange={(e) => setCompDraft((p) => ({ ...p, icon_dark: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Bg (Light)</span>
              <input type="color" value={compDraft.form_background_light} onChange={(e) => setCompDraft((p) => ({ ...p, form_background_light: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Bg (Dark)</span>
              <input type="color" value={compDraft.form_background_dark} onChange={(e) => setCompDraft((p) => ({ ...p, form_background_dark: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Text (Light)</span>
              <input type="color" value={compDraft.form_text_light} onChange={(e) => setCompDraft((p) => ({ ...p, form_text_light: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Text (Dark)</span>
              <input type="color" value={compDraft.form_text_dark} onChange={(e) => setCompDraft((p) => ({ ...p, form_text_dark: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Border (Light)</span>
              <input type="color" value={compDraft.form_border_light} onChange={(e) => setCompDraft((p) => ({ ...p, form_border_light: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Border (Dark)</span>
              <input type="color" value={compDraft.form_border_dark} onChange={(e) => setCompDraft((p) => ({ ...p, form_border_dark: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Focus (Light)</span>
              <input type="color" value={compDraft.form_focus_light} onChange={(e) => setCompDraft((p) => ({ ...p, form_focus_light: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Focus (Dark)</span>
              <input type="color" value={compDraft.form_focus_dark} onChange={(e) => setCompDraft((p) => ({ ...p, form_focus_dark: e.target.value }))} className="shrink-0" />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Icon Size (px)</span>
              <input
                type="number"
                min={12}
                max={28}
                value={compDraft.icon_size}
                onChange={(e) => setCompDraft((p) => ({ ...p, icon_size: Number(e.target.value) }))}
                className="w-14 shrink-0 bg-transparent text-right font-mono"
              />
            </label>
            <label className="sqa-surface flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2">
              <span className="truncate">Form Radius (4–12 px)</span>
              <input
                type="number"
                min={4}
                max={12}
                value={Math.min(12, Math.max(4, compDraft.form_radius))}
                onChange={(e) => setCompDraft((p) => ({ ...p, form_radius: Number(e.target.value) }))}
                className="w-14 shrink-0 bg-transparent text-right font-mono"
              />
            </label>
          </div>
          <button type="button" onClick={handleSaveComponentStyles} disabled={savingComp} className="sqa-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
            {savingComp ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : (bn ? 'কম্পোনেন্ট স্টাইল সংরক্ষণ' : 'Save Component Styles')}
          </button>
        </section>
        </div>
      )}
    </div>
  );
};
