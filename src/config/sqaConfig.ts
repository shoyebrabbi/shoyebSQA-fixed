import type {
  BrandTitleColors,
  BrandTitleRun,
  BugToggles,
  ComponentStyleOverrides,
  Language,
  LightThemeCustomColors,
  SiteSettings,
  TabCategory,
  TabKey,
  ThemeName,
} from '../types/sqa';

export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || 'md.shoyeb.rabbi@gmail.com').toLowerCase();
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://kmwjbvbraveiticesexm.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable__rWwIO8-QwBLF8_uOOVLPA_N2MacjAb';
export const AUTH_REDIRECT_URL =
  typeof window !== 'undefined' && window.location.protocol.startsWith('http')
    ? `${window.location.origin}/`
    : 'https://shoyebrabbi.github.io/SQA-live-testing-hub/';

export const STORAGE_KEYS = {
  CONTENT_CMS: 'sqa-content-overrides',
  CONTENT_CMS_PENDING: 'sqa-content-overrides-pending-sync',
  BUTTON_CMS: 'sqa-button-overrides',
  BUTTON_CMS_PENDING: 'sqa-button-overrides-pending-sync',
  THEME_CMS: 'sqa-theme-overrides',
  THEME_CMS_PENDING: 'sqa-theme-overrides-pending-sync',
  COMPONENT_STYLE: 'sqa-component-style-overrides',
  COMPONENT_STYLE_PENDING: 'sqa-component-style-overrides-pending-sync',
  BUG_TOGGLES: 'sqa-bug-toggles',
  CHALLENGE_PROGRESS: 'sqa-challenge-progress',
  LANGUAGE: 'sqa-language',
  THEME: 'sqa-color-theme',
  APPEARANCE: 'sqa-theme',
  CUSTOM_TEST_CASES: 'sqa-custom-test-cases',
  TEST_PLAN: 'sqa-test-plan',
  EXPLORATORY_SESSIONS: 'sqa-exploratory-sessions',
  SITE_SETTINGS_EXTRA: 'sqa-site-settings-extra',
  SUITE_RESULTS: 'sqa-suite-results',
  BUG_COLLAB: 'sqa-bug-collab-v1',
} as const;

export const THEMES: Record<ThemeName, { bn: string; en: string; mode: 'light' | 'dark'; background: string }> = {
  aurora: { bn: 'অরোরা ডার্ক', en: 'Aurora Dark', mode: 'dark', background: '#07111f' },
  'midnight-violet': { bn: 'মিডনাইট ভায়োলেট', en: 'Midnight Violet', mode: 'dark', background: '#100b1f' },
  'arctic-light': { bn: 'ক্লিন লাইট', en: 'Clean Light', mode: 'light', background: '#f4f8fc' },
};

export const ALL_PUBLIC_TABS: TabKey[] = [
  'registration',
  'orders',
  'ui',
  'suite',
  'api',
  'database',
  'security',
  'bugs',
  'automation',
  'edge-cases',
  'ai-copilot',
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  default_theme: 'arctic-light',
  lock_theme: false,
  default_language: 'bn',
  lock_language: false,
  guest_enabled: true,
  allow_guest_export: true,
  allow_guest_bug_toggle: true,
  visible_tabs: ALL_PUBLIC_TABS,
  content_overrides: { bn: {}, en: {} },
  button_overrides: {},
  theme_overrides: {},
  show_announcement: false,
  announcement_bn: '',
  announcement_en: '',
};

export const DEFAULT_BUG_TOGGLES: BugToggles = {
  age17Bypass: true,
  resetNoOp: true,
  negativeQuantity: true,
  uiOverlapAndBrokenImage: true,
};

export const LIGHT_THEME_DEFAULTS: LightThemeCustomColors = {
  background: '#edf5ff',
  surface: '#ffffff',
  accent: '#087f8c',
  text: '#172033',
  border: '#cbddea',
};

export const BRAND_TITLE_COLOR_DEFAULTS: BrandTitleColors = {
  primary_light: '#172033',
  primary_dark: '#f1f5f9',
  accent_light: '#0e7490',
  accent_dark: '#34d399',
};

