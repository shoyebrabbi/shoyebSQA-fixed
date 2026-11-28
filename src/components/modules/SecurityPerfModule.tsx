import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, AlertTriangle, Bug, Check, CheckCircle2, Copy, Database, Gauge, Info, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { SUPABASE_KEY, SUPABASE_URL } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard } from '../../lib/formatters';
import { fetchWithSimulation, friendlyApiError } from '../../lib/simulatedBackend';
import { supabase } from '../../lib/supabaseClient';
import { LatencySparkChart, RadialGauge } from '../ui/MotionPrimitives';

interface SecurityHeaderCheck {
  header: string;
  value: string;
  status: 'pass' | 'warn' | 'info';
  noteBn: string;
  noteEn: string;
}

type RlsRole = 'anon' | 'authenticated' | 'admin';

const RLS_POLICY_MATRIX: Record<
  RlsRole,
  Array<{ table: string; select: string; insert: string; update: string; del: string }>
> = {
  anon: [
    { table: 'sqa_users', select: 'Blocked (RLS)', insert: 'Blocked (RLS)', update: 'Blocked (RLS)', del: 'Blocked (RLS)' },
    { table: 'sqa_orders', select: 'Blocked (RLS)', insert: 'Blocked (RLS)', update: 'Blocked (RLS)', del: 'Blocked (RLS)' },
    { table: 'sqa_bug_reports', select: 'Blocked (RLS)', insert: 'Blocked (RLS)', update: 'Blocked (RLS)', del: 'Blocked (RLS)' },
    { table: 'sqa_site_settings', select: 'Public Read', insert: 'Blocked (RLS)', update: 'Blocked (RLS)', del: 'Blocked (RLS)' },
    { table: 'sqa_component_style_settings', select: 'Public Read', insert: 'Blocked (RLS)', update: 'Blocked (RLS)', del: 'Blocked (RLS)' },
  ],
  authenticated: [
    { table: 'sqa_users', select: 'Allowed', insert: 'Allowed', update: 'Allowed', del: 'RESTRICT FK' },
    { table: 'sqa_orders', select: 'Allowed', insert: 'Allowed', update: 'Allowed', del: 'Allowed' },
    { table: 'sqa_bug_reports', select: 'Allowed', insert: 'Allowed', update: 'Allowed', del: 'Allowed' },
    { table: 'sqa_site_settings', select: 'Public Read', insert: 'Admin Email Only', update: 'Admin Email Only', del: 'Admin Email Only' },
    { table: 'sqa_component_style_settings', select: 'Public Read', insert: 'Admin Email Only', update: 'Admin Email Only', del: 'Admin Email Only' },
  ],
  admin: [
    { table: 'sqa_users', select: 'Full Access', insert: 'Full Access', update: 'Full Access', del: 'RESTRICT FK' },
    { table: 'sqa_orders', select: 'Full Access', insert: 'Full Access', update: 'Full Access', del: 'Full Access' },
    { table: 'sqa_bug_reports', select: 'Full Access', insert: 'Full Access', update: 'Full Access', del: 'Full Access' },
    { table: 'sqa_site_settings', select: 'Full Access', insert: 'JWT Email Check', update: 'JWT Email Check', del: 'JWT Email Check' },
    { table: 'sqa_component_style_settings', select: 'Full Access', insert: 'JWT Email Check', update: 'JWT Email Check', del: 'JWT Email Check' },
  ],
};

