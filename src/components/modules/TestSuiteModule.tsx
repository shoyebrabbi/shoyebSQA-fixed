import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bug,
  Check,
  CheckCircle2,
  ClipboardList,
  Compass,
  Copy,
  DatabaseZap,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Table2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { REQUIREMENT_MATRIX, STORAGE_KEYS, SUITE_CASES } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard, createLocalId } from '../../lib/formatters';
import { QualityGatePanel } from '../sqa/QualityGatePanel';
import { TestDataFactory } from '../sqa/TestDataFactory';
import { TestDesignStudio } from '../sqa/TestDesignStudio';
import { SqaEmptyState } from '../ui/MotionPrimitives';

import type {
  CustomCaseStatus,
  ExploratoryNote,
  ExploratorySession,
  TestPlanState,
} from '../../types/sqa';

const DEFAULT_TEST_PLAN: TestPlanState = {
  releaseVersion: 'v2.4.0-rc1',
  objective: 'Verify core Registration BVA/EP, Order Math + SAVE20, REST API CRUD/Auth, Security Headers, and WCAG AA responsiveness.',
  inScope: 'Modules 01–11 (Forms, Checkout Rules, UI Audit, API Sandbox, Database FK, Security Headers, Edge Cases)',
  outOfScope: 'External payment gateway settlement & production load stress > 1000 RPS',
};

const CHARTER_PRESETS = [
  {
    bn: 'নিবন্ধন ও ইনপুট বাউন্ডারি অন্বেষণ (BVA/EP + ডুপ্লিকেট)',
    en: 'Explore Registration BVA/EP edges, empty/whitespace inputs & duplicate emails',
  },
  {
    bn: 'চেকআউট ও কুপন নিয়ম ভাঙার চেষ্টা (SAVE20 ও ঋণাত্মক মান)',
    en: 'Probe Order discount rounding, SAVE20 limits & negative quantity guards',
  },
  {
    bn: 'API অথেনটিকেশন, রেস কন্ডিশন ও ফাইল আপলোড বাইপাস পরীক্ষা',
    en: 'Test API Bearer failures, double-submit idempotency & upload path traversal',
  },
];

function readJsonLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TestSuiteModule: React.FC = () => {
  const {
    language,
    suiteResults,
    setSuiteResult,
    clearSuiteResults,
    customTestCases,
    addCustomTestCases,
    updateCustomTestCaseStatus,
    deleteCustomTestCase,
    automationEntries,
    bugs,
    logBugShortcut,
    markChallengeActivity,
    showToast,
    cmsText,
  } = useSqa();
  const bn = language === 'bn';

  const [studioTab, setStudioTab] = useState<'checklist' | 'design' | 'testdata' | 'gate'>('checklist');
  const [suiteFilter, setSuiteFilter] = useState<'all' | 'pass' | 'fail' | 'unrun'>('all');
  const [reqId, setReqId] = useState('REQ-01');
  const [tcTitle, setTcTitle] = useState('');
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('High');
  const [precondition, setPrecondition] = useState('');
  const [tcSteps, setTcSteps] = useState('');
  const [tcExpected, setTcExpected] = useState('');

  // Test Plan state
  const [testPlan, setTestPlan] = useState<TestPlanState>(() =>
    readJsonLocal<TestPlanState>(STORAGE_KEYS.TEST_PLAN, DEFAULT_TEST_PLAN)
  );

  // Exploratory Testing Charter & Session Timer (SBTM) state
  const [charter, setCharter] = useState(CHARTER_PRESETS[0].en);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [noteType, setNoteType] = useState<'Bug' | 'Risk' | 'Note'>('Bug');
  const [noteInput, setNoteInput] = useState('');
  const [sessionNotes, setSessionNotes] = useState<ExploratoryNote[]>([]);
  const [copiedPlan, setCopiedPlan] = useState(false);
  const [pastSessions, setPastSessions] = useState<ExploratorySession[]>(() =>
    readJsonLocal<ExploratorySession[]>(STORAGE_KEYS.EXPLORATORY_SESSIONS, [])
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TEST_PLAN, JSON.stringify(testPlan));
    } catch {
      // Ignore storage quota errors
    }
  }, [testPlan]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const totalCasesCount = SUITE_CASES.length + customTestCases.length;
  const customRunCount = customTestCases.filter((c) => c.status !== 'Not Run').length;
  const customPassCount = customTestCases.filter((c) => c.status === 'Pass').length;
  const combinedRun = suiteResults.size + customRunCount;
  const combinedPass = [...suiteResults.values()].filter((v) => v === 'pass').length + customPassCount;
  const totalRun = suiteResults.size;
  const passed = [...suiteResults.values()].filter((v) => v === 'pass').length;
  const failed = totalRun - passed;
  const passRate = totalRun ? Math.round((passed / totalRun) * 100) : 0;
  const failRate = totalRun ? Math.round((failed / totalRun) * 100) : 0;

  const coveragePct = totalCasesCount > 0 ? Math.round((combinedRun / totalCasesCount) * 100) : 0;
  const combinedPassPct = combinedRun > 0 ? Math.round((combinedPass / combinedRun) * 100) : 0;
  const openCriticalCount = bugs.filter(
    (b) => b.severity === 'Critical' && b.status !== 'Fixed' && b.status !== 'Closed'
  ).length;
  const automationExecuted = automationEntries.length > 0;

  const exitCriteria = [
    {
      id: 'cov',
      met: coveragePct >= 50,
      bn: `স্যুট এক্সিকিউশন কভারেজ ≥ ৫০% (বর্তমান: ${bnNumber(coveragePct, language)}%)`,
      en: `Suite execution coverage ≥ 50% (Current: ${coveragePct}%)`,
    },
    {
      id: 'pass',
      met: combinedRun > 0 && combinedPassPct >= 80,
      bn: `স্যুট পাশের হার ≥ ৮০% (বর্তমান: ${bnNumber(combinedPassPct, language)}%)`,
      en: `Suite pass rate ≥ 80% (Current: ${combinedPassPct}%)`,
    },
    {
      id: 'crit',
      met: openCriticalCount === 0,
      bn: `কোনো ওপেন Critical বাগ না থাকা (বর্তমান: ${bnNumber(openCriticalCount, language)})`,
      en: `Zero open Critical defects (Current: ${openCriticalCount})`,
    },
    {
      id: 'auto',
      met: automationExecuted,
      bn: 'অটোমেশন রিগ্রেশন রান সম্পন্ন',
      en: 'Automated regression runner executed',
    },
  ];
  const releaseReady = exitCriteria.every((c) => c.met);

  const filteredSuite = useMemo(() => {
    return SUITE_CASES.map((item, index) => ({ item, index, current: suiteResults.get(index) })).filter((entry) => {
      if (suiteFilter === 'pass') return entry.current === 'pass';
      if (suiteFilter === 'fail') return entry.current === 'fail';
      if (suiteFilter === 'unrun') return !entry.current;
      return true;
    });
  }, [suiteFilter, suiteResults]);

  const handleAddCustomCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tcTitle.trim() || !tcSteps.trim() || !tcExpected.trim()) {
      showToast(
        bn ? 'শিরোনাম, ধাপ এবং প্রত্যাশিত ফল পূরণ করুন।' : 'Fill in title, steps, and expected result.',
        'error'
      );
      return;
    }
    const [created] = addCustomTestCases([
      {
        reqId,
        title: tcTitle.trim(),
        priority,
        precondition: precondition.trim() || 'User authenticated or Guest sandbox ready',
        steps: tcSteps.trim(),
        expected: tcExpected.trim(),
      },
    ]);
    setTcTitle('');
    setPrecondition('');
    setTcSteps('');
    setTcExpected('');
    showToast(bn ? `টেস্ট কেস ${created.id} যোগ করা হয়েছে।` : `Test case ${created.id} added.`);
  };

  const handleDeleteCustom = (id: string) => {
    deleteCustomTestCase(id);
    showToast(bn ? 'টেস্ট কেস মুছে ফেলা হয়েছে।' : 'Custom test case deleted.');
  };

  const copyMarkdownTestPlan = async () => {
    const md = [
      `# Test Plan — ${testPlan.releaseVersion}`,
      ``,
      `## Objective`,
      testPlan.objective,
      ``,
      `## In-Scope`,
      testPlan.inScope,
      ``,
      `## Out-of-Scope`,
      testPlan.outOfScope,
      ``,
      `## Live Release Gate (${releaseReady ? 'GO' : 'HOLD'})`,
      ...exitCriteria.map((c) => `- [${c.met ? 'x' : ' '}] ${c.en}`),
    ].join('\n');
    const ok = await copyToClipboard(md);
    if (ok) {
      setCopiedPlan(true);
      window.setTimeout(() => setCopiedPlan(false), 1800);
    }
    showToast(
      ok
        ? bn ? 'Markdown টেস্ট প্ল্যান কপি হয়েছে।' : 'Markdown Test Plan copied.'
        : bn ? 'কপি করা যায়নি।' : 'Could not copy to clipboard.',
      ok ? 'success' : 'error'
    );
  };

  const addExploratoryNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSessionNotes((prev) => [
      {
        id: createLocalId(),
        type: noteType,
        text: noteInput.trim(),
        timestamp: formatTimer(elapsedSeconds),
      },
      ...prev,
    ]);
    setNoteInput('');
  };

  const completeExploratorySession = () => {
    if (!charter.trim()) return;
    if (sessionNotes.length === 0 && elapsedSeconds === 0) {
      showToast(
        bn ? 'সেশন সেভ করার আগে টাইমার চালান অথবা একটি পর্যবেক্ষণ লিখুন।' : 'Start the timer or log at least one observation before completing.',
        'error'
      );
      return;
    }
    const completed: ExploratorySession = {
      id: createLocalId(),
      charter: charter.trim(),
      durationMinutes,
      elapsedSeconds,
      notes: sessionNotes,
      completedAt: new Date().toLocaleTimeString(),
    };
    const next = [completed, ...pastSessions.slice(0, 5)];
    setPastSessions(next);
    try {
      localStorage.setItem(STORAGE_KEYS.EXPLORATORY_SESSIONS, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setTimerRunning(false);
    setElapsedSeconds(0);
    setSessionNotes([]);
    markChallengeActivity('completedExploratorySession');
    showToast(
      bn ? 'এক্সপ্লোরেটরি সেশন সফলভাবে সংরক্ষিত হয়েছে।' : 'Exploratory session saved & Challenge milestone updated.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-suite-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText('cms-suite-kicker', 'স্মোক · স্যানিটি · রিগ্রেশন · কাস্টম টেস্ট কেস', 'Smoke · Sanity · Regression · Custom Cases')}
          </p>
          <h2 data-cms-key="cms-suite-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-suite-title', 'পরীক্ষণ সম্পাদন চেকলিস্ট', 'Test Execution Checklist')}
          </h2>
          <p data-cms-key="cms-suite-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-suite-desc',
              'প্রতিটি পরীক্ষার ফল নির্বাচন করলে পাশ/ব্যর্থতার হার ও RTM ম্যাট্রিক্স তাৎক্ষণিকভাবে হালনাগাদ হবে।',
              'Choose a result for each test to update pass/fail rates, log bugs on failures, and extend the RTM.'
            )}
          </p>
        </div>

        {studioTab === 'checklist' && (
          <div className="sqa-subtle grid grid-cols-2 sm:inline-flex w-full sm:w-auto max-w-full gap-1 rounded-xl p-1">
            {([
              ['all', bn ? 'সব' : 'All'],
              ['pass', bn ? 'পাশ' : 'Pass'],
              ['fail', bn ? 'ব্যর্থ' : 'Fail'],
              ['unrun', bn ? 'বাকি' : 'Not Run'],
            ] as const).map(([key, label]) => {
              const active = suiteFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSuiteFilter(key)}
                  className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 text-center ${
                    active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="suite-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="sqa-btn-primary absolute inset-0 rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Studio Sub-Lab Switcher */}
      <div className="sqa-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 rounded-xl p-1.5">
        {(
          [
            { key: 'checklist', icon: ClipboardList, bn: 'চেকলিস্ট, RTM ও টেস্ট প্ল্যান', en: 'Checklist, RTM & Test Plan' },
            { key: 'design', icon: Table2, bn: 'ডিসিশন টেবিল ও স্টেট ল্যাব', en: 'Decision Table & State Lab' },
            { key: 'testdata', icon: DatabaseZap, bn: 'টেস্ট ডেটা ফ্যাক্টরি (BVA/JSON)', en: 'Test Data Factory (BVA/JSON)' },
            { key: 'gate', icon: ShieldCheck, bn: 'CI/CD ও কোয়ালিটি গেট', en: 'CI/CD & Quality Gate' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = studioTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStudioTab(tab.key)}
              className={`relative inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="suite-sublab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="sqa-btn-primary absolute inset-0 rounded-lg"
                />
              )}
              <span className="relative z-10 inline-flex min-w-0 items-center justify-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{bn ? tab.bn : tab.en}</span>
              </span>
            </button>
          );
        })}
      </div>

      {studioTab === 'design' ? (
        <TestDesignStudio />
      ) : studioTab === 'testdata' ? (
        <TestDataFactory />
      ) : studioTab === 'gate' ? (
        <QualityGatePanel />
      ) : (
        <>
      <div className="grid items-start gap-6 @lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="min-w-0 w-full space-y-2.5">
          {filteredSuite.length === 0 ? (
            <SqaEmptyState
              title={bn ? 'এই ফিল্টারে কোনো টেস্ট কেস নেই' : 'No suite items in this filter'}
              description={
                bn
                  ? 'সবগুলো টেস্ট কেস দেখতে ফিল্টার পরিবর্তন করুন।'
                  : 'Switch back to All to inspect every suite checklist scenario.'
              }
              actionLabel={suiteFilter !== 'all' ? (bn ? 'সব দেখান' : 'Show All Cases') : undefined}
              onAction={suiteFilter !== 'all' ? () => setSuiteFilter('all') : undefined}
            />
          ) : (
            filteredSuite.map(({ item, index, current }) => (
              <div
                key={item.en}
                className="sqa-subtle flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 sm:px-4 sm:py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    <span className="mr-1.5 font-mono text-xs font-semibold text-[var(--accent)]">{item.id}</span>
                    {bn ? item.bn : item.en}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {item.reqId} · {bn ? item.typeBn : item.typeEn} · {bn ? `কেস ${bnNumber(index + 1, language)}` : `Case ${index + 1}`}
                  </p>
                </div>
                <div className="flex w-full sm:w-auto flex-wrap shrink-0 items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSuiteResult(index, 'pass')}
                    data-button-cms-key="btn-suite-pass"
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      current === 'pass'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300'
                    }`}
                  >
                    {bn ? 'পাশ' : 'Pass'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuiteResult(index, 'fail')}
                    data-button-cms-key="btn-suite-fail"
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      current === 'fail'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300'
                    }`}
                  >
                    {bn ? 'ব্যর্থ' : 'Fail'}
                  </button>
                  {current === 'fail' && (
                    <button
                      type="button"
                      onClick={() =>
                        logBugShortcut({
                          requirementId: item.reqId,
                          module: item.typeEn,
                          title: bn ? `${item.id}: ${item.bn} — পরীক্ষা ব্যর্থ` : `${item.id}: ${item.en} — Test failed`,
                          severity: 'Major',
                          steps: bn ? `টেস্ট স্যুটে "${item.bn}" চালানো হয়েছে।` : `Execute suite scenario: "${item.en}".`,
                          expected: bn ? 'পরীক্ষাটি পাস করবে।' : 'Scenario passes expected checks.',
                          actual: bn ? 'পরীক্ষা চলাকালীন ব্যর্থ হিসেবে চিহ্নিত।' : 'Marked as Failed during suite execution.',
                        })
                      }
                      className="sqa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                    >
                      <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'বাগ লগ' : 'Log Bug'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <aside className="@container sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5">
          <h3 className="text-sm font-bold">
            {bn ? 'লাইভ পরীক্ষণ সারাংশ' : 'Live Test Execution Summary'}
          </h3>
          <div className="mt-4 grid auto-rows-fr gap-3 @xs:grid-cols-2">
            <div className="flex h-full min-w-0 flex-col justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {bn ? 'পাশের হার' : 'Pass Rate'}
              </p>
              <p className="mt-1 font-mono text-xl xl:text-2xl font-bold tabular-nums">
                {bnNumber(passRate, language)}%
              </p>
              <p className="mt-1 font-mono text-[11px] leading-snug text-emerald-800/80 dark:text-emerald-200/80 tabular-nums">
                {bn
                  ? `${bnNumber(passRate, language)}% · ${bnNumber(totalRun, language)}টি চালানো হয়েছে · কভারেজ ${bnNumber(coveragePct, language)}% (${bnNumber(combinedRun, language)}/${bnNumber(totalCasesCount, language)})`
                  : `${passRate}% of ${totalRun} executed · ${coveragePct}% coverage (${combinedRun} of ${totalCasesCount})`}
              </p>
            </div>
            <div className="flex h-full min-w-0 flex-col justify-between rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5">
              <p className="text-xs font-medium text-rose-800 dark:text-rose-200">
                {bn ? 'ব্যর্থতার হার' : 'Fail Rate'}
              </p>
              <p className="mt-1 font-mono text-xl xl:text-2xl font-bold tabular-nums">
                {bnNumber(failRate, language)}%
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${SUITE_CASES.length > 0 ? Math.round((passed / SUITE_CASES.length) * 100) : 0}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="h-full bg-emerald-500"
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${SUITE_CASES.length > 0 ? Math.round((failed / SUITE_CASES.length) * 100) : 0}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="h-full bg-rose-500"
              />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
              <span>{bn ? `সম্পন্ন: ${bnNumber(totalRun, language)}/${bnNumber(SUITE_CASES.length, language)}` : `Executed: ${totalRun}/${SUITE_CASES.length}`}</span>
              <span>{bn ? `বাকি: ${bnNumber(SUITE_CASES.length - totalRun, language)}` : `Remaining: ${SUITE_CASES.length - totalRun}`}</span>
            </div>
          </div>

          <p aria-live="polite" className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
            {totalRun === 0
              ? bn
                ? 'এখনো কোনো পরীক্ষা সম্পন্ন হয়নি।'
                : 'No tests have been completed yet.'
              : bn
              ? `${bnNumber(totalRun, language)}টির মধ্যে ${bnNumber(passed, language)}টি পাশ এবং ${bnNumber(failed, language)}টি ব্যর্থ।`
              : `${passed} of ${totalRun} passed and ${failed} failed.`}
          </p>

          <button
            type="button"
            onClick={clearSuiteResults}
            data-button-cms-key="btn-reset-suite"
            className="sqa-surface mt-4 rounded-lg px-4 py-2 text-xs font-semibold"
          >
            {bn ? 'সব ফল মুছুন' : 'Clear Results'}
          </button>
        </aside>
      </div>

      {/* Custom Test Case Designer */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h3 className="text-sm font-bold">
              {bn ? 'কাস্টম টেস্ট কেস ডিজাইনার (Test Case Builder)' : 'Custom Test Case Designer'}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'নিজের টেস্ট কেস লিখুন (Precondition, Steps, Expected) — এটি স্বয়ংক্রিয়ভাবে নিচের RTM ম্যাট্রিক্সে যুক্ত হবে।'
                : 'Author custom test cases with preconditions, steps, and expected results — automatically linked to the RTM below.'}
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {bnNumber(customTestCases.length, language)} {bn ? 'টি কাস্টম কেস' : 'custom cases'}
          </span>
        </div>

        <form onSubmit={handleAddCustomCase} className="grid gap-3 @md:grid-cols-12">
          <label className="block min-w-0 text-xs font-semibold @md:col-span-3">
            <span>{bn ? 'রিকোয়ারমেন্ট' : 'Requirement'}</span>
            <select
              value={reqId}
              onChange={(e) => setReqId(e.target.value)}
              className="sqa-input mt-1 h-10 w-full min-w-0 px-3 text-xs"
            >
              {REQUIREMENT_MATRIX.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} · {bn ? r.bn : r.en}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 text-xs font-semibold @md:col-span-6">
            <span>{bn ? 'টেস্ট সিনারিও শিরোনাম' : 'Scenario Title'}</span>
            <input
              value={tcTitle}
              onChange={(e) => setTcTitle(e.target.value)}
              placeholder={bn ? 'যেমন: ডুপ্লিকেট ইমেইল ব্লক যাচাই' : 'e.g., Verify duplicate email error state'}
              className="sqa-input mt-1 h-10 w-full min-w-0 px-3 text-xs font-normal"
            />
          </label>
          <div className="block min-w-0 text-xs font-semibold @md:col-span-3">
            <span>{bn ? 'অগ্রাধিকার' : 'Priority'}</span>
            <div
              role="group"
              aria-label={bn ? 'অগ্রাধিকার' : 'Priority'}
              className="mt-1 grid h-10 grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
            >
              {(['High', 'Medium', 'Low'] as const).map((level) => {
                const active = priority === level;
                const activeTone =
                  level === 'High'
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40'
                    : level === 'Medium'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40';
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={`relative rounded-lg text-[11px] font-bold transition ${
                      active
                        ? `border ${activeTone}`
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="suite-priority-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                        className="absolute inset-0 rounded-lg ring-1 ring-inset ring-current/25"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{level}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block min-w-0 text-xs font-semibold @md:col-span-4">
            <span>{bn ? 'পূর্বশর্ত (Precondition)' : 'Precondition'}</span>
            <input
              value={precondition}
              onChange={(e) => setPrecondition(e.target.value)}
              placeholder={bn ? 'গেস্ট বা অথেনটিকেটেড সেশন' : 'Valid session active'}
              className="sqa-input mt-1 h-10 w-full min-w-0 px-3 text-xs font-normal"
            />
          </label>
          <label className="block min-w-0 text-xs font-semibold @md:col-span-4">
            <span>{bn ? 'পরীক্ষার ধাপ (Test Steps)' : 'Test Steps'}</span>
            <input
              value={tcSteps}
              onChange={(e) => setTcSteps(e.target.value)}
              placeholder={bn ? '১. ফর্ম পূরণ ২. সাবমিট চাপুন' : '1. Fill inputs 2. Submit'}
              className="sqa-input mt-1 h-10 w-full min-w-0 px-3 text-xs font-normal"
            />
          </label>
          <label className="block min-w-0 text-xs font-semibold @md:col-span-4">
            <span>{bn ? 'প্রত্যাশিত ফল (Expected Result)' : 'Expected Result'}</span>
            <input
              value={tcExpected}
              onChange={(e) => setTcExpected(e.target.value)}
              placeholder={bn ? 'স্পষ্ট ত্রুটি বার্তা দেখাবে' : 'Clear validation message shown'}
              className="sqa-input mt-1 h-10 w-full min-w-0 px-3 text-xs font-normal"
            />
          </label>
          <div className="@md:col-span-12">
            <button
              type="submit"
              className="sqa-btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bn ? 'কাস্টম টেস্ট কেস যোগ করুন' : 'Add Test Case'}</span>
            </button>
          </div>
        </form>

        {customTestCases.length > 0 && (
          <div className="space-y-2 pt-2">
            {customTestCases.map((tc) => (
              <div
                key={tc.id}
                className="sqa-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    <span className="font-mono text-[var(--accent)]">{tc.id}</span> · {tc.reqId} · {tc.title}
                  </p>
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    {tc.priority} · {bn ? 'ধাপ:' : 'Steps:'} {tc.steps} · {bn ? 'প্রত্যাশিত:' : 'Expected:'} {tc.expected}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label={bn ? 'টেস্ট অবস্থা' : 'Test case status'}
                    value={tc.status}
                    onChange={(e) => updateCustomTestCaseStatus(tc.id, e.target.value as CustomCaseStatus)}
                    className="sqa-input h-8 min-w-[104px] px-2 text-xs font-semibold"
                  >
                    <option value="Not Run">Not Run</option>
                    <option value="Pass">Pass</option>
                    <option value="Fail">Fail</option>
                    <option value="Blocked">Blocked</option>
                  </select>
                  {tc.status === 'Fail' && (
                    <button
                      type="button"
                      onClick={() =>
                        logBugShortcut({
                          requirementId: tc.reqId,
                          module: tc.reqId,
                          title: `${tc.id}: ${tc.title}`,
                          severity: tc.priority === 'High' ? 'Major' : 'Minor',
                          steps: tc.steps,
                          expected: tc.expected,
                          actual: 'Failed during custom test case execution.',
                        })
                      }
                      className="sqa-subtle inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                    >
                      <Bug className="h-3 w-3" aria-hidden="true" />
                      <span>{bn ? 'বাগ' : 'Bug'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteCustom(tc.id)}
                    aria-label={bn ? 'মুছুন' : 'Delete custom case'}
                    className="sqa-subtle inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="sqa-surface min-w-0 w-full overflow-hidden rounded-xl">
        <h3 className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-sm font-bold">
          {bn ? 'প্রয়োজনীয়তা অনুসরণযোগ্যতা ম্যাট্রিক্স (RTM)' : 'Requirement Traceability Matrix (RTM)'}
        </h3>
        <div className="sqa-scroll max-h-[380px] overflow-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
              <tr>
                <th className="p-3">{bn ? 'প্রয়োজনীয়তা' : 'Requirement'}</th>
                <th className="p-3">{bn ? 'সংযুক্ত টেস্ট কেস' : 'Linked Test Cases'}</th>
                <th className="p-3">{bn ? 'সংযুক্ত বাগ' : 'Linked Bugs'}</th>
                <th className="p-3 text-right">{bn ? 'কভারেজ' : 'Coverage'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {REQUIREMENT_MATRIX.map((req) => {
                const linkedBugs = bugs.filter((b) =>
                  String(b.module_name || '').includes(req.id)
                );
                const linkedCustom = customTestCases.filter((tc) => tc.reqId === req.id).map((tc) => tc.id);
                const allTests = [...req.tests, ...linkedCustom];
                return (
                  <tr key={req.id} className="transition-colors hover:bg-[var(--bg-subtle)]/70">
                    <td className="p-3">
                      <span className="font-mono font-bold text-[var(--accent)]">{req.id}</span>
                      <div className="mt-0.5 text-[var(--text-muted)]">{bn ? req.bn : req.en}</div>
                    </td>
                    <td className="p-3 font-mono">{allTests.join(', ')}</td>
                    <td className="p-3 text-[var(--text-muted)]">
                      {linkedBugs.length
                        ? linkedBugs.map((b) => `${b.bug_id}: ${b.bug_title}`).join(' · ')
                        : bn
                        ? 'কোনো সংযুক্ত বাগ নেই'
                        : 'No linked bugs'}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap font-mono text-[11px] font-bold">
                      {linkedBugs.length > 0 ? (
                        <span className="text-amber-600 dark:text-amber-300">
                          {bn ? `${bnNumber(linkedBugs.length, language)} বাগ সংযুক্ত` : `${linkedBugs.length} Defect Linked`}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {bn ? `${bnNumber(allTests.length, language)} কেস কভার্ড` : `${allTests.length} Covered`}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Test Plan & Live Entry/Exit Criteria Gate */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold">
                {bn ? 'টেস্ট প্ল্যান ও রিলিজ এন্ট্রি/এক্সিট গেট' : 'Test Plan & Live Release Entry/Exit Gate'}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {bn
                  ? 'রিলিজ স্কোপ নির্ধারণ করুন এবং লাইভ মেট্রিক্সের ভিত্তিতে রিলিজ প্রস্তুতি যাচাই করুন।'
                  : 'Define release scope and evaluate automated Exit Criteria against live session metrics.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono text-xs font-bold whitespace-nowrap ${
                releaseReady ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {releaseReady ? (bn ? 'GATE: GO (প্রস্তুত)' : 'GATE: GO') : bn ? 'GATE: HOLD (অপেক্ষমাণ)' : 'GATE: HOLD'}
            </span>
            <button
              type="button"
              onClick={copyMarkdownTestPlan}
              className="sqa-surface inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {copiedPlan ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{bn ? 'Markdown কপি' : 'Copy Markdown'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid gap-4 @lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0 text-xs font-semibold">
              <span>{bn ? 'রিলিজ সংস্করণ' : 'Release Build'}</span>
              <input
                value={testPlan.releaseVersion}
                onChange={(e) => setTestPlan((p) => ({ ...p, releaseVersion: e.target.value }))}
                className="sqa-input mt-1 h-9 w-full min-w-0 px-3 font-mono text-xs"
              />
            </label>
            <label className="block min-w-0 text-xs font-semibold">
              <span>{bn ? 'লক্ষ্য (Objective)' : 'Test Objective'}</span>
              <input
                value={testPlan.objective}
                onChange={(e) => setTestPlan((p) => ({ ...p, objective: e.target.value }))}
                className="sqa-input mt-1 h-9 w-full min-w-0 px-3 text-xs font-normal"
              />
            </label>
            <label className="block min-w-0 text-xs font-semibold">
              <span>{bn ? 'আওতাভুক্ত (In-Scope)' : 'In-Scope Modules'}</span>
              <textarea
                rows={2}
                value={testPlan.inScope}
                onChange={(e) => setTestPlan((p) => ({ ...p, inScope: e.target.value }))}
                className="sqa-input mt-1 w-full min-w-0 p-2.5 text-xs font-normal"
              />
            </label>
            <label className="block min-w-0 text-xs font-semibold">
              <span>{bn ? 'বহির্ভূত (Out-of-Scope)' : 'Out-of-Scope'}</span>
              <textarea
                rows={2}
                value={testPlan.outOfScope}
                onChange={(e) => setTestPlan((p) => ({ ...p, outOfScope: e.target.value }))}
                className="sqa-input mt-1 w-full min-w-0 p-2.5 text-xs font-normal"
              />
            </label>
          </div>

          <div className="sqa-surface min-w-0 rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-bold text-[var(--text-muted)]">
              {bn ? 'লাইভ এক্সিট ক্রাইটেরিয়া (Exit Criteria)' : 'Live Exit Criteria Checklist'}
            </p>
            {exitCriteria.map((item) => (
              <div key={item.id} className="flex items-start gap-2 text-xs">
                {item.met ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                )}
                <span className={item.met ? 'font-semibold' : 'text-[var(--text-muted)]'}>
                  {bn ? item.bn : item.en}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Exploratory Testing Charter & Session Timer (SBTM) */}
      <section
        className={`sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4 transition-colors ${
          timerRunning ? 'border-[var(--accent)]/50' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className={`h-4 w-4 shrink-0 text-[var(--accent)] ${timerRunning ? 'animate-spin' : ''}`} aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold">
                {bn ? 'এক্সপ্লোরেটরি টেস্টিং চার্টার ও সেশন টাইমার (SBTM)' : 'Exploratory Testing Charter & Session Timer (SBTM)'}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {bn
                  ? 'টাইম-বক্সড এক্সপ্লোরেটরি সেশন চালান, পর্যবেক্ষণ নোট রাখুন এবং প্রয়োজনে বাগ হিসেবে লগ করুন।'
                  : 'Run time-boxed exploratory sessions, log findings, and promote bugs directly to the Bug Tracker.'}
              </p>
            </div>
          </div>

          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <span
              className={`sqa-surface rounded-lg border px-3 py-1.5 font-mono text-sm font-bold tabular-nums text-[var(--accent)] ${
                timerRunning ? 'border-[var(--accent)]/50' : 'border-transparent'
              }`}
            >
              {formatTimer(elapsedSeconds)} / {bnNumber(durationMinutes, language)}:00
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="sqa-btn-primary inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-bold whitespace-nowrap shrink-0"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{timerRunning ? (bn ? 'বিরতি' : 'Pause') : (bn ? 'শুরু' : 'Start')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setElapsedSeconds(0);
              }}
              aria-label={bn ? 'টাইমার রিসেট' : 'Reset timer'}
              className="sqa-surface inline-flex h-8 w-8 items-center justify-center rounded-lg"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={completeExploratorySession}
              className="sqa-surface inline-flex min-h-8 h-auto py-1.5 items-center rounded-lg px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              {bn ? 'সেশন সম্পন্ন করুন' : 'Complete Session'}
            </button>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
          <motion.div
            style={{ transformOrigin: 'left' }}
            initial={{ scaleX: 0 }}
            animate={{
              scaleX: Math.min(1, elapsedSeconds / Math.max(1, durationMinutes * 60)),
            }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="h-full rounded-full bg-[var(--accent)]"
          />
        </div>

        <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_210px]">
          <label className="block min-w-0 text-xs font-semibold">
            <span>{bn ? 'এক্সপ্লোরেটরি চার্টার' : 'Session Charter'}</span>
            <input
              value={charter}
              onChange={(e) => setCharter(e.target.value)}
              className="sqa-input mt-1 h-9 w-full min-w-0 px-3 text-xs font-normal"
            />
          </label>
          <div className="block min-w-0 text-xs font-semibold">
            <span>{bn ? 'সময়সীমা (মিনিট)' : 'Time-box'}</span>
            <div
              role="group"
              aria-label={bn ? 'সময়সীমা (মিনিট)' : 'Time-box'}
              className="mt-1 grid h-9 grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
            >
              {([15, 30, 45] as const).map((mins) => {
                const active = durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`relative rounded-lg font-mono text-[11px] font-bold transition-colors ${
                      active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sbtm-duration-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                        className="sqa-btn-primary absolute inset-0 rounded-lg"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{bnNumber(mins, language)}m</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CHARTER_PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCharter(bn ? preset.bn : preset.en)}
              className="sqa-surface rounded-md px-2.5 py-1 text-[11px] font-medium hover:border-[var(--accent)]"
            >
              {bn ? preset.bn : preset.en}
            </button>
          ))}
        </div>

        <form onSubmit={addExploratoryNote} className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={bn ? 'নোটের ধরন' : 'Observation type'}
            className="inline-flex h-9 w-full sm:w-auto items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
          >
            {(['Bug', 'Risk', 'Note'] as const).map((kind) => {
              const active = noteType === kind;
              const toneCls =
                kind === 'Bug'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : kind === 'Risk'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300';
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setNoteType(kind)}
                  className={`relative flex-1 sm:flex-initial rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    active ? toneCls : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sbtm-note-type-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      className="absolute inset-0 rounded-lg ring-1 ring-inset ring-current/30"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{kind}</span>
                </button>
              );
            })}
          </div>
          <input
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={bn ? 'সেশন চলাকালীন পর্যবেক্ষণ বা ত্রুটি লিখুন...' : 'Log an exploratory observation, edge risk, or defect...'}
            className="sqa-input h-9 w-full min-w-0 sm:w-auto sm:min-w-48 sm:flex-1 px-3 text-xs"
          />
          <button
            type="submit"
            className="sqa-surface inline-flex h-9 w-full sm:w-auto items-center justify-center gap-1 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'নোট যোগ করুন' : 'Log Finding'}</span>
          </button>
        </form>

        {sessionNotes.length > 0 && (
          <div className="space-y-2">
            {sessionNotes.map((n) => {
              const typeTone =
                n.type === 'Bug'
                  ? 'text-rose-600 dark:text-rose-400'
                  : n.type === 'Risk'
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-sky-600 dark:text-sky-400';
              return (
                <div key={n.id} className="sqa-surface flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <span className={`mr-2 font-mono font-bold ${typeTone}`}>
                      [{n.timestamp}] {n.type}
                    </span>
                    <span className="break-words">{n.text}</span>
                  </div>
                  {(n.type === 'Bug' || n.type === 'Risk') && (
                    <button
                      type="button"
                      onClick={() =>
                        logBugShortcut({
                          requirementId: 'REQ-01',
                          module: 'Exploratory Session',
                          title: n.text,
                          severity: n.type === 'Bug' ? 'Major' : 'Minor',
                          steps: `Exploratory Charter: ${charter}`,
                          expected: 'Consistent, defect-free behavior',
                          actual: n.text,
                        })
                      }
                      className="sqa-subtle inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
                    >
                      <Bug className="h-3 w-3" aria-hidden="true" />
                      <span>{bn ? 'বাগ হিসেবে পাঠান' : 'Log Bug'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {pastSessions.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-1.5 text-xs">
            <p className="font-bold text-[var(--text-muted)]">
              {bn ? 'সম্পন্ন সেশন ইতিহাস' : 'Completed Exploratory Sessions'}
            </p>
            {pastSessions.map((s) => (
              <div key={s.id} className="sqa-surface flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2">
                <span className="min-w-0 truncate font-medium">{s.charter}</span>
                <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {formatTimer(s.elapsedSeconds)} · {bnNumber(s.notes.length, language)} {bn ? 'টি নোট' : 'notes'} · {s.completedAt}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
};