export const BRAND_TITLE_TEXT_DEFAULTS: Record<Language, BrandTitleRun[]> = {
  bn: [
    { text: 'SQA এ টু জেড ', part: 'primary' },
    { text: 'লাইভ টেস্টিং হাব', part: 'accent' },
  ],
  en: [
    { text: 'SQA A to Z ', part: 'primary' },
    { text: 'Live Testing Hub', part: 'accent' },
  ],
};

export const COMPONENT_STYLE_DEFAULTS: Required<Omit<ComponentStyleOverrides, 'brand_title'>> = {
  icon_light: '#0e7490',
  icon_dark: '#34d399',
  icon_size: 18,
  form_background_light: '#ffffff',
  form_text_light: '#142235',
  form_border_light: '#cbd8e6',
  form_focus_light: '#087f8c',
  form_background_dark: '#081424',
  form_text_dark: '#e8eff7',
  form_border_dark: '#253852',
  form_focus_dark: '#34d399',
  form_radius: 10,
};

export const BRAND_TITLE_FONTS = [
  { labelBn: 'ডিফল্ট', labelEn: 'Default', value: '' },
  { labelBn: 'Plus Jakarta Sans', labelEn: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { labelBn: 'System UI', labelEn: 'System UI', value: 'system-ui, sans-serif' },
  { labelBn: 'Georgia', labelEn: 'Georgia', value: 'Georgia, serif' },
  { labelBn: 'JetBrains Mono', labelEn: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
];

export const RBAC_PERMISSIONS: Array<{ key: string; bn: string; en: string; roles: string[] }> = [
  { key: 'view', bn: 'পরীক্ষার দৃশ্য ও চেকলিস্ট দেখা', en: 'View test scenarios and checklists', roles: ['Admin', 'QA', 'User'] },
  { key: 'run', bn: 'পরীক্ষা চালানো ও ফল নথিভুক্ত করা', en: 'Run tests and record results', roles: ['Admin', 'QA'] },
  { key: 'bugs', bn: 'বাগ প্রতিবেদন তৈরি ও হালনাগাদ করা', en: 'Create and update bug reports', roles: ['Admin', 'QA'] },
  { key: 'admin', bn: 'পরীক্ষণ ব্যবহারকারী ও প্রশাসনিক সেটিংস পরিচালনা', en: 'Manage test users and admin settings', roles: ['Admin'] },
];

export const SUITE_CASES: Array<{ id: string; reqId: string; bn: string; en: string; typeBn: string; typeEn: string }> = [
  { id: 'TC-001', reqId: 'REQ-01', bn: 'সঠিক তথ্য দিয়ে ব্যবহারকারী নিবন্ধন সফল হয়', en: 'User registration submits with valid details', typeBn: 'কার্যকরী', typeEn: 'Functional' },
  { id: 'TC-002', reqId: 'REQ-01', bn: 'অবৈধ ইমেইল প্রত্যাখ্যাত হয়', en: 'Invalid email is rejected', typeBn: 'নেগেটিভ', typeEn: 'Negative' },
  { id: 'TC-003', reqId: 'REQ-01', bn: 'পাসওয়ার্ডের ৬–১২ অক্ষরের সীমা যাচাই হয়', en: 'Password 6–12 character boundary is validated', typeBn: 'সীমামান', typeEn: 'Boundary' },
  { id: 'TC-004', reqId: 'REQ-01', bn: 'বয়স ১৮–৬০ সীমার মান যাচাই হয়', en: 'Age 18–60 boundary validation is enforced', typeBn: 'সীমামান', typeEn: 'Boundary' },
  { id: 'TC-005', reqId: 'REQ-01', bn: 'নিবন্ধন ফর্ম রিসেট করলে সব ঘর পরিষ্কার হয়', en: 'Registration form reset clears all fields', typeBn: 'UI', typeEn: 'UI' },
  { id: 'TC-006', reqId: 'REQ-02', bn: 'SAVE20 কুপনে ২০% ছাড় ও ১০% কর সঠিক গণনা হয়', en: 'SAVE20 applies 20% discount & 10% tax accurately', typeBn: 'ব্যবসায়িক নিয়ম', typeEn: 'Business Rules' },
  { id: 'TC-007', reqId: 'REQ-02', bn: 'শূন্য ও ঋণাত্মক অর্ডার পরিমাণ প্রত্যাখ্যাত হয়', en: 'Zero and negative order quantities are rejected', typeBn: 'নেগেটিভ', typeEn: 'Negative' },
  { id: 'TC-008', reqId: 'REQ-03', bn: 'ব্যবহারকারী ও অর্ডারের সম্পর্ক বজায় থাকে', en: 'User-order foreign key relationship is maintained', typeBn: 'ডেটাবেস', typeEn: 'Database' },
  { id: 'TC-009', reqId: 'REQ-04', bn: 'কিবোর্ড প্রবেশগম্যতা ও মোবাইল ভিউ সঠিকভাবে কাজ করে', en: 'Keyboard accessibility & mobile layout adapt cleanly', typeBn: 'প্রবেশগম্যতা', typeEn: 'Accessibility' },
  { id: 'TC-010', reqId: 'REQ-05', bn: 'বাগের অবস্থা পরিবর্তন ও রিগ্রেশন আপডেট হয়', en: 'Bug status updates and persists in regression log', typeBn: 'রিগ্রেশন', typeEn: 'Regression' },
];

export const REQUIREMENT_MATRIX = [
  { id: 'REQ-01', bn: 'নিবন্ধন ও ইনপুট যাচাই', en: 'Registration and input validation', tests: ['TC-001', 'TC-002', 'TC-003', 'TC-004', 'TC-005'] },
  { id: 'REQ-02', bn: 'অর্ডার ও ব্যবসায়িক নিয়ম', en: 'Orders and business rules', tests: ['TC-006', 'TC-007'] },
  { id: 'REQ-03', bn: 'ডেটাবেস ও সম্পর্ক যাচাই', en: 'Database and relationship validation', tests: ['TC-008'] },
  { id: 'REQ-04', bn: 'কিবোর্ড প্রবেশগম্যতা ও UI', en: 'Keyboard accessibility & UI', tests: ['TC-009'] },
  { id: 'REQ-05', bn: 'বাগ ব্যবস্থাপনা ও রিগ্রেশন', en: 'Bug workflow and regression', tests: ['TC-010'] },
];

export const PRELOADED_TEST_CASES: Array<{
  id: string;
  bn: string;
  en: string;
  typeBn: string;
  typeEn: string;
  priorityBn: string;
  priorityEn: string;
}> = [
  { id: 'TC-001', bn: 'সঠিক তথ্য দিয়ে নিবন্ধন', en: 'Register with valid details', typeBn: 'কার্যকরী', typeEn: 'Functional', priorityBn: 'উচ্চ', priorityEn: 'High' },
  { id: 'TC-002', bn: 'ভুল ইমেইল প্রত্যাখ্যান', en: 'Reject invalid email', typeBn: 'নেগেটিভ', typeEn: 'Negative', priorityBn: 'উচ্চ', priorityEn: 'High' },
  { id: 'TC-003', bn: 'পাসওয়ার্ডের ৬ অক্ষরের সীমা', en: 'Password minimum 6-character boundary', typeBn: 'সীমামান', typeEn: 'Boundary', priorityBn: 'মাঝারি', priorityEn: 'Medium' },
  { id: 'TC-004', bn: 'বয়স ১৮ সীমার মান যাচাই', en: 'Age 18 boundary validation', typeBn: 'সীমামান', typeEn: 'Boundary', priorityBn: 'উচ্চ', priorityEn: 'High' },
  { id: 'TC-005', bn: 'নিবন্ধন ফর্ম রিসেট', en: 'Registration form reset', typeBn: 'UI', typeEn: 'UI', priorityBn: 'মাঝারি', priorityEn: 'Medium' },
  { id: 'TC-006', bn: 'SAVE20 কুপন ছাড় যাচাই', en: 'Validate SAVE20 coupon discount', typeBn: 'ব্যবসায়িক নিয়ম', typeEn: 'Business Rules', priorityBn: 'উচ্চ', priorityEn: 'High' },
  { id: 'TC-007', bn: 'শূন্য ও ঋণাত্মক পরিমাণ যাচাই', en: 'Validate zero and negative quantities', typeBn: 'নেগেটিভ', typeEn: 'Negative', priorityBn: 'উচ্চ', priorityEn: 'High' },
  { id: 'TC-008', bn: 'ব্যবহারকারী-অর্ডার সম্পর্ক যাচাই', en: 'Verify user-order relationship', typeBn: 'ডেটাবেস', typeEn: 'Database', priorityBn: 'মাঝারি', priorityEn: 'Medium' },
  { id: 'TC-009', bn: 'কিবোর্ড প্রবেশগম্যতা পরীক্ষা', en: 'Test keyboard accessibility', typeBn: 'প্রবেশগম্যতা', typeEn: 'Accessibility', priorityBn: 'মাঝারি', priorityEn: 'Medium' },
  { id: 'TC-010', bn: 'বাগের অবস্থা পরিবর্তন', en: 'Change bug status', typeBn: 'রিগ্রেশন', typeEn: 'Regression', priorityBn: 'নিম্ন', priorityEn: 'Low' },
];

export const ORDER_PRODUCTS = [
  { value: 'পরীক্ষণ কিবোর্ড', bn: 'পরীক্ষণ কিবোর্ড', en: 'Test Keyboard', price: 1200 },
  { value: 'QA নোটবুক', bn: 'QA নোটবুক', en: 'QA Notebook', price: 350 },
  { value: 'অটোমেশন কিট', bn: 'অটোমেশন কিট', en: 'Automation Kit', price: 2800 },
];

export const TAB_CATEGORIES: Array<{ key: TabCategory; bn: string; en: string }> = [
  { key: 'core', bn: 'মূল SQA মডিউল', en: 'Core QA Lab' },
  { key: 'api-db', bn: 'API, DB ও বাগ', en: 'API, DB & Bugs' },
  { key: 'advanced', bn: 'অটোমেশন ও AI', en: 'Automation & AI' },
  { key: 'admin', bn: 'প্রশাসন', en: 'Administration' },
];

export const TAB_META: Array<{
  key: TabKey;
  num: string;
  bn: string;
  en: string;
  category: TabCategory;
  adminOnly?: boolean;
}> = [
  { key: 'registration', num: '01', bn: 'নিবন্ধন ও যাচাই', en: 'Registration & Validation', category: 'core' },
  { key: 'orders', num: '02', bn: 'অর্ডার ও নিয়ম', en: 'Orders & Rules', category: 'core' },
  { key: 'ui', num: '03', bn: 'UI/UX নিরীক্ষা', en: 'UI/UX Audit', category: 'core' },
  { key: 'suite', num: '04', bn: 'টেস্ট স্যুট ও RTM', en: 'Test Suite & RTM', category: 'core' },
  { key: 'api', num: '05', bn: 'REST API স্যান্ডবক্স', en: 'REST API Sandbox', category: 'api-db' },
  { key: 'database', num: '06', bn: 'ডেটাবেস যাচাই', en: 'Database Verification', category: 'api-db' },
  { key: 'security', num: '07', bn: 'নিরাপত্তা ও পারফরম্যান্স', en: 'Security & Performance', category: 'api-db' },
  { key: 'bugs', num: '08', bn: 'বাগ ও টেস্ট কেস', en: 'Bugs & Test Cases', category: 'api-db' },
  { key: 'automation', num: '09', bn: 'অটোমেশন রানার', en: 'Auto Test Runner', category: 'advanced' },
  { key: 'edge-cases', num: '10', bn: 'ফাইল ও রেস-কন্ডিশন', en: 'Upload & Concurrency', category: 'advanced' },
  { key: 'ai-copilot', num: '11', bn: 'AI QA কো-পাইলট', en: 'AI QA Copilot', category: 'advanced' },
  { key: 'admin', num: '12', bn: 'অ্যাডমিন কন্ট্রোল', en: 'Admin Control', category: 'admin', adminOnly: true },
];
