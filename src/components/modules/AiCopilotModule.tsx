import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Braces,
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  ListChecks,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { copyToClipboard } from '../../lib/formatters';
import { fetchWithSimulation, friendlyApiError } from '../../lib/simulatedBackend';

const STORAGE_KEY_USER_GEMINI = 'sqa_custom_gemini_api_key';

type AiAction = 'test-cases' | 'bug-report' | 'automation-script';

interface GeneratedTestCase {
  id: string;
  title: string;
  type: string;
  priority: string;
  precondition: string;
  steps: string;
  expectedResult: string;
}

interface GeneratedBugDraft {
  module_name: string;
  requirement_id: string;
  bug_title: string;
  severity: 'Critical' | 'Major' | 'Minor' | 'Trivial';
  priority: 'High' | 'Medium' | 'Low';
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
}

export const AiCopilotModule: React.FC = () => {
  const { language, logBugShortcut, addCustomTestCases, setActiveTab, markChallengeActivity, showToast, cmsText } = useSqa();
  const bn = language === 'bn';

  const [action, setAction] = useState<AiAction>('test-cases');
  const [context, setContext] = useState('Registration, Orders & REST API Sandbox');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  // Explicit generation status: never silent nothing. On the static
  // preview there is no live AI server, so the built-in offline
  // fallback engine answers and the output is labelled "Simulated".
  const [generateError, setGenerateError] = useState('');
  const [outputSimulated, setOutputSimulated] = useState(false);

  const [testCasesSummary, setTestCasesSummary] = useState('');
  const [testCases, setTestCases] = useState<GeneratedTestCase[]>([]);
  const [bugDraft, setBugDraft] = useState<GeneratedBugDraft | null>(null);
  const [scriptOutput, setScriptOutput] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'tc-md' | 'tc-json' | 'bug-md' | 'bug-json' | null>(null);
  const [activePreset, setActivePreset] = useState<AiAction | null>(null);

  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_USER_GEMINI) || '';
    } catch {
      return '';
    }
  });
  const [tempKeyInput, setTempKeyInput] = useState(customApiKey);
  const [showKey, setShowKey] = useState(false);
  const [keyConfigOpen, setKeyConfigOpen] = useState(false);

  const handleSaveApiKey = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = tempKeyInput.trim();
    try {
      if (trimmed) {
        localStorage.setItem(STORAGE_KEY_USER_GEMINI, trimmed);
        setCustomApiKey(trimmed);
        setKeyConfigOpen(false);
        showToast(bn ? 'আপনার কাস্টম Gemini API Key সংরক্ষিত হয়েছে!' : 'Custom Gemini API Key saved locally!');
      } else {
        localStorage.removeItem(STORAGE_KEY_USER_GEMINI);
        setCustomApiKey('');
        setKeyConfigOpen(false);
        showToast(bn ? 'কাস্টম API Key সরানো হয়েছে (স্যান্ডবক্স মোড সক্রিয়)।' : 'Custom API Key removed (Sandbox mode active).', 'info');
      }
    } catch {
      showToast(bn ? 'লোকাল স্টোরেজে সংরক্ষণ করা যায়নি।' : 'Failed to save to local storage.', 'error');
    }
  };

  const handleClearApiKey = () => {
    setTempKeyInput('');
    try {
      localStorage.removeItem(STORAGE_KEY_USER_GEMINI);
      setCustomApiKey('');
      setKeyConfigOpen(false);
      showToast(bn ? 'কাস্টম API Key মুছে ফেলা হয়েছে।' : 'Custom API Key cleared.', 'info');
    } catch {
      // Ignore
    }
  };

  const fillPreset = (presetAction: AiAction) => {
    setAction(presetAction);
    setActivePreset(presetAction);
    if (presetAction === 'test-cases') {
      setPrompt(
        bn
          ? 'ই-কমার্স চেকআউটে SAVE20 কুপন কোড, ঋণাত্মক পরিমাণ যাচাই এবং ১০% ট্যাক্স হিসাব।'
          : 'E-commerce checkout with SAVE20 coupon code, quantity boundary validation, and 10% tax calculation.'
      );
    } else if (presetAction === 'bug-report') {
      setPrompt(
        bn
          ? 'নিবন্ধন ফর্মে বয়স ১৭ দিলে প্রত্যাখ্যান না করে ডাটাবেজে সেভ হয়ে যাচ্ছে এবং রিসেট বাটন কাজ করছে না।'
          : 'Submitting age 17 in the registration form saves instead of rejecting, and clicking Reset does not clear inputs.'
      );
    } else {
      setPrompt(
        bn
          ? 'অর্ডার ফর্মে SAVE20 দিয়ে ২টি কিবোর্ডের মোট মূল্য ৳2,112 যাচাই করার Playwright এবং cURL টেস্ট।'
          : 'Playwright test + cURL check verifying 2 keyboards with SAVE20 coupon equal 2,112 total.'
      );
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      showToast(bn ? 'অনুগ্রহ করে ফিচার বা বাগের বিবরণ লিখুন।' : 'Please enter a feature or defect prompt.', 'error');
      return;
    }

    setLoading(true);
    setGenerateError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customApiKey.trim()) {
        headers['x-gemini-api-key'] = customApiKey.trim();
      }

      // Static preview has no live AI server: the built-in offline
      // intelligent fallback engine answers instead, so Generate always
      // produces visible output in Guest Mode.
      const result = await fetchWithSimulation('/api/ai/sqa-assist', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action,
          prompt: prompt.trim(),
          language,
          context,
          customApiKey: customApiKey.trim() || undefined,
        }),
      });
      const data = result.data as {
        summary?: string;
        testCases?: GeneratedTestCase[];
        script?: string;
      } & GeneratedBugDraft;
      if (!result.ok) {
        const errMsg =
          (data as { error?: string }).error ||
          `HTTP ${result.status}`;
        throw new Error(errMsg);
      }
      setOutputSimulated(result.simulated);

      if (action === 'test-cases') {
        setTestCasesSummary(data.summary || '');
        setTestCases(Array.isArray(data.testCases) ? data.testCases : []);
        if (!Array.isArray(data.testCases) || data.testCases.length === 0) {
          throw new Error(
            bn ? 'AI কোনো টেস্ট কেস তৈরি করতে পারেনি।' : 'The AI could not generate any test cases.'
          );
        }
      } else if (action === 'bug-report') {
        setBugDraft(data as GeneratedBugDraft);
      } else {
        setScriptOutput(data.script || '');
        if (!data.script) {
          throw new Error(
            bn ? 'AI কোনো স্ক্রিপ্ট তৈরি করতে পারেনি।' : 'The AI could not generate a script.'
          );
        }
      }

      markChallengeActivity('usedAiCopilot');
      showToast(
        bn
          ? `AI QA আউটপুট তৈরি হয়েছে।${result.simulated ? ' (অফলাইন সিমুলেটেড)' : ''}`
          : `AI QA output generated.${result.simulated ? ' (Offline simulated)' : ''}`
      );
    } catch (error) {
      const msg = friendlyApiError(
        error,
        bn
          ? 'AI আউটপুট তৈরি করা যায়নি। ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।'
          : 'AI output could not be generated. Check your connection and try again.'
      );
      setGenerateError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (
    txt: string,
    target?: 'script' | 'tc-md' | 'tc-json' | 'bug-md' | 'bug-json'
  ) => {
    const ok = await copyToClipboard(txt);
    if (ok) {
      if (target === 'script') {
        setCopiedScript(true);
        window.setTimeout(() => setCopiedScript(false), 1600);
      } else if (target) {
        setCopiedKey(target);
        window.setTimeout(() => setCopiedKey((prev) => (prev === target ? null : prev)), 1600);
      }
    }
    showToast(
      ok
        ? bn ? 'ক্লিপবোর্ডে কপি হয়েছে।' : 'Copied to clipboard.'
        : bn ? 'কপি করা যায়নি।' : 'Could not copy to clipboard.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-ai-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText(
              'cms-ai-kicker',
              'টেস্ট কেস ডিজাইন · বাগ রিপোর্ট ড্রাফট · অটোমেশন স্ক্রিপ্ট',
              'Test Case Design · Bug Report Draft · Automation Script'
            )}
          </p>
          <h2 data-cms-key="cms-ai-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-ai-title', 'AI QA কো-পাইলট', 'AI QA Copilot')}
          </h2>
          <p data-cms-key="cms-ai-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-ai-desc',
              'যেকোনো ফিচার বর্ণনা থেকে পজিটিভ/নেগেটিভ/সীমামান টেস্ট কেস, স্ট্রাকচার্ড বাগ রিপোর্ট কিংবা Playwright/cURL স্ক্রিপ্ট তৈরি করুন।',
              'Generate positive/negative/boundary test cases, structured defect drafts, or Playwright/cURL scripts from any scenario.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'test-cases', bnLabel: 'নমুনা: টেস্ট কেস', enLabel: 'Preset: Test Cases' },
              { key: 'bug-report', bnLabel: 'নমুনা: বাগ ড্রাফট', enLabel: 'Preset: Bug Draft' },
              { key: 'automation-script', bnLabel: 'নমুনা: অটোমেশন', enLabel: 'Preset: Script' },
            ] as const
          ).map((preset) => {
            const selected = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => fillPreset(preset.key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'sqa-subtle border-transparent hover:border-[var(--accent)]/40'
                }`}
              >
                {bn ? preset.bnLabel : preset.enLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* BYOK (Bring Your Own Key) Floating Precision Deck Card */}
      <div className="sqa-surface overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-xs transition-all">
        {/* Card Header / Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4 sm:py-3 bg-[var(--bg-subtle)]/50">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                customApiKey
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-[var(--accent-soft)] text-[var(--accent)]'
              }`}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-tight">
                  {bn ? 'Gemini API Key কনফিগারেশন' : 'Gemini API Key Configuration'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    customApiKey
                      ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${customApiKey ? 'bg-emerald-500 animate-pulse' : 'bg-sky-500'}`}
                  />
                  {customApiKey
                    ? bn
                      ? 'কাস্টম Key সক্রিয়'
                      : 'Custom Key Active'
                    : bn
                    ? 'স্যান্ডবক্স / ফ্রি মোড'
                    : 'Sandbox / Free Mode'}
                </span>
              </div>
              <p className="hidden truncate text-[11px] text-[var(--text-muted)] sm:block">
                {customApiKey
                  ? bn
                    ? 'আপনার নিজস্ব কি দিয়ে সরাসরি লাইভ Gemini মডেল কাজ করছে'
                    : 'Direct live Gemini model running with your personal key'
                  : bn
                  ? 'কোনো কি ছাড়া নিরাপদ অফলাইন স্মার্ট স্যান্ডবক্স চলছে'
                  : 'Safe offline intelligent sandbox active without any key'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setKeyConfigOpen((v) => !v);
                setTempKeyInput(customApiKey);
              }}
              className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold hover:border-[var(--accent)] transition-colors"
            >
              <span>
                {keyConfigOpen
                  ? bn
                    ? 'প্যানেল বন্ধ'
                    : 'Close'
                  : customApiKey
                  ? bn
                    ? 'কী পরিবর্তন'
                    : 'Change Key'
                  : bn
                  ? '🔑 নিজের Key দিন'
                  : '🔑 Set Own Key'}
              </span>
              {keyConfigOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Key Editor */}
        <AnimatePresence>
          {keyConfigOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="border-t border-[var(--border-subtle)] p-3.5 sm:p-4 space-y-3"
            >
              <form onSubmit={handleSaveApiKey} className="space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="custom-gemini-key-input"
                      className="text-xs font-semibold text-[var(--text-primary)]"
                    >
                      {bn ? 'Google Gemini API Key' : 'Google Gemini API Key'}
                    </label>
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] hover:underline"
                    >
                      <span>{bn ? 'ফ্রি API Key নিন (Google AI Studio)' : 'Get Free Key (Google AI Studio)'}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div className="relative flex items-center">
                    <input
                      id="custom-gemini-key-input"
                      type={showKey ? 'text' : 'password'}
                      value={tempKeyInput}
                      onChange={(e) => setTempKeyInput(e.target.value)}
                      placeholder="AIzaSy..."
                      autoComplete="off"
                      spellCheck="false"
                      className="sqa-input w-full pr-20 pl-3 py-1.5 text-xs font-mono"
                    />
                    <div className="absolute right-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowKey((v) => !v)}
                        className="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
                        title={showKey ? (bn ? 'লুকান' : 'Hide') : bn ? 'দেখান' : 'Show'}
                        aria-label="Toggle password visibility"
                      >
                        {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {bn
                        ? '🔒 নিরাপদ: এই কি-টি ব্রাউজারের লোকাল স্টোরেজে সংরক্ষিত থাকে, ডেটাবেসে যায় না।'
                        : '🔒 Safe: Saved strictly in your browser local storage; never stored on database.'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {customApiKey && (
                      <button
                        type="button"
                        onClick={handleClearApiKey}
                        className="sqa-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:border-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{bn ? 'মুছে ফেলুন' : 'Clear'}</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-bold shadow-xs"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{bn ? 'সংরক্ষণ করুন' : 'Save Key'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <form onSubmit={handleGenerate} className="sqa-subtle min-w-0 space-y-4 rounded-xl p-3.5 sm:p-5">
        <div className="grid gap-3 @md:grid-cols-3">
          {(
            [
              { key: 'test-cases', icon: ListChecks, bn: 'টেস্ট কেস জেনারেটর', en: 'Test Case Generator' },
              { key: 'bug-report', icon: Bug, bn: 'বাগ রিপোর্ট ড্রাফটার', en: 'Bug Report Drafter' },
              { key: 'automation-script', icon: Code2, bn: 'Playwright / cURL স্ক্রিপ্ট', en: 'Playwright / cURL Script' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = action === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setAction(item.key)}
                className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'border-[var(--accent)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent)]/50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="ai-action-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[var(--accent-soft)]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="relative z-10 truncate">{bn ? item.bn : item.en}</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 @md:grid-cols-[minmax(0,0.45fr)_minmax(0,1fr)]">
          <label className="block min-w-0 text-xs font-medium">
            <span className="block">{bn ? 'মডিউল / প্রেক্ষাপট' : 'Module / Context'}</span>
            <input
              value={context}
              onChange={(e) => setContext(e.target.value)}
              className="sqa-input mt-1 w-full min-w-0 px-3 py-2.5 text-sm"
            />
          </label>
          <div className="block min-w-0 text-xs font-medium">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="ai-copilot-prompt" className="block">
                {bn ? 'ফিচার বা সমস্যার বিবরণ লিখুন' : 'Describe Feature, Requirement, or Defect Notes'}
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {prompt.length} {bn ? 'অক্ষর' : 'chars'}
                </span>
                {prompt.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt('');
                      setActivePreset(null);
                    }}
                    className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-300"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>{bn ? 'মুছুন' : 'Clear'}</span>
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="ai-copilot-prompt"
              rows={3}
              required
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (activePreset) setActivePreset(null);
              }}
              placeholder={
                bn
                  ? 'যেমন: অর্ডার ফর্মে কুপন কোড ও ঋণাত্মক সংখ্যা পরীক্ষার জন্য টেস্ট কেস তৈরি করো...'
                  : 'e.g., Generate boundary and negative test cases for coupon code and quantity fields...'
              }
              className="sqa-input mt-1 w-full min-w-0 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          data-button-cms-key="btn-ai-generate"
          className="sqa-btn-primary inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{loading ? (bn ? 'AI বিশ্লেষণ চলছে…' : 'Generating…') : (bn ? 'তৈরি করুন' : 'Generate')}</span>
        </button>
      </form>

      {/* Explicit generation error — Generate never fails silently. */}
      <AnimatePresence>
        {generateError && !loading && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
          >
            {generateError}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offline fallback notice: output below came from the built-in engine. */}
      {outputSimulated && !loading && !generateError && (testCases.length > 0 || bugDraft || scriptOutput) && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
          {bn
            ? 'Simulated: লাইভ AI সার্ভার নেই বলে অন্তর্নির্মিত অফলাইন ইঞ্জিন থেকে আউটপুট তৈরি হয়েছে। নিজের Gemini Key দিলে লাইভ মডেল কাজ করবে।'
            : 'Simulated: No live AI server is available, so this output came from the built-in offline engine. Add your own Gemini key for the live model.'}
        </p>
      )}

      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="sqa-subtle space-y-3 rounded-xl border border-[var(--accent)]/30 p-4 sm:p-5"
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent)]">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>
                  {bn
                    ? 'AI QA দৃশ্যপট বিশ্লেষণ ও স্ট্রাকচার্ড আউটপুট তৈরি করছে…'
                    : 'Analyzing scenario & drafting structured QA output…'}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">{context}</span>
            </div>
            <div className="grid gap-3 pt-1 @md:grid-cols-3">
              <div className="h-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70" />
              <div className="h-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70" />
              <div className="h-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Output: Test Cases */}
      {action === 'test-cases' && testCases.length > 0 && (
        <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {testCasesSummary ? (
              <p className="min-w-0 flex-1 break-words text-xs font-medium text-[var(--text-muted)]">{testCasesSummary}</p>
            ) : (
              <span className="text-xs font-bold">{bn ? 'তৈরিকৃত টেস্ট কেস' : 'Generated Test Cases'}</span>
            )}
            <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const md = [
                    `| ID | Title | Type | Priority | Steps | Expected |`,
                    `| --- | --- | --- | --- | --- | --- |`,
                    ...testCases.map(
                      (tc) => `| ${tc.id} | ${tc.title} | ${tc.type} | ${tc.priority} | ${tc.steps.replace(/\n+/g, ' ')} | ${tc.expectedResult.replace(/\n+/g, ' ')} |`
                    ),
                  ].join('\n');
                  copyText(md, 'tc-md');
                }}
                className="sqa-surface inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold hover:border-[var(--accent)]"
              >
                {copiedKey === 'tc-md' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{copiedKey === 'tc-md' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'Markdown কপি' : 'Copy MD'}</span>
              </button>
              <button
                type="button"
                onClick={() => copyText(JSON.stringify(testCases, null, 2), 'tc-json')}
                className="sqa-surface inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold hover:border-[var(--accent)]"
              >
                {copiedKey === 'tc-json' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <Braces className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{copiedKey === 'tc-json' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'JSON কপি' : 'Copy JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const reqGuess = /order|কুপন|অর্ডার/i.test(context + prompt)
                    ? 'REQ-02'
                    : /db|database|ডেটাবেস/i.test(context + prompt)
                    ? 'REQ-03'
                    : /ui|ux|a11y/i.test(context + prompt)
                    ? 'REQ-04'
                    : 'REQ-01';
                  const created = addCustomTestCases(
                    testCases.map((tc) => ({
                      reqId: reqGuess,
                      title: `[AI] ${tc.title}`,
                      priority: (/high|medium|low/i.exec(tc.priority)?.[0] as 'High' | 'Medium' | 'Low') || 'Medium',
                      precondition: tc.precondition || context,
                      steps: tc.steps,
                      expected: tc.expectedResult,
                    }))
                  );
                  showToast(
                    bn
                      ? `${created.length}টি টেস্ট কেস মডিউল ০৪-এ যুক্ত হয়েছে।`
                      : `Added ${created.length} test cases to Module 04 Test Suite.`
                  );
                  setActiveTab('suite');
                }}
                className="sqa-btn-primary inline-flex min-h-8 h-auto w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-center text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bn ? 'সবগুলো টেস্ট স্যুটে যোগ করুন' : 'Add All to Test Suite'}</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">{bn ? 'শিরোনাম' : 'Title'}</th>
                  <th className="py-2 pr-3">{bn ? 'ধরন · অগ্রাধিকার' : 'Type · Priority'}</th>
                  <th className="py-2 pr-3">{bn ? 'ধাপসমূহ' : 'Steps'}</th>
                  <th className="py-2">{bn ? 'প্রত্যাশিত ফল' : 'Expected'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {testCases.map((tc, i) => {
                  const prioTone = /high|critical/i.test(tc.priority)
                    ? 'text-rose-600 dark:text-rose-400'
                    : /low/i.test(tc.priority)
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-300';
                  return (
                    <tr key={`${tc.id}-${i}`} className="transition-colors hover:bg-[var(--bg-surface)]/60">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[var(--accent)]">{tc.id}</td>
                      <td className="py-2.5 pr-3 font-semibold">{tc.title}</td>
                      <td className="py-2.5 pr-3">
                        <span className="text-[var(--text-muted)]">{tc.type} · </span>
                        <span className={`font-semibold ${prioTone}`}>{tc.priority}</span>
                      </td>
                      <td className="py-2.5 pr-3">{tc.steps}</td>
                      <td className="py-2.5">{tc.expectedResult}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Output: Bug Report Draft */}
      {action === 'bug-report' && bugDraft && (
        <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="break-words font-mono text-xs text-[var(--accent)]">
                {bugDraft.requirement_id || 'REQ'} · {bugDraft.module_name} · {bugDraft.severity} / {bugDraft.priority}
              </p>
              <h3 className="mt-1 break-words text-base font-bold">{bugDraft.bug_title}</h3>
            </div>
            <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const md = [
                    `### ${bugDraft.bug_title}`,
                    `- **Requirement:** ${bugDraft.requirement_id}`,
                    `- **Module:** ${bugDraft.module_name}`,
                    `- **Severity / Priority:** ${bugDraft.severity} / ${bugDraft.priority}`,
                    `\n**Steps to Reproduce:**\n${bugDraft.steps_to_reproduce}`,
                    `\n**Expected:** ${bugDraft.expected_result}`,
                    `\n**Actual:** ${bugDraft.actual_result}`,
                  ].join('\n');
                  copyText(md, 'bug-md');
                }}
                className="sqa-surface inline-flex min-h-9 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
              >
                {copiedKey === 'bug-md' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{copiedKey === 'bug-md' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'Markdown' : 'Copy MD'}</span>
              </button>
              <button
                type="button"
                onClick={() => copyText(JSON.stringify(bugDraft, null, 2), 'bug-json')}
                className="sqa-surface inline-flex min-h-9 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
              >
                {copiedKey === 'bug-json' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <Braces className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{copiedKey === 'bug-json' ? (bn ? 'কপি হয়েছে' : 'Copied') : 'JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  logBugShortcut({
                    requirementId: bugDraft.requirement_id || 'REQ-01',
                    module: bugDraft.module_name || 'AI Draft',
                    title: bugDraft.bug_title,
                    severity: bugDraft.severity || 'Major',
                    steps: bugDraft.steps_to_reproduce,
                    expected: bugDraft.expected_result,
                    actual: bugDraft.actual_result,
                  })
                }
                className="sqa-btn-primary inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
              >
                <Bug className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bn ? 'বাগ ট্র্যাকারে লোড করুন' : 'Load into Bug Tracker'}</span>
              </button>
            </div>
          </div>
          <div className="grid gap-3 text-xs @md:grid-cols-3">
            <div className="sqa-surface min-w-0 rounded-lg p-3">
              <strong className="block mb-1">{bn ? 'ধাপসমূহ:' : 'Steps:'}</strong>
              <p className="break-words text-[var(--text-muted)] whitespace-pre-wrap">{bugDraft.steps_to_reproduce}</p>
            </div>
            <div className="sqa-surface min-w-0 rounded-lg p-3">
              <strong className="block mb-1">{bn ? 'প্রত্যাশিত ফল:' : 'Expected:'}</strong>
              <p className="break-words text-[var(--text-muted)]">{bugDraft.expected_result}</p>
            </div>
            <div className="sqa-surface min-w-0 rounded-lg p-3">
              <strong className="block mb-1">{bn ? 'বাস্তব ফল:' : 'Actual:'}</strong>
              <p className="break-words text-[var(--text-muted)]">{bugDraft.actual_result}</p>
            </div>
          </div>
        </div>
      )}

      {/* Output: Automation Script */}
      {action === 'automation-script' && scriptOutput && (
        <div className="min-w-0 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0b1322] text-slate-100 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/5 px-3.5 py-2.5">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="inline-flex gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              </span>
              <span className="font-semibold text-slate-200">
                {bn ? 'ai-generated-test.spec.ts' : 'ai-generated-test.spec.ts'}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                · {scriptOutput.split('\n').length} {bn ? 'লাইন' : 'lines'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyText(scriptOutput, 'script')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-100 transition hover:bg-white/15"
            >
              {copiedScript ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedScript ? (bn ? 'কপি হয়েছে' : 'Copied!') : bn ? 'কপি' : 'Copy'}</span>
            </button>
          </div>
          <pre className="sqa-scroll max-h-[380px] w-full max-w-full overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
            {scriptOutput}
          </pre>
        </div>
      )}
    </div>
  );
};
