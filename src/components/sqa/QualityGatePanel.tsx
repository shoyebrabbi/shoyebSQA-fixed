import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitBranch,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
  XCircle,
} from 'lucide-react';
import { REQUIREMENT_MATRIX, SUITE_CASES } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard } from '../../lib/formatters';
import { runDatabaseIntegrityAudit } from '../../lib/sqlEngine';
import type { TabKey } from '../../types/sqa';
import { RadialGauge } from '../ui/MotionPrimitives';

const REQ_TO_TAB: Record<string, TabKey> = {
  'REQ-01': 'registration',
  'REQ-02': 'orders',
  'REQ-03': 'database',
  'REQ-04': 'ui',
  'REQ-05': 'api',
  'REQ-06': 'security',
  'REQ-07': 'edge-cases',
};

export const QualityGatePanel: React.FC = () => {
  const {
    language,
    setActiveTab,
    suiteResults,
    customTestCases,
    bugs,
    automationEntries,
    users,
    orders,
    showToast,
  } = useSqa();
  const bn = language === 'bn';

  // Configurable Quality Gate Thresholds
  const [minPassRate, setMinPassRate] = useState(80);
  const [minCoverage, setMinCoverage] = useState(50);
  const [maxOpenCritical, setMaxOpenCritical] = useState(0);
  const [maxOpenMajor, setMaxOpenMajor] = useState(3);
  const [requireAutomation, setRequireAutomation] = useState(true);
  const [requireIntegrity, setRequireIntegrity] = useState(true);
  const [ciTriggerBranch, setCiTriggerBranch] = useState('main');
  const [copiedYaml, setCopiedYaml] = useState(false);

  const analytics = useMemo(() => {
    const customRun = customTestCases.filter((c) => c.status !== 'Not Run').length;
    const customPass = customTestCases.filter((c) => c.status === 'Pass').length;
    const totalCases = SUITE_CASES.length + customTestCases.length;
    const totalRun = suiteResults.size + customRun;
    const totalPass = [...suiteResults.values()].filter((v) => v === 'pass').length + customPass;

    const coveragePct = totalCases > 0 ? Math.round((totalRun / totalCases) * 100) : 0;
    const passRatePct = totalRun > 0 ? Math.round((totalPass / totalRun) * 100) : 0;

    const openCritical = bugs.filter(
      (b) => b.severity === 'Critical' && b.status !== 'Fixed' && b.status !== 'Closed'
    ).length;
    const openMajor = bugs.filter(
      (b) => b.severity === 'Major' && b.status !== 'Fixed' && b.status !== 'Closed'
    ).length;

    const autoRan = automationEntries.length > 0;
    const autoPassed = automationEntries.filter((e) => e.passed).length;
    const autoPassRate = autoRan ? Math.round((autoPassed / automationEntries.length) * 100) : 0;

    const integrityItems = runDatabaseIntegrityAudit({
      sqa_users: users,
      sqa_orders: orders,
      sqa_bug_reports: bugs,
    });
    const integrityPassed = integrityItems.every((i) => i.passed);

    const gates = [
      {
        id: 'pass-rate',
        bn: `টেস্ট পাশের হার ≥ ${bnNumber(minPassRate, language)}% (বর্তমান: ${bnNumber(passRatePct, language)}%)`,
        en: `Test Pass Rate >= ${minPassRate}% (Current: ${passRatePct}%)`,
        passed: totalRun > 0 && passRatePct >= minPassRate,
        progressPct: minPassRate > 0 ? Math.min(100, Math.round((passRatePct / minPassRate) * 100)) : 100,
      },
      {
        id: 'coverage',
        bn: `এক্সিকিউশন কভারেজ ≥ ${bnNumber(minCoverage, language)}% (বর্তমান: ${bnNumber(coveragePct, language)}%)`,
        en: `Execution Coverage >= ${minCoverage}% (Current: ${coveragePct}%)`,
        passed: coveragePct >= minCoverage,
        progressPct: minCoverage > 0 ? Math.min(100, Math.round((coveragePct / minCoverage) * 100)) : 100,
      },
      {
        id: 'critical-bugs',
        bn: `ওপেন Critical বাগ ≤ ${bnNumber(maxOpenCritical, language)} (বর্তমান: ${bnNumber(openCritical, language)})`,
        en: `Open Critical Defects <= ${maxOpenCritical} (Current: ${openCritical})`,
        passed: openCritical <= maxOpenCritical,
        progressPct: openCritical <= maxOpenCritical ? 100 : Math.max(15, 100 - (openCritical - maxOpenCritical) * 25),
      },
      {
        id: 'major-bugs',
        bn: `ওপেন Major বাগ ≤ ${bnNumber(maxOpenMajor, language)} (বর্তমান: ${bnNumber(openMajor, language)})`,
        en: `Open Major Defects <= ${maxOpenMajor} (Current: ${openMajor})`,
        passed: openMajor <= maxOpenMajor,
        progressPct: openMajor <= maxOpenMajor ? 100 : Math.max(15, 100 - (openMajor - maxOpenMajor) * 20),
      },
      ...(requireAutomation
        ? [
            {
              id: 'automation',
              bn: `অটোমেশন স্যুট রান (পাস: ${bnNumber(autoPassRate, language)}%)`,
              en: `Automation Regression Executed (Pass: ${autoPassRate}%)`,
              passed: autoRan && autoPassRate >= 75,
              progressPct: autoRan ? Math.min(100, autoPassRate) : 0,
            },
          ]
        : []),
      ...(requireIntegrity
        ? [
            {
              id: 'db-integrity',
              bn: `ডেটাবেস Integrity অডিট (${integrityPassed ? '০ অসংগতি' : 'অসংগতি আছে'})`,
              en: `Database Integrity Audit (${integrityPassed ? '0 anomalies' : 'Anomalies found'})`,
              passed: integrityPassed,
              progressPct: integrityPassed ? 100 : 35,
            },
          ]
        : []),
    ];

    const passedGates = gates.filter((g) => g.passed).length;
    const qualityScore = Math.round((passedGates / Math.max(1, gates.length)) * 100);
    const goForRelease = gates.every((g) => g.passed);

    // Requirement Coverage Heatmap across REQ-01..REQ-07
    const heatmap = REQUIREMENT_MATRIX.map((req) => {
      const linkedSuiteIndices = SUITE_CASES.map((sc, idx) =>
        sc.en.toLowerCase().includes(req.id.toLowerCase()) ||
        (req.id === 'REQ-01' && /registration|bva/i.test(sc.en)) ||
        (req.id === 'REQ-02' && /order|save20|coupon/i.test(sc.en)) ||
        (req.id === 'REQ-03' && /database|fk|integrity/i.test(sc.en)) ||
        (req.id === 'REQ-04' && /ui|mobile|overlap/i.test(sc.en)) ||
        (req.id === 'REQ-05' && /api|rest/i.test(sc.en)) ||
        (req.id === 'REQ-06' && /security|rate/i.test(sc.en)) ||
        (req.id === 'REQ-07' && /edge|upload/i.test(sc.en))
          ? idx
          : -1
      ).filter((idx) => idx >= 0);

      const linkedCustom = customTestCases.filter((c) => c.reqId === req.id);
      const totalLinked = linkedSuiteIndices.length + linkedCustom.length;
      const runLinked =
        linkedSuiteIndices.filter((idx) => suiteResults.has(idx)).length +
        linkedCustom.filter((c) => c.status !== 'Not Run').length;
      const passLinked =
        linkedSuiteIndices.filter((idx) => suiteResults.get(idx) === 'pass').length +
        linkedCustom.filter((c) => c.status === 'Pass').length;
      const openReqBugs = bugs.filter(
        (b) => b.module_name.includes(req.id) && b.status !== 'Fixed' && b.status !== 'Closed'
      ).length;

      const status: 'covered' | 'risk' | 'uncovered' =
        openReqBugs > 0 || (runLinked > 0 && passLinked < runLinked)
          ? 'risk'
          : runLinked > 0
          ? 'covered'
          : 'uncovered';

      return {
        reqId: req.id,
        titleBn: req.bn,
        titleEn: req.en,
        totalLinked,
        runLinked,
        passLinked,
        openReqBugs,
        status,
      };
    });

    return {
      coveragePct,
      passRatePct,
      openCritical,
      openMajor,
      autoPassRate,
      integrityPassed,
      gates,
      qualityScore,
      goForRelease,
      heatmap,
    };
  }, [
    suiteResults,
    customTestCases,
    bugs,
    automationEntries,
    users,
    orders,
    minPassRate,
    minCoverage,
    maxOpenCritical,
    maxOpenMajor,
    requireAutomation,
    requireIntegrity,
    language,
  ]);

  const githubActionsYml = useMemo(() => {
    const branch = ciTriggerBranch.trim() || 'main';
    return `name: SQA Release Quality Gate

on:
  push:
    branches: [ "${branch}" ]
  pull_request:
    branches: [ "${branch}" ]

jobs:
  sqa-quality-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install & Typecheck
        run: |
          npm ci
          npm run lint
          npm run build

      - name: Start Server & Verify API Contract Gates
        env:
          MIN_PASS_RATE: ${minPassRate}
          MIN_COVERAGE: ${minCoverage}
          MAX_OPEN_CRITICAL: ${maxOpenCritical}
        run: |
          npx tsx server.ts &
          SERVER_PID=$!
          sleep 3
          # Local CI server by default; override BASE_URL to test the live site.
          BASE_URL="\${BASE_URL:-http://localhost:3000}"
          curl -sf "$BASE_URL/api/health"
          curl -sf "$BASE_URL/api/security/headers-audit"
          kill $SERVER_PID

      - name: Install Playwright & Run E2E Regression
        run: |
          npx playwright install --with-deps chromium
          npx playwright test --reporter=html

      - name: Upload QA Report Artifact
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: sqa-quality-gate-report
          path: playwright-report/`;
  }, [ciTriggerBranch, minPassRate, minCoverage, maxOpenCritical]);

  const copyCiYaml = async () => {
    const ok = await copyToClipboard(githubActionsYml);
    if (ok) {
      setCopiedYaml(true);
      window.setTimeout(() => setCopiedYaml(false), 1800);
    }
    showToast(
      ok
        ? bn ? 'GitHub Actions CI YAML কপি হয়েছে।' : 'GitHub Actions YAML copied.'
        : bn ? 'কপি ব্যর্থ হয়েছে।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const downloadCiYaml = () => {
    const blob = new Blob([githubActionsYml], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sqa-quality-gate.yml';
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'GitHub Actions .yml ডাউনলোড হয়েছে।' : 'GitHub Actions workflow .yml downloaded.');
  };

  const downloadReleaseReadinessJson = () => {
    const payload = {
      evaluatedAt: new Date().toISOString(),
      verdict: analytics.goForRelease ? 'GO' : 'NO-GO',
      qualityScorePct: analytics.qualityScore,
      thresholds: { minPassRate, minCoverage, maxOpenCritical, maxOpenMajor, requireAutomation, requireIntegrity },
      gates: analytics.gates.map((g) => ({ id: g.id, passed: g.passed, summary: g.en })),
      coverageHeatmap: analytics.heatmap,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `release-readiness-gate-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'রিলিজ প্রস্তুতি JSON রিপোর্ট ডাউনলোড হয়েছে।' : 'Release readiness JSON exported.');
  };

  return (
    <div className="space-y-6">
      {/* Decision Banner */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
          analytics.goForRelease
            ? 'border-emerald-500/40 bg-emerald-500/10'
            : 'border-amber-500/40 bg-amber-500/10'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <RadialGauge
            percent={analytics.qualityScore}
            size={60}
            strokeWidth={5.5}
            label={bn ? 'কোয়ালিটি স্কোর' : 'Quality Score'}
            tone={analytics.goForRelease ? 'emerald' : 'amber'}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`h-5 w-5 shrink-0 ${
                  analytics.goForRelease ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }`}
                aria-hidden="true"
              />
              <h3 className="text-base sm:text-lg font-extrabold">
                {analytics.goForRelease
                  ? bn ? 'রিলিজ গেট: GO (প্রোডাকশনের জন্য প্রস্তুত)' : 'Quality Gate: GO (Release Ready)'
                  : bn ? 'রিলিজ গেট: HOLD / NO-GO (শর্ত পূরণ বাকি)' : 'Quality Gate: NO-GO (Hold Release)'}
              </h3>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {bn
                ? `ওয়েটেড কোয়ালিটি স্কোর: ${bnNumber(analytics.qualityScore, language)}% · পাস: ${bnNumber(analytics.passRatePct, language)}% · কভারেজ: ${bnNumber(analytics.coveragePct, language)}%`
                : `Weighted Quality Score: ${analytics.qualityScore}% · Pass Rate: ${analytics.passRatePct}% · Coverage: ${analytics.coveragePct}%`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={downloadReleaseReadinessJson}
          className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{bn ? 'Readiness JSON এক্সপোর্ট' : 'Export Readiness JSON'}</span>
        </button>
      </div>

      {/* Threshold Config + Gate Evaluation */}
      <div className="grid gap-5 @lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="sqa-subtle min-w-0 rounded-xl p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>{bn ? 'রিলিজ গেট থ্রেশহোল্ড নীতি (Policy)' : 'Quality Gate Threshold Policy'}</span>
            </div>
            <div className="sqa-surface inline-flex flex-wrap items-center gap-0.5 rounded-lg p-0.5">
              {[
                {
                  id: 'strict',
                  bn: 'স্ট্রিক্ট',
                  en: 'Strict',
                  pass: 95,
                  cov: 80,
                  crit: 0,
                  maj: 1,
                  auto: true,
                  integ: true,
                },
                {
                  id: 'balanced',
                  bn: 'ব্যালেন্সড',
                  en: 'Balanced',
                  pass: 80,
                  cov: 50,
                  crit: 0,
                  maj: 3,
                  auto: true,
                  integ: true,
                },
                {
                  id: 'dev',
                  bn: 'ডেভ',
                  en: 'Dev',
                  pass: 60,
                  cov: 30,
                  crit: 1,
                  maj: 5,
                  auto: false,
                  integ: false,
                },
              ].map((preset) => {
                const isSelected =
                  minPassRate === preset.pass &&
                  minCoverage === preset.cov &&
                  maxOpenCritical === preset.crit &&
                  maxOpenMajor === preset.maj &&
                  requireAutomation === preset.auto &&
                  requireIntegrity === preset.integ;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setMinPassRate(preset.pass);
                      setMinCoverage(preset.cov);
                      setMaxOpenCritical(preset.crit);
                      setMaxOpenMajor(preset.maj);
                      setRequireAutomation(preset.auto);
                      setRequireIntegrity(preset.integ);
                    }}
                    className={`relative rounded-md px-2.5 py-1 text-[10px] font-bold transition-colors ${
                      isSelected
                        ? 'text-[var(--btn-primary-text)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="gate-policy-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                        className="sqa-btn-primary absolute inset-0 rounded-md"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{bn ? preset.bn : preset.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="sqa-surface min-w-0 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="text-[var(--text-muted)]">{bn ? 'ন্যূনতম পাশ হার' : 'Min Pass Rate'}</span>
                <span className="font-mono font-bold text-[var(--accent)] tabular-nums">
                  {bnNumber(minPassRate, language)}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label={bn ? 'ন্যূনতম পাশ হার স্লাইডার' : 'Min Pass Rate Slider'}
                  min={0}
                  max={100}
                  value={minPassRate}
                  onChange={(e) => setMinPassRate(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
                />
                <input
                  type="number"
                  aria-label={bn ? 'ন্যূনতম পাশ হার (%)' : 'Min Pass Rate (%)'}
                  min={0}
                  max={100}
                  value={minPassRate}
                  onChange={(e) => setMinPassRate(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="sqa-input h-7 w-14 shrink-0 px-1.5 text-center font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="sqa-surface min-w-0 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="text-[var(--text-muted)]">{bn ? 'ন্যূনতম কভারেজ' : 'Min Coverage'}</span>
                <span className="font-mono font-bold text-[var(--accent)] tabular-nums">
                  {bnNumber(minCoverage, language)}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label={bn ? 'ন্যূনতম কভারেজ স্লাইডার' : 'Min Coverage Slider'}
                  min={0}
                  max={100}
                  value={minCoverage}
                  onChange={(e) => setMinCoverage(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
                />
                <input
                  type="number"
                  aria-label={bn ? 'ন্যূনতম কভারেজ (%)' : 'Min Coverage (%)'}
                  min={0}
                  max={100}
                  value={minCoverage}
                  onChange={(e) => setMinCoverage(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="sqa-input h-7 w-14 shrink-0 px-1.5 text-center font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="sqa-surface min-w-0 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="text-[var(--text-muted)]">{bn ? 'সর্বোচ্চ Critical বাগ' : 'Max Open Critical'}</span>
                <span className="font-mono font-bold text-rose-500 tabular-nums">
                  {bnNumber(maxOpenCritical, language)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label={bn ? 'সর্বোচ্চ ওপেন Critical স্লাইডার' : 'Max Open Critical Slider'}
                  min={0}
                  max={10}
                  value={Math.min(10, maxOpenCritical)}
                  onChange={(e) => setMaxOpenCritical(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-rose-500"
                />
                <input
                  type="number"
                  aria-label={bn ? 'সর্বোচ্চ ওপেন Critical' : 'Max Open Critical'}
                  min={0}
                  max={20}
                  value={maxOpenCritical}
                  onChange={(e) => setMaxOpenCritical(Math.max(0, Number(e.target.value) || 0))}
                  className="sqa-input h-7 w-14 shrink-0 px-1.5 text-center font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="sqa-surface min-w-0 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="text-[var(--text-muted)]">{bn ? 'সর্বোচ্চ Major বাগ' : 'Max Open Major'}</span>
                <span className="font-mono font-bold text-amber-500 tabular-nums">
                  {bnNumber(maxOpenMajor, language)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label={bn ? 'সর্বোচ্চ ওপেন Major স্লাইডার' : 'Max Open Major Slider'}
                  min={0}
                  max={15}
                  value={Math.min(15, maxOpenMajor)}
                  onChange={(e) => setMaxOpenMajor(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-amber-500"
                />
                <input
                  type="number"
                  aria-label={bn ? 'সর্বোচ্চ ওপেন Major' : 'Max Open Major'}
                  min={0}
                  max={50}
                  value={maxOpenMajor}
                  onChange={(e) => setMaxOpenMajor(Math.max(0, Number(e.target.value) || 0))}
                  className="sqa-input h-7 w-14 shrink-0 px-1.5 text-center font-mono text-[11px]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={requireAutomation}
                onChange={(e) => setRequireAutomation(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>{bn ? 'অটোমেশন রান বাধ্যতামূলক' : 'Require Automation Pass'}</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={requireIntegrity}
                onChange={(e) => setRequireIntegrity(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>{bn ? 'SQL Integrity পাস বাধ্যতামূলক' : 'Require DB Integrity'}</span>
            </label>
          </div>
        </div>

        <div className="sqa-subtle min-w-0 rounded-xl p-4 space-y-2.5">
          <p className="text-xs font-bold text-[var(--text-muted)]">
            {bn ? 'লাইভ কোয়ালিটি গেট চেকলিস্ট' : 'Live Automated Gate Evaluation'}
          </p>
          {analytics.gates.map((g) => (
            <motion.div
              key={g.id}
              layout
              className="sqa-surface rounded-lg px-3 py-2 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {g.passed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                  )}
                  <span className="min-w-0 break-words font-medium">{bn ? g.bn : g.en}</span>
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] font-bold ${
                    g.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {g.passed ? 'PASS' : 'BLOCK'}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <motion.div
                  className={`h-full rounded-full ${g.passed ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  style={{ transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.max(0.04, g.progressPct / 100) }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Requirement Coverage Heatmap */}
      <section className="sqa-subtle min-w-0 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {bn ? 'রিকোয়ারমেন্ট কভারেজ হিটম্যাপ (REQ-01 – REQ-07)' : 'Requirement Coverage Heatmap (REQ-01 – REQ-07)'}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {bn ? 'আওতাভুক্ত (Covered)' : 'Covered'}
            </span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              {bn ? 'ঝুঁকিপূর্ণ (At Risk)' : 'At Risk'}
            </span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-muted)]">
              {bn ? 'বাকি (Uncovered)' : 'Uncovered'}
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {analytics.heatmap.map((cell) => {
            const targetTab = REQ_TO_TAB[cell.reqId] ?? 'registration';
            return (
              <button
                key={cell.reqId}
                type="button"
                onClick={() => setActiveTab(targetTab)}
                className={`group w-full rounded-xl border p-3 text-left text-xs space-y-1.5 transition hover:-translate-y-0.5 hover:border-[var(--accent)] ${
                  cell.status === 'covered'
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : cell.status === 'risk'
                    ? 'border-rose-500/35 bg-rose-500/10'
                    : 'sqa-surface'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[var(--accent)]">{cell.reqId}</span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono text-[10px] font-bold uppercase">
                      {cell.status === 'covered'
                        ? bn ? 'আওতাভুক্ত' : 'COVERED'
                        : cell.status === 'risk'
                        ? bn ? 'ঝুঁকিপূর্ণ' : 'AT RISK'
                        : bn ? 'বাকি' : 'UNCOVERED'}
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  </div>
                </div>
                <p className="font-semibold line-clamp-2">{bn ? cell.titleBn : cell.titleEn}</p>
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  <span>
                    {bn ? 'পাস:' : 'Pass:'} {bnNumber(cell.passLinked, language)}/{bnNumber(cell.totalLinked, language)} ·{' '}
                    {bn ? 'বাগ:' : 'Bugs:'} {bnNumber(cell.openReqBugs, language)}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--accent)] opacity-0 transition-opacity group-hover:opacity-100">
                    {bn ? 'মডিউল' : 'Open'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* GitHub Actions CI Workflow Generator */}
      <section className="sqa-subtle min-w-0 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <GitBranch className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'GitHub Actions CI পাইপলাইন জেনারেটর' : 'GitHub Actions CI Pipeline Generator'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:flex items-center gap-1">
              {(['main', 'develop', 'release/*'] as const).map((branch) => (
                <button
                  key={branch}
                  type="button"
                  onClick={() => setCiTriggerBranch(branch)}
                  className={`rounded-md px-2 py-1 font-mono text-[10px] font-semibold transition ${
                    ciTriggerBranch === branch
                      ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'sqa-surface text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {branch}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
              <span>{bn ? 'ব্রাঞ্চ:' : 'Branch:'}</span>
              <input
                aria-label={bn ? 'টার্গেট ব্রাঞ্চ' : 'Target Branch'}
                value={ciTriggerBranch}
                onChange={(e) => setCiTriggerBranch(e.target.value)}
                placeholder="main"
                className="sqa-input h-8 w-24 px-2.5 font-mono text-xs"
              />
            </label>
            <button
              type="button"
              onClick={downloadCiYaml}
              className="sqa-surface inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold hover:border-[var(--accent)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>.yml</span>
            </button>
            <button
              type="button"
              onClick={copyCiYaml}
              className="sqa-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold"
            >
              {copiedYaml ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'YAML কপি' : 'Copy YAML'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-[11px] font-mono text-slate-300">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              </span>
              <Terminal className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span className="font-semibold text-slate-100">.github/workflows/sqa-quality-gate.yml</span>
            </div>
            <span className="text-[10px] text-slate-400 tabular-nums">
              {bnNumber(githubActionsYml.split('\n').length, language)} {bn ? 'লাইন' : 'lines'}
            </span>
          </div>
          <pre className="sqa-scroll max-h-[380px] w-full max-w-full overflow-auto p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
            {githubActionsYml}
          </pre>
        </div>
      </section>
    </div>
  );
};