export const SecurityPerfModule: React.FC = () => {
  const { language, isGuestMode, showToast, markChallengeActivity, logBugShortcut, cmsText } = useSqa();
  const bn = language === 'bn';

  const [secInput, setSecInput] = useState('');
  const [secResult, setSecResult] = useState('');
  const [failedLogins, setFailedLogins] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [loadResult, setLoadResult] = useState('');
  const [metrics, setMetrics] = useState<{
    load: number | null;
    interactive: number | null;
    ttfb: number | null;
    fcp: number | null;
    domNodes: number;
  }>({
    load: null,
    interactive: null,
    ttfb: null,
    fcp: null,
    domNodes: 0,
  });
  const [apiLatencyStats, setApiLatencyStats] = useState<{
    minMs: number;
    avgMs: number;
    p95Ms: number;
    maxMs: number;
    samples: number[];
  } | null>(null);
  const [runningBench, setRunningBench] = useState(false);
  const [headerChecks, setHeaderChecks] = useState<SecurityHeaderCheck[]>([]);
  const [auditedAt, setAuditedAt] = useState<string>('');
  const [auditingHeaders, setAuditingHeaders] = useState(false);
  const [headersSimulated, setHeadersSimulated] = useState(false);
  // True only when at least one /api/health probe returned HTTP 200 with
  // ok:true. SLA PASS is never shown on a failed (e.g. 404) probe.
  const [healthOk, setHealthOk] = useState(false);

  const [sqliLabInput, setSqliLabInput] = useState("' OR '1'='1");
  const [rlsRole, setRlsRole] = useState<RlsRole>('authenticated');
  const [copiedSql, setCopiedSql] = useState<'unsafe' | 'safe' | null>(null);

  const copySqlSnippet = async (kind: 'unsafe' | 'safe', text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedSql(kind);
      window.setTimeout(() => setCopiedSql(null), 1600);
    }
    showToast(
      ok ? (bn ? 'SQL কোড কপি হয়েছে।' : 'SQL snippet copied.') : bn ? 'কপি করা যায়নি।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const measureMetrics = () => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];
    const fcpVal = fcpEntry ? Math.round(fcpEntry.startTime * 100) / 100 : null;
    const domNodes = document.querySelectorAll('*').length;

    if (!nav) {
      setMetrics({ load: null, interactive: null, ttfb: null, fcp: fcpVal, domNodes });
      return;
    }
    const loadVal =
      nav.loadEventEnd > 0
        ? nav.loadEventEnd - nav.startTime
        : performance.now() - nav.startTime;
    const interactiveVal = nav.domInteractive - nav.startTime;
    const ttfbVal = nav.responseStart - nav.requestStart;

    setMetrics({
      load: Number.isFinite(loadVal) && loadVal >= 0 ? Math.round(loadVal * 100) / 100 : null,
      interactive: Number.isFinite(interactiveVal) && interactiveVal >= 0 ? Math.round(interactiveVal * 100) / 100 : null,
      ttfb: Number.isFinite(ttfbVal) && ttfbVal >= 0 ? Math.round(ttfbVal * 100) / 100 : null,
      fcp: fcpVal,
      domNodes,
    });
  };

  const runApiLatencyBenchmark = async () => {
    setRunningBench(true);
    const samples: number[] = [];
    let anyProbeOk = false;
    for (let i = 0; i < 5; i += 1) {
      const start = performance.now();
      try {
        // Static preview has no live server: the simulated backend
        // answers /api/health. A 404/failed probe is NOT counted — it
        // must never produce an "SLA PASS".
        const result = await fetchWithSimulation('/api/health', { cache: 'no-store' });
        const bodyOk = Boolean(
          result.data && typeof result.data === 'object' && (result.data as { ok?: unknown }).ok === true
        );
        if (result.status === 200 && bodyOk) {
          anyProbeOk = true;
          samples.push(Math.round((performance.now() - start) * 100) / 100);
        }
      } catch {
        // skip failed probe
      }
    }
    setHealthOk(anyProbeOk);
    if (samples.length > 0) {
      const sorted = [...samples].sort((a, b) => a - b);
      const minMs = sorted[0];
      const maxMs = sorted[sorted.length - 1];
      const avgMs = Math.round((sorted.reduce((a, b) => a + b, 0) / sorted.length) * 100) / 100;
      const p95Idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
      const p95Ms = sorted[p95Idx];
      setApiLatencyStats({ minMs, avgMs, p95Ms, maxMs, samples });
      showToast(
        bn
          ? `${bnNumber(samples.length, language)}টি API প্রোব সম্পন্ন · p95 = ${bnNumber(p95Ms, language)} ms`
          : `${samples.length} API probes completed · p95 = ${p95Ms} ms`
      );
    } else {
      setApiLatencyStats(null);
      showToast(
        bn ? 'API health probe ব্যর্থ হয়েছে — SLA যাচাই করা যায়নি।' : 'API health probe failed — SLA could not be verified.',
        'error'
      );
    }
    setRunningBench(false);
  };

  useEffect(() => {
    measureMetrics();
  }, []);

  const inspectInput = () => {
    const sqlLike = /('|--|;|\b(OR|SELECT|DROP|UNION)\b)/i.test(secInput);
    const hasMarkup = /<\/?[a-z][\s\S]*?>/i.test(secInput);
    const hasTraversal = /(\.\.\/|\.\.\\|%2e%2e)/i.test(secInput);
    const oversized = secInput.length > 255;

    const flags: string[] = [];
    if (sqlLike) flags.push(bn ? 'SQL-সদৃশ চিহ্ন পাওয়া গেছে (প্যারামিটারযুক্ত কুয়েরি ব্যবহার করুন)' : 'SQL-like pattern detected (use parameterized queries)');
    if (hasMarkup) flags.push(bn ? 'HTML/Script ট্যাগ পাওয়া গেছে (টেক্সট হিসেবে এস্কেপ করুন)' : 'HTML/Script markup detected (escape output as plain text)');
    if (hasTraversal) flags.push(bn ? 'পাথ ট্রাভার্সাল (../) চিহ্ন পাওয়া গেছে (ফাইল পাথ স্যানিটাইজ করুন)' : 'Path traversal (../) pattern detected (sanitize paths)');
    if (oversized) flags.push(bn ? 'অতিরিক্ত দৈর্ঘ্য (>২৫৫ অক্ষর) — ইনপুট লিমিট যাচাই করুন' : 'Oversized payload (>255 chars) — enforce max-length');

    if (bn) {
      setSecResult(
        `ইনপুট দৈর্ঘ্য: ${bnNumber(secInput.length, language)} অক্ষর। ${
          flags.length > 0 ? flags.join(' · ') + '। ' : 'সাধারণ নিরাপদ স্ট্রিং হিসেবে চিহ্নিত। '
        }কোনো ইনপুট সার্ভারে পাঠানো হয়নি।`
      );
    } else {
      setSecResult(
        `Input length: ${secInput.length} chars. ${
          flags.length > 0 ? flags.join(' · ') + '. ' : 'Identified as a plain safe string. '
        }No input was sent to the server.`
      );
    }
  };

  const simulateBruteForce = () => {
    const now = Date.now();
    if (now < lockedUntil) {
      const rem = Math.ceil((lockedUntil - now) / 1000);
      showToast(
        bn
          ? `লগইন সাময়িকভাবে বন্ধ। ${bnNumber(rem, language)} সেকেন্ড অপেক্ষা করুন।`
          : `Login temporarily locked. ${rem} seconds remaining.`,
        'error'
      );
      return;
    }
    const nextCount = failedLogins + 1;
    if (nextCount >= 5) {
      setLockedUntil(now + 30000);
      setFailedLogins(0);
      setSecResult(
        bn
          ? 'সিমুলেশন: পাঁচটি ব্যর্থ চেষ্টার পর স্থানীয় পরীক্ষণ লগইন ৩০ সেকেন্ডের জন্য বন্ধ।'
          : 'Simulation: Local test login locked for 30 seconds after 5 failed attempts.'
      );
    } else {
      setFailedLogins(nextCount);
      setSecResult(
        bn
          ? `সিমুলেশন: ব্যর্থ প্রচেষ্টা ${bnNumber(nextCount, language)} / ৫।`
          : `Simulation: Failed attempt ${nextCount} / 5.`
      );
    }
  };

  const runLoadSamples = async () => {
    const started = performance.now();
    const jobs = Array.from({ length: 100 }, (_, i) => Promise.resolve(i));
    const settled = await Promise.allSettled(jobs);
    const localMs = Math.round((performance.now() - started) * 100) / 100;

    if (isGuestMode) {
      try {
        const apiStart = performance.now();
        const result = await fetchWithSimulation('/api/health');
        const apiMs = Math.round((performance.now() - apiStart) * 100) / 100;
        const bodyOk = Boolean(
          result.data && typeof result.data === 'object' && (result.data as { ok?: unknown }).ok === true
        );
        setHealthOk(result.status === 200 && bodyOk);
        setLoadResult(
          result.status === 200 && bodyOk
            ? bn
              ? `Guest সেশনে স্থানীয় নমুনা: ${bnNumber(settled.length, language)} / ১০০ (${bnNumber(localMs, language)} ms) · Express Health চেক: HTTP ${bnNumber(result.status, language)} (${bnNumber(apiMs, language)} ms)${result.simulated ? ' (Simulated)' : ''}।`
              : `Guest-session local samples: ${settled.length} / 100 (${localMs} ms) · Express health probe: HTTP ${result.status} (${apiMs} ms)${result.simulated ? ' (Simulated)' : ''}.`
            : bn
            ? `স্থানীয় নমুনা: ${bnNumber(settled.length, language)} / ১০০ (${bnNumber(localMs, language)} ms) · Express Health probe ব্যর্থ: HTTP ${bnNumber(result.status, language)} — SLA যাচাই করা যায়নি।`
            : `Local samples: ${settled.length} / 100 (${localMs} ms) · Express health probe failed: HTTP ${result.status} — SLA could not be verified.`
        );
      } catch (error) {
        setHealthOk(false);
        const msg = friendlyApiError(
          error,
          bn ? 'API সার্ভারে পৌঁছানো যায়নি।' : 'Could not reach the API server.'
        );
        setLoadResult(
          bn
            ? `স্থানীয় নমুনা: ${bnNumber(settled.length, language)} / ১০০ (${bnNumber(localMs, language)} ms) · Express Health ত্রুটি: ${msg}`
            : `Local samples: ${settled.length} / 100 (${localMs} ms) · Express health check failed: ${msg}`
        );
      }
      return;
    }

    try {
      const apiStart = performance.now();
      const { data: sessionData } = await supabase.auth.getSession();
      const res = await fetch(`${SUPABASE_URL}/rest/v1/sqa_users?select=id&limit=1`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${sessionData.session?.access_token || SUPABASE_KEY}`,
        },
      });
      const apiMs = Math.round((performance.now() - apiStart) * 100) / 100;
      setLoadResult(
        bn
          ? `স্থানীয় নমুনা: ${bnNumber(settled.length, language)} / ১০০ সম্পন্ন (${bnNumber(localMs, language)} ms) · বাস্তব API পাঠ-অনুরোধ: HTTP ${bnNumber(res.status, language)} (${bnNumber(apiMs, language)} ms)।`
          : `Local samples: ${settled.length} / 100 (${localMs} ms) · Live API read: HTTP ${res.status} (${apiMs} ms).`
      );
    } catch (error) {
      const msg = friendlyApiError(error, bn ? 'API ত্রুটি হয়েছে।' : 'API request failed.');
      setLoadResult(
        bn
          ? `স্থানীয় নমুনা: ${bnNumber(settled.length, language)} / ১০০ (${bnNumber(localMs, language)} ms) · API ত্রুটি: ${msg}`
          : `Local samples: ${settled.length} / 100 (${localMs} ms) · API failed: ${msg}`
      );
    }
  };

  const runSecurityHeaderAudit = async () => {
    setAuditingHeaders(true);
    try {
      // Static preview has no live server: the simulated backend returns
      // the hardened-header audit and is labelled "Simulated".
      const result = await fetchWithSimulation('/api/security/headers-audit');
      const data = result.data as { checks?: unknown; auditedAt?: string; error?: string };
      if (!result.ok) throw new Error(data?.error || `HTTP ${result.status}`);
      setHeadersSimulated(result.simulated);
      setHeaderChecks(Array.isArray(data.checks) ? (data.checks as SecurityHeaderCheck[]) : []);
      setAuditedAt(data.auditedAt ? new Date(data.auditedAt).toLocaleTimeString() : new Date().toLocaleTimeString());
      markChallengeActivity('auditedSecurityHeaders');
      showToast(
        bn
          ? `HTTP সিকিউরিটি হেডার অডিট সম্পন্ন হয়েছে।${result.simulated ? ' (Simulated)' : ''}`
          : `HTTP security headers audit completed.${result.simulated ? ' (Simulated)' : ''}`
      );
    } catch (error) {
      const msg = friendlyApiError(
        error,
        bn ? 'হেডার অডিট চালানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Header audit could not run. Please try again.'
      );
      showToast(msg, 'error');
    } finally {
      setAuditingHeaders(false);
    }
  };

  const hasQuoteBreakout = sqliLabInput.includes("'") || sqliLabInput.includes('"');
  const hasBooleanTautology = /\bOR\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?/i.test(sqliLabInput);
  const hasStackedDrop = /;\s*(DROP|DELETE|TRUNCATE|ALTER|UPDATE)\b/i.test(sqliLabInput);
  const sqliDangerous = hasQuoteBreakout || hasBooleanTautology || hasStackedDrop;

  return (
    <div className="space-y-6">
      <div>
        <p data-cms-key="cms-sec-kicker" className="text-xs font-semibold text-[var(--accent)]">
          {cmsText(
            'cms-sec-kicker',
            'ইনপুট নিরাপত্তা · সীমাবদ্ধতা · প্রতিক্রিয়া সময়',
            'Input Security · Rate Limits · Response Time'
          )}
        </p>
        <h2 data-cms-key="cms-sec-title" className="mt-1 text-xl sm:text-2xl font-bold">
          {cmsText('cms-sec-title', 'নিরাপত্তা ও কর্মদক্ষতা পরীক্ষণ', 'Security & Performance Testing')}
        </h2>
        <p data-cms-key="cms-sec-desc" className="mt-1 text-sm text-[var(--text-muted)]">
          {cmsText(
            'cms-sec-desc',
            'নিরাপদ স্থানীয় সিমুলেশনে ইনপুট আচরণ এবং অনুরোধের কর্মদক্ষতা পরীক্ষা করুন।',
            'Test input handling and request performance in safe local simulations.'
          )}
        </p>
      </div>

      <div className="grid items-stretch gap-6 @lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <div className="sqa-subtle flex min-w-0 w-full flex-col justify-between gap-4 rounded-xl p-3.5 sm:p-5">
          <div className="space-y-4">
            <label className="block min-w-0 text-xs font-semibold">
              <span className="block">{bn ? 'পরীক্ষার ইনপুট (Test Input)' : 'Test Input'}</span>
              <input
                value={secInput}
                onChange={(e) => setSecInput(e.target.value)}
                placeholder={bn ? 'নিরাপদে পরীক্ষার স্ট্রিং লিখুন' : 'Enter a test string safely'}
                className="sqa-input mt-1.5 h-10 w-full min-w-0 px-3.5 font-mono text-xs font-normal"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSecInput("' OR '1'='1")}
                className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                {bn ? 'SQL ইনজেকশন' : 'SQL Injection'}
              </button>
              <button
                type="button"
                onClick={() => setSecInput("<script>alert('xss')</script>")}
                className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                {bn ? 'XSS পেলোড' : 'XSS Payload'}
              </button>
              <button
                type="button"
                onClick={() => setSecInput('../../etc/passwd')}
                className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                {bn ? 'পাথ ট্রাভার্সাল' : 'Path Traversal'}
              </button>
              <button
                type="button"
                onClick={() => setSecInput('A'.repeat(280))}
                className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                {bn ? 'অতিরিক্ত দৈর্ঘ্য (>255)' : 'Oversized (>255)'}
              </button>
              <button
                type="button"
                onClick={simulateBruteForce}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bn ? 'লগইন-লক অনুকরণ' : 'Simulate Lockout'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={inspectInput}
              data-button-cms-key="btn-inspect-input"
              className="sqa-btn-primary inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'ইনপুট পরীক্ষা করুন' : 'Inspect Input'}</span>
            </button>
          </div>

          <div aria-live="polite" className="sqa-surface min-h-16 space-y-2 break-words rounded-lg p-3.5 text-xs leading-relaxed">
            <p>{secResult || (bn ? 'পরীক্ষার ফল এখানে দেখা যাবে।' : 'Test results will appear here.')}</p>
            {secInput && (
              <p className="border-t border-[var(--border-subtle)] pt-2 font-mono text-[11px] text-[var(--text-muted)] break-all">
                {bn ? 'এস্কেপড টেক্সট প্রিভিউ: ' : 'Safe Escaped Preview: '}
                {secInput.slice(0, 120)}
              </p>
            )}
          </div>
        </div>

        <div className="sqa-subtle flex min-w-0 w-full flex-col justify-between gap-4 rounded-xl p-3.5 sm:p-5">
          <div className="space-y-4">
            <h3 className="text-sm font-bold">
              {bn ? 'নিয়ন্ত্রিত লোড পর্যবেক্ষণ' : 'Controlled Load Measurement'}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              {bn
                ? 'প্রকৃত সার্ভারে একযোগে ১০০টি অনুরোধ পাঠানো হয় না। পরিবর্তে ১০০টি স্থানীয় নমুনা কাজের সময় মাপা হয় এবং একটি হালকা পাঠ-অনুরোধ দিয়ে সার্ভার প্রতিক্রিয়া যাচাই করা হয়।'
                : '100 concurrent requests are not sent to the live server. Instead, 100 local tasks are timed alongside one lightweight read check.'}
            </p>

            <button
              type="button"
              onClick={runLoadSamples}
              data-button-cms-key="btn-run-load-test"
              className="sqa-btn-primary inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-center text-sm font-bold"
            >
              <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{bn ? '১০০টি স্থানীয় লোড নমুনা চালান' : 'Run 100 Local Load Samples'}</span>
            </button>
          </div>

          <div aria-live="polite" className="sqa-surface min-h-16 break-words rounded-lg p-3.5 text-xs leading-relaxed">
            {loadResult || (bn ? 'চালানোর পর পরিসংখ্যান এখানে দেখা যাবে।' : 'Run the test to see results.')}
          </div>
        </div>
      </div>

      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              {bn ? 'Core Web Vitals, API p95 ও পারফরম্যান্স SLA বাজেট' : 'Core Web Vitals, API p95 & Performance SLA Budget'}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningBench}
              onClick={runApiLatencyBenchmark}
              className="sqa-btn-primary rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-60"
            >
              {runningBench
                ? bn ? 'প্রোব চলছে…' : 'Probing…'
                : bn ? 'API p95 বেঞ্চমার্ক (৫x)' : 'Benchmark API p95 (5x)'}
            </button>
            <button
              type="button"
              onClick={measureMetrics}
              data-button-cms-key="btn-remeasure-page-metrics"
              className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              {bn ? 'মেট্রিক রিফ্রেশ' : 'Re-measure Vitals'}
            </button>
          </div>
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
          <div className="sqa-surface rounded-lg p-3 flex flex-col justify-between gap-2">
            <div>
              <p className="text-xs text-[var(--text-muted)]">{bn ? 'পৃষ্ঠা লোড সময়' : 'Page Load Time'}</p>
              <p className="mt-1 font-mono text-base font-bold tabular-nums">
                {metrics.load !== null ? `${bnNumber(metrics.load, language)} ms` : '—'}
              </p>
            </div>
            <p className="font-mono text-[10px] text-[var(--text-muted)]">Navigation Timing</p>
          </div>
          {[
            { label: 'DOM Interactive', val: metrics.interactive, sla: 1500, unit: 'ms', prefix: 'SLA ≤' },
            { label: 'TTFB', val: metrics.ttfb, sla: 400, unit: 'ms', prefix: 'SLA ≤' },
            { label: 'First Contentful Paint', val: metrics.fcp, sla: 1800, unit: 'ms', prefix: 'SLA ≤' },
            { label: bn ? 'DOM নোড সংখ্যা' : 'DOM Nodes', val: metrics.domNodes, sla: 2500, unit: '', prefix: 'Budget ≤' },
          ].map((card) => {
            const pct = card.val !== null ? Math.min(100, Math.max(6, Math.round((card.val / card.sla) * 100))) : 0;
            const over = card.val !== null && card.val > card.sla;
            const warn = card.val !== null && !over && card.val > card.sla * 0.75;
            const barColor = over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500';
            const badgeText = over ? 'OVER' : warn ? 'WARN' : 'OK';
            const badgeTone = over
              ? 'text-rose-600 dark:text-rose-400'
              : warn
              ? 'text-amber-600 dark:text-amber-300'
              : 'text-emerald-600 dark:text-emerald-400';
            return (
              <div key={card.label} className="sqa-surface rounded-lg p-3 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="truncate text-xs text-[var(--text-muted)]">{card.label}</p>
                    {card.val !== null && (
                      <span className={`font-mono text-[9px] font-extrabold ${badgeTone}`}>{badgeText}</span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums">
                    {card.val !== null ? `${bnNumber(card.val, language)}${card.unit ? ` ${card.unit}` : ''}` : '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                    {card.prefix} {card.sla}{card.unit ? ` ${card.unit}` : ''}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Performance SLA & API p95 Summary + Live SVG Spark Chart */}
        <div className="sqa-surface space-y-3 rounded-xl p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              {apiLatencyStats ? (
                <p className="font-mono">
                  <strong className="text-[var(--accent)]">Express /api/health (5 probes):</strong>{' '}
                  min={apiLatencyStats.minMs}ms · avg={apiLatencyStats.avgMs}ms ·{' '}
                  <strong>p95={apiLatencyStats.p95Ms}ms</strong> · max={apiLatencyStats.maxMs}ms{' '}
                  <span className={apiLatencyStats.p95Ms <= 250 && healthOk ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-amber-600 dark:text-amber-300 font-bold'}>
                    ({apiLatencyStats.p95Ms <= 250 && healthOk ? 'SLA PASS ≤250ms' : !healthOk ? 'SLA NOT VERIFIED — health probe failed' : 'SLA WARN >250ms'})
                  </span>
                </p>
              ) : (
                <p className="text-[var(--text-muted)]">
                  {bn
                    ? 'Express API-এর min / avg / p95 রেসপন্স টাইম ও গ্রাফ দেখতে "API p95 বেঞ্চমার্ক (৫x)" চাপুন।'
                    : 'Click "Benchmark API p95 (5x)" to chart live min, average, p95, and max endpoint latency.'}
                </p>
              )}
            </div>
            {((metrics.ttfb !== null && metrics.ttfb > 400) ||
              (apiLatencyStats && apiLatencyStats.p95Ms > 250) ||
              metrics.domNodes > 2500) && (
              <button
                type="button"
                onClick={() =>
                  logBugShortcut({
                    requirementId: 'REQ-06',
                    module: 'Performance SLA',
                    title: 'Performance SLA budget exceeded (TTFB/API p95/DOM size)',
                    severity: 'Major',
                    steps: 'Open Module 10 -> Run Vitals & API p95 Benchmark.',
                    expected: 'TTFB <= 400ms, API p95 <= 250ms, DOM nodes <= 2500.',
                    actual: `TTFB=${metrics.ttfb}ms, p95=${apiLatencyStats?.p95Ms ?? 'N/A'}ms, DOM=${metrics.domNodes}`,
                  })
                }
                className="sqa-subtle inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300"
              >
                <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'SLA বাগ লগ করুন' : 'Log SLA Defect'}</span>
              </button>
            )}
          </div>

          {apiLatencyStats && apiLatencyStats.samples.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <LatencySparkChart samples={apiLatencyStats.samples} slaMs={250} />
            </div>
          )}
        </div>
      </section>

      {/* Parameterized Query ($1) vs SQL Injection & RLS Policy Lab */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {bn
                  ? 'SQL ইনজেকশন বনাম Parameterized কুয়েরি ($1) ও PostgreSQL RLS ল্যাব'
                  : 'SQL Injection vs Parameterized Query ($1) & PostgreSQL RLS Lab'}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'অসুরক্ষিত স্ট্রিং কনক্যাটেনেশন কীভাবে SQL ভেঙে দেয় বনাম প্যারামিটারযুক্ত কুয়েরি কীভাবে নিরাপদ থাকে তা তুলনা করুন।'
                : 'Compare how unsafe string concatenation breaks SQL ASTs versus safe parameterized queries ($1) and RLS roles.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label={bn ? 'SQLi তুলনা ইনপুট' : 'SQLi comparison input'}
            value={sqliLabInput}
            onChange={(e) => setSqliLabInput(e.target.value)}
            className="sqa-input h-9 w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-1 px-3 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => setSqliLabInput("' OR '1'='1")}
            className="sqa-surface rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            &apos; OR &apos;1&apos;=&apos;1
          </button>
          <button
            type="button"
            onClick={() => setSqliLabInput("'; DROP TABLE sqa_users; --")}
            className="sqa-surface rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            DROP TABLE
          </button>
          <button
            type="button"
            onClick={() => setSqliLabInput('qa.tester@example.test')}
            className="sqa-surface rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {bn ? 'বৈধ ইমেইল' : 'Valid Email'}
          </button>
        </div>

        <div className="grid gap-4 @lg:grid-cols-[repeat(2,minmax(0,1fr))]">
          {(() => {
            const unsafeSql = `SELECT id, full_name FROM sqa_users WHERE email = '${sqliLabInput}';`;
            const safeSql = `SQL:    SELECT id, full_name FROM sqa_users WHERE email = $1;\nParams: [$1 = ${JSON.stringify(sqliLabInput)}]`;
            return (
              <>
                <div className="sqa-surface min-w-0 rounded-xl border border-rose-500/35 bg-rose-500/5 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold">
                      {bn ? 'অসুরক্ষিত স্ট্রিং কনক্যাটেনেশন' : 'Unsafe String Concatenation'}
                    </span>
                    {sqliDangerous ? (
                      <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'ঝুঁকিপূর্ণ (SQLi)' : 'VULNERABLE'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'দুর্বল প্যাটার্ন' : 'UNSAFE PATTERN'}</span>
                      </span>
                    )}
                  </div>
                  <div className="overflow-hidden rounded-lg border border-rose-500/30 bg-slate-950 text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 font-mono text-[10px] text-slate-400">
                      <span>unsafe-concat.sql</span>
                      <button
                        type="button"
                        onClick={() => copySqlSnippet('unsafe', unsafeSql)}
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition ${
                          copiedSql === 'unsafe' ? 'text-emerald-300' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {copiedSql === 'unsafe' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedSql === 'unsafe' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-rose-200">
                      {unsafeSql}
                    </pre>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {hasStackedDrop
                      ? bn
                        ? 'সেমিকোলন ব্যবহার করে দ্বিতীয় ধ্বংসাত্মক SQL স্টেটমেন্ট (Stacked Query) চালানোর চেষ্টা শনাক্ত হয়েছে।'
                        : 'Quote breakout + semicolon enables stacked destructive command execution.'
                      : hasBooleanTautology
                      ? bn
                        ? "শর্তটি সব সারির জন্য সত্য (OR '1'='1') হয়ে সব ব্যবহারকারীর ডেটা ফাঁস করতে পারে।"
                        : "Boolean tautology (OR '1'='1') evaluates true for every row, bypassing auth filters."
                      : hasQuoteBreakout
                      ? bn
                        ? 'সিঙ্গেল কোট (‘) SQL সিনট্যাক্স ভেঙে দিতে পারে।'
                        : 'Unescaped single quote breaks the SQL string literal boundary.'
                      : bn
                      ? 'এই ইনপুটে পে-লোড নেই, তবে কোড প্যাটার্নটি এখনো SQL Injection-এর জন্য অনিরাপদ।'
                      : 'Current value is benign, but raw interpolation remains vulnerable to quote breakout.'}
                  </p>
                </div>

                <div className="sqa-surface min-w-0 rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold">
                      {bn ? 'নিরাপদ Parameterized কুয়েরি ($1)' : 'Safe Parameterized Query ($1)'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'সুরক্ষিত (SAFE)' : 'PROTECTED'}</span>
                    </span>
                  </div>
                  <div className="overflow-hidden rounded-lg border border-emerald-500/30 bg-slate-950 text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 font-mono text-[10px] text-slate-400">
                      <span>parameterized-query.sql</span>
                      <button
                        type="button"
                        onClick={() => copySqlSnippet('safe', safeSql)}
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition ${
                          copiedSql === 'safe' ? 'text-emerald-300' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {copiedSql === 'safe' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedSql === 'safe' ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
                      {safeSql}
                    </pre>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {bn
                      ? 'ড্রাইভার ও PostgreSQL প্ল্যানার ইনপুটকে কখনোই SQL কোড হিসেবে পার্স করে না—পুরো স্ট্রিং শুধু সাধারণ টেক্সট হিসেবে তুলনা হয়।'
                      : 'PostgreSQL binds $1 strictly as a literal scalar parameter; quotes, OR, or DROP cannot alter the query AST.'}
                  </p>
                </div>
              </>
            );
          })()}
        </div>

        {/* PostgreSQL RLS Role Matrix */}
        <div className="sqa-surface rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold">
              {bn ? 'PostgreSQL Row-Level Security (RLS) রোল সিমুলেশন' : 'PostgreSQL Row-Level Security (RLS) Role Matrix'}
            </p>
            <div className="inline-flex max-w-full flex-wrap gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5">
              {(['anon', 'authenticated', 'admin'] as RlsRole[]).map((role) => {
                const active = rlsRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setRlsRole(role)}
                    className={`relative rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 transition ${
                      active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="rls-role-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="sqa-btn-primary absolute inset-0 rounded-md shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 pr-3 font-mono">Table</th>
                  <th className="py-2 pr-3">SELECT</th>
                  <th className="py-2 pr-3">INSERT</th>
                  <th className="py-2 pr-3">UPDATE</th>
                  <th className="py-2">DELETE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
                {RLS_POLICY_MATRIX[rlsRole].map((row) => {
                  const toneClass = (val: string) => {
                    if (/Blocked/i.test(val)) return 'text-rose-600 dark:text-rose-400 font-semibold';
                    if (/Allowed|Full Access/i.test(val)) return 'text-emerald-600 dark:text-emerald-400 font-semibold';
                    if (/Public Read/i.test(val)) return 'text-sky-600 dark:text-sky-400 font-semibold';
                    return 'text-amber-600 dark:text-amber-300 font-semibold';
                  };
                  return (
                    <tr key={row.table} className="transition-colors hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2 pr-3 font-semibold text-[var(--accent)]">{row.table}</td>
                      <td className={`py-2 pr-3 ${toneClass(row.select)}`}>{row.select}</td>
                      <td className={`py-2 pr-3 ${toneClass(row.insert)}`}>{row.insert}</td>
                      <td className={`py-2 pr-3 ${toneClass(row.update)}`}>{row.update}</td>
                      <td className={`py-2 ${toneClass(row.del)}`}>{row.del}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* HTTP Security Headers Live Audit */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="flex items-center gap-2 text-sm font-bold">
                {bn ? 'লাইভ HTTP সিকিউরিটি হেডার অডিট' : 'Live HTTP Security Headers Audit'}
                {headersSimulated && headerChecks.length > 0 && (
                  <span className="inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    Simulated
                  </span>
                )}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'সার্ভার থেকে পাঠানো প্রকৃত HTTP রেসপন্স হেডার (nosniff, Referrer-Policy, Permissions-Policy, CORP, Cache-Control) পরীক্ষা করুন।'
                : 'Inspect live Express response security headers (nosniff, Referrer-Policy, Permissions-Policy, CORP, Cache-Control).'}
            </p>
          </div>
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
            {auditedAt && (
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {bn ? 'সর্বশেষ অডিট:' : 'Audited:'} {auditedAt}
              </span>
            )}
            <button
              type="button"
              disabled={auditingHeaders}
              onClick={runSecurityHeaderAudit}
              data-button-cms-key="btn-security-header-audit"
              className="sqa-btn-primary inline-flex min-h-9 h-auto w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-center text-xs font-bold whitespace-normal sm:whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {auditingHeaders
                  ? bn ? 'পরীক্ষা চলছে…' : 'Auditing…'
                  : bn ? 'সিকিউরিটি হেডার অডিট চালান' : 'Run Security Header Audit'}
              </span>
            </button>
          </div>
        </div>

        {auditingHeaders && (
          <div className="sqa-surface space-y-2 rounded-xl p-3.5 text-xs">
            <div className="flex items-center justify-between font-mono text-[11px] text-[var(--accent)]">
              <span>{bn ? 'HTTP রেসপন্স হেডার স্ক্যান চলছে…' : 'Probing HTTP response headers…'}</span>
              <span>GET /api/health</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-[var(--accent)]" />
            </div>
          </div>
        )}

        {headerChecks.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            {bn
              ? 'লাইভ সার্ভার হেডার যাচাই করতে "সিকিউরিটি হেডার অডিট চালান" বোতামে ক্লিক করুন।'
              : 'Click "Run Security Header Audit" to inspect live server response headers.'}
          </p>
        ) : (
          <div className="space-y-4">
            {(() => {
              const passCount = headerChecks.filter((h) => h.status === 'pass').length;
              const warnCount = headerChecks.filter((h) => h.status === 'warn').length;
              const infoCount = headerChecks.filter((h) => h.status === 'info').length;
              const total = Math.max(1, headerChecks.length);
              const scorePct = Math.round(((passCount * 100 + infoCount * 80 + warnCount * 25) / (total * 100)) * 100);
              const grade = scorePct >= 92 ? 'A+' : scorePct >= 82 ? 'A' : scorePct >= 68 ? 'B' : 'C';
              const tone: 'emerald' | 'accent' | 'amber' | 'rose' =
                scorePct >= 90 ? 'emerald' : scorePct >= 75 ? 'accent' : scorePct >= 55 ? 'amber' : 'rose';
              return (
                <div className="sqa-surface flex flex-wrap items-center justify-between gap-4 rounded-xl p-3.5 sm:p-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <RadialGauge
                      percent={scorePct}
                      size={56}
                      strokeWidth={5}
                      label={bn ? 'সিকিউরিটি হেডার স্কোর' : 'Security Header Score'}
                      tone={tone}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-lg font-extrabold text-[var(--accent)]">
                          {bn ? `গ্রেড ${grade}` : `Grade ${grade}`}
                        </span>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {bn ? 'HTTP হার্ডেনিং রেটিং' : 'HTTP Hardening Rating'}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {passCount} PASS · {warnCount} WARN · {infoCount} INFO
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[var(--text-muted)]">
                    <span>{bn ? 'মোট পরীক্ষিত হেডার:' : 'Headers Inspected:'} </span>
                    <strong className="text-[var(--text-primary)]">{bnNumber(headerChecks.length, language)}</strong>
                  </div>
                </div>
              );
            })()}

            <div className="sqa-scroll max-h-[380px] overflow-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 pr-3 font-semibold">{bn ? 'হেডার' : 'Header'}</th>
                  <th className="py-2 pr-3 font-semibold">{bn ? 'বর্তমান মান' : 'Observed Value'}</th>
                  <th className="py-2 pr-3 font-semibold">{bn ? 'অবস্থা' : 'Status'}</th>
                  <th className="py-2 font-semibold">{bn ? 'SQA বিশ্লেষণ' : 'Security Rationale'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {headerChecks.map((item) => (
                  <tr key={item.header} className="transition-colors hover:bg-[var(--bg-surface)]/70">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[var(--accent)] whitespace-nowrap">
                      {item.header}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] break-all">{item.value}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {item.status === 'pass' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>PASS</span>
                        </span>
                      ) : item.status === 'warn' ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>WARN</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)]">
                          <Info className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>INFO</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-[var(--text-muted)]">{bn ? item.noteBn : item.noteEn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
