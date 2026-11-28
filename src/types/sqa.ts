export type Language = 'bn' | 'en';
export type ThemeName = 'aurora' | 'midnight-violet' | 'arctic-light';
export type AppearanceMode = 'light' | 'dark';

export type TabKey =
  | 'registration'
  | 'orders'
  | 'ui'
  | 'suite'
  | 'api'
  | 'database'
  | 'security'
  | 'bugs'
  | 'automation'
  | 'edge-cases'
  | 'ai-copilot'
  | 'admin';

export type TabCategory = 'core' | 'api-db' | 'advanced' | 'admin';

export interface SqaUser {
  id: string;
  full_name: string;
  email: string;
  age: number;
  status: string;
  created_at?: string;
}

export interface SqaOrder {
  order_id: string;
  user_id: string;
  product_name: string;
  quantity: number;
  total_price: number;
  order_status: string;
  ordered_at?: string;
}

export type BugSeverity = 'Critical' | 'Major' | 'Minor' | 'Trivial';
export type BugPriority = 'High' | 'Medium' | 'Low';
export type BugStatus = 'Open' | 'In Progress' | 'Fixed' | 'Closed';

export interface SqaBugReport {
  bug_id: string;
  module_name: string;
  bug_title: string;
  severity: BugSeverity | string;
  priority: BugPriority | string;
  status: BugStatus | string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  reported_at?: string;
}

export interface ContentOverrides {
  bn: Record<string, string>;
  en: Record<string, string>;
}

export interface ButtonStyleConfig {
  background?: string;
  text?: string;
  border?: string;
  hover?: string;
  icon?: string;
  iconSize?: number;
  iconBackground?: string;
  iconRadius?: number;
  radius?: number;
}

export type ButtonOverrides = Record<string, ButtonStyleConfig>;

export interface LightThemeCustomColors {
  background: string;
  surface: string;
  accent: string;
  text: string;
  border: string;
}

export interface BrandTitleColors {
  primary_light: string;
  primary_dark: string;
  accent_light: string;
  accent_dark: string;
}

export interface ThemeOverrides {
  'arctic-light'?: LightThemeCustomColors;
  brand?: BrandTitleColors;
}

export interface BrandTitleRun {
  text: string;
  part: 'primary' | 'accent';
  color?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
}

export interface ComponentStyleOverrides {
  icon_light?: string;
  icon_dark?: string;
  icon_size?: number;
  form_background_light?: string;
  form_text_light?: string;
  form_border_light?: string;
  form_focus_light?: string;
  form_background_dark?: string;
  form_text_dark?: string;
  form_border_dark?: string;
  form_focus_dark?: string;
  form_radius?: number;
  brand_title?: {
    bn?: BrandTitleRun[];
    en?: BrandTitleRun[];
  };
}

export interface SiteSettings {
  default_theme: ThemeName;
  lock_theme: boolean;
  default_language: Language;
  lock_language: boolean;
  guest_enabled: boolean;
  allow_guest_export: boolean;
  allow_guest_bug_toggle: boolean;
  visible_tabs: TabKey[];
  content_overrides: ContentOverrides;
  button_overrides: ButtonOverrides;
  theme_overrides: ThemeOverrides;
  show_announcement: boolean;
  announcement_bn: string;
  announcement_en: string;
}

export interface BugToggles {
  age17Bypass: boolean;
  resetNoOp: boolean;
  negativeQuantity: boolean;
  uiOverlapAndBrokenImage: boolean;
}

export interface AutomationEntry {
  nameBn: string;
  nameEn: string;
  passed: boolean;
  duration: number;
  detail: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface ChallengeProgress {
  discoveredBugs: string[];
  ranAutomation: boolean;
  testedApiSandbox: boolean;
  testedUploadEdgeCase: boolean;
  usedAiCopilot: boolean;
  auditedSecurityHeaders: boolean;
  completedExploratorySession: boolean;
  testedSqlLab: boolean;
}

export type CustomCaseStatus = 'Not Run' | 'Pass' | 'Fail' | 'Blocked';

export interface CustomTestCase {
  id: string;
  reqId: string;
  title: string;
  priority: 'High' | 'Medium' | 'Low';
  precondition: string;
  steps: string;
  expected: string;
  status: CustomCaseStatus;
}

export interface ExploratoryNote {
  id: string;
  type: 'Bug' | 'Risk' | 'Note';
  text: string;
  timestamp: string;
}

export interface ExploratorySession {
  id: string;
  charter: string;
  durationMinutes: number;
  elapsedSeconds: number;
  notes: ExploratoryNote[];
  completedAt: string;
}

export interface TestPlanState {
  releaseVersion: string;
  objective: string;
  inScope: string;
  outOfScope: string;
}

export interface ApiTraceSnapshot {
  target: 'express' | 'supabase';
  method: string;
  endpoint: string;
  status: number | null;
  latencyMs: number;
  requestId?: string;
  requestBody?: string;
  responsePreview: string;
  capturedAt: string;
}

export interface RegistrationPrefillPayload {
  fullName: string;
  email: string;
  password: string;
  age: string;
  role: string;
}

export type BugTimelineEventType = 'created' | 'status' | 'evidence' | 'comment' | 'edited';

export interface BugTimelineEntry {
  id: string;
  type: BugTimelineEventType;
  labelBn: string;
  labelEn: string;
  actor: string;
  timestamp: string;
}

export type BugCommentTag = 'QA Retest' | 'Dev Fix' | 'Triage' | 'Note';

export interface BugComment {
  id: string;
  author: string;
  tag: BugCommentTag;
  text: string;
  timestamp: string;
}

export interface BugEvidence {
  screenshotDataUrl?: string;
  screenshotName?: string;
  apiTrace?: ApiTraceSnapshot;
  environmentSummary?: string;
  attachedAt: string;
}

export interface BugCollaborationRecord {
  timeline: BugTimelineEntry[];
  comments: BugComment[];
  evidence?: BugEvidence;
}

