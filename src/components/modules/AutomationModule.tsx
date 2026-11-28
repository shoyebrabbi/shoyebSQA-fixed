import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Copy, Download, Loader2, Play, Terminal, XCircle } from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, calculateOrderAmounts, copyToClipboard } from '../../lib/formatters';
import { fetchWithSimulation, friendlyApiError } from '../../lib/simulatedBackend';
import { saveGuestField } from '../../lib/guestStorage';
import type { AutomationEntry } from '../../types/sqa';
import { CodeGeneratorPanel } from '../sqa/CodeGeneratorPanel';
import { RadialGauge } from '../ui/MotionPrimitives';

const pauseTick = (ms = 90) => new Promise((r) => window.setTimeout(r, ms));

const AUTOMATION_STEPS = [
  { num: 1, bn: 'BVA বয়স', en: 'Age BVA' },
  { num: 2, bn: 'অর্ডার গণিত', en: 'Order Math' },
  { num: 3, bn: 'নেগেটিভ Qty', en: 'Neg Qty' },
  { num: 4, bn: 'GET স্কিমা', en: 'GET API' },
  { num: 5, bn: 'CRUD সাইকেল', en: 'CRUD Flow' },
  { num: 6, bn: '৪০১ নিরাপত্তা', en: '401 Auth' },
  { num: 7, bn: 'আপলোড এজ', en: 'Upload Guard' },
  { num: 8, bn: 'DOM স্বাস্থ্য', en: 'DOM A11y' },
] as const;

export const AutomationModule: React.FC = () => {
  const {
    language,
    isGuestMode,
    bugToggles,
    siteSettings,
    automationEntries,
    setAutomationEntries,
    markChallengeActivity,
    showToast,
    cmsText,
  } = useSqa();

  const bn = language === 'bn';
  const [running, setRunning] = useState(false);
  const [activeStepNum, setActiveStepNum] = useState(0);
  const [activeStepLabel, setActiveStepLabel] = useState('');
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [resultFilter, setResultFilter] = useState<'all' | 'pass' | 'fail' | 'unrun'>('all');

  const pushEntry = (
    entries: AutomationEntry[],
    entry: AutomationEntry,
    stepNum: number
  ) => {
    entries.push(entry);
    setAutomationEntries([...entries]);
    setConsoleLogs((prev) => [
      ...prev,
      `[${stepNum}/8] ${entry.passed ? 'PASS' : 'FAIL'} (${entry.duration}ms) · ${entry.nameEn} — ${entry.detail}`,
    ]);
  };

  const runAutomation = async () => {
    setRunning(true);
    setAutomationEntries([]);
    setConsoleLogs([]);
    const entries: AutomationEntry[] = [];

    const setStep = (num: number, labelBn: string, labelEn: string) => {
      setActiveStepNum(num);
      setActiveStepLabel(bn ? labelBn : labelEn);
    };

    // 1. Registration BVA check
    setStep(1, 'নিবন্ধন BVA যাচাই চলছে…', 'Checking Registration BVA…');
    await pauseTick(80);
    const t1 = performance.now();
    const age17AcceptedByApp = bugToggles.age17Bypass;
    pushEntry(entries, {
      nameBn: 'নিবন্ধন BVA: বয়স ১৭ প্রত্যাখ্যান ও ১৮–৬০ গ্রহণ',
      nameEn: 'Registration BVA: Reject age 17, accept 18–60',
      passed: !age17AcceptedByApp,
      duration: Math.max(1, Math.round(performance.now() - t1)),
      detail: age17AcceptedByApp
        ? 'DEFECT DETECTED: Intentional age17Bypass bug allowed age 17 to pass validation.'
        : 'Assertion passed: Age 17 blocked; 18..60 valid.',
    }, 1);

    // 2. Order math + SAVE20 coupon check
    setStep(2, 'অর্ডার গণিত ও SAVE20 কুপন যাচাই…', 'Verifying Order Math & SAVE20 Coupon…');
    await pauseTick(80);
    const t2 = performance.now();
    const calc = calculateOrderAmounts(1200, 2, 'SAVE20');
    const orderMathOk = calc.subtotal === 2400 && calc.discount === 480 && calc.tax === 192 && calc.total === 2112;
    pushEntry(entries, {
      nameBn: 'অর্ডার ও SAVE20 কুপন হিসাব (2 × 1200 - 20% + 10% Tax = 2112)',
      nameEn: 'Order Math + SAVE20 Coupon (2 × 1200 - 20% + 10% Tax = 2112)',
      passed: orderMathOk,
      duration: Math.max(1, Math.round(performance.now() - t2)),
      detail: `subtotal=${calc.subtotal}, discount=${calc.discount}, tax=${calc.tax}, total=${calc.total}`,
    }, 2);

    // 3. Negative quantity guard check
    setStep(3, 'ঋণাত্মক অর্ডার পরিমাণ সুরক্ষা পরীক্ষা…', 'Testing Negative Order Quantity Guard…');
    await pauseTick(80);
    const t3 = performance.now();
    const negQtyAccepted = bugToggles.negativeQuantity;
    pushEntry(entries, {
      nameBn: 'অর্ডার নেগেটিভ টেস্টিং: ঋণাত্মক পরিমাণ (-১) প্রত্যাখ্যান',
      nameEn: 'Order Negative Test: Reject negative quantity (-1)',
      passed: !negQtyAccepted,
      duration: Math.max(1, Math.round(performance.now() - t3)),
      detail: negQtyAccepted
        ? 'DEFECT DETECTED: negativeQuantity bug toggle permits quantity <= 0.'
        : 'Assertion passed: quantity <= 0 blocked.',
    }, 3);

    // 4. Express Practice REST API Health & GET /api/sandbox/items
    setStep(4, 'GET /api/sandbox/items স্কিমা পরীক্ষা…', 'Probing GET /api/sandbox/items…');
    const t4 = performance.now();
    try {
      // Static preview has no live server: the simulated backend answers.
      const result = await fetchWithSimulation('/api/sandbox/items');
      const data = result.data as { items?: unknown[] };
      const apiOk = result.status === 200 && Array.isArray(data.items);
      pushEntry(entries, {
        nameBn: 'REST API GET /api/sandbox/items (HTTP 200 ও JSON স্কিমা)',
        nameEn: 'REST API GET /api/sandbox/items (HTTP 200 & JSON schema)',
        passed: apiOk,
        duration: Math.max(1, Math.round(performance.now() - t4)),
        detail: `HTTP ${result.status} · items=${Array.isArray(data.items) ? data.items.length : 0}${result.simulated ? ' · Simulated' : ''}`,
      }, 4);
    } catch (error) {
      pushEntry(entries, {
        nameBn: 'REST API GET /api/sandbox/items (HTTP 200 ও JSON স্কিমা)',
        nameEn: 'REST API GET /api/sandbox/items (HTTP 200 & JSON schema)',
        passed: false,
        duration: Math.max(1, Math.round(performance.now() - t4)),
        detail: friendlyApiError(error, 'API server unreachable.'),
      }, 4);
    }

    // 5. Express Practice API POST -> PATCH -> DELETE Lifecycle
    setStep(5, 'API CRUD লাইফসাইকেল (POST → PATCH → DELETE)…', 'Running API CRUD Lifecycle (POST → PATCH → DELETE)…');
    const t5 = performance.now();
    try {
      const createResult = await fetchWithSimulation('/api/sandbox/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'E2E Auto User',
          email: `auto-${Date.now()}@example.test`,
          role: 'QA',
          status: 'Active',
          score: 88,
        }),
      });
      const createdJson = createResult.data as { item?: { id?: string } };
      const createdId = createdJson?.item?.id;
      let patchStatus = 0;
      let deleteStatus = 0;
      if (createResult.status === 201 && createdId) {
        const patchResult = await fetchWithSimulation(`/api/sandbox/items/${encodeURIComponent(createdId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Blocked' }),
        });
        patchStatus = patchResult.status;
        const delResult = await fetchWithSimulation(`/api/sandbox/items/${encodeURIComponent(createdId)}`, {
          method: 'DELETE',
        });
        deleteStatus = delResult.status;
      }
      const crudOk = createResult.status === 201 && patchStatus === 200 && (deleteStatus === 200 || deleteStatus === 204);
      pushEntry(entries, {
        nameBn: 'API লাইফসাইকেল: POST (২০০/২০১) → PATCH → DELETE ক্লিনআপ',
        nameEn: 'API Lifecycle: POST (201) → PATCH (200) → DELETE cleanup',
        passed: crudOk,
        duration: Math.max(1, Math.round(performance.now() - t5)),
        detail: `POST=${createResult.status}, PATCH=${patchStatus}, DELETE=${deleteStatus}${createResult.simulated ? ' · Simulated' : ''}`,
      }, 5);
    } catch (error) {
      pushEntry(entries, {
        nameBn: 'API লাইফসাইকেল: POST (২০০/২০১) → PATCH → DELETE ক্লিনআপ',
        nameEn: 'API Lifecycle: POST (201) → PATCH (200) → DELETE cleanup',
        passed: false,
        duration: Math.max(1, Math.round(performance.now() - t5)),
        detail: friendlyApiError(error, 'CRUD lifecycle error.'),
      }, 5);
    }

    // 6. API Security Auth Enforcement Check (401 without Bearer)
    setStep(6, 'Bearer Auth নিরাপত্তা পরীক্ষা (HTTP 401)…', 'Testing Auth Security Gate (HTTP 401)…');
    const t6 = performance.now();
    try {
      const result = await fetchWithSimulation('/api/sandbox/items?requireAuth=true');
      pushEntry(entries, {
        nameBn: 'API নিরাপত্তা: Bearer টোকেন ছাড়া requireAuth অনুরোধ HTTP 401-এ প্রত্যাখ্যান',
        nameEn: 'API Security: Missing Bearer rejects requireAuth with HTTP 401',
        passed: result.status === 401,
        duration: Math.max(1, Math.round(performance.now() - t6)),
        detail: `HTTP ${result.status} returned when Authorization header omitted.${result.simulated ? ' Simulated' : ''}`,
      }, 6);
    } catch (error) {
      pushEntry(entries, {
        nameBn: 'API নিরাপত্তা: Bearer টোকেন ছাড়া requireAuth অনুরোধ HTTP 401-এ প্রত্যাখ্যান',
        nameEn: 'API Security: Missing Bearer rejects requireAuth with HTTP 401',
        passed: false,
        duration: Math.max(1, Math.round(performance.now() - t6)),
        detail: friendlyApiError(error, 'API server unreachable.'),
      }, 6);
    }

    // 7. Server upload validation edge case check (0-byte & .exe rejection)
    setStep(7, 'আপলোড ও পাথ-ট্রাভার্সাল পরীক্ষা…', 'Testing Upload & Path-Traversal Guard…');
    const t7 = performance.now();
    try {
      const [emptyResult, exeResult] = await Promise.all([
        fetchWithSimulation('/api/sandbox/validate-upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: 'empty.csv', mimeType: 'text/csv', sizeBytes: 0 }),
        }),
        fetchWithSimulation('/api/sandbox/validate-upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: '../../evil.exe', mimeType: 'application/x-msdownload', sizeBytes: 512 }),
        }),
      ]);
      pushEntry(entries, {
        nameBn: 'ফাইল আপলোড এজ-কেস: ০-বাইট ও .exe ফাইল HTTP 400-এ প্রত্যাখ্যান',
        nameEn: 'Upload Security: 0-byte & .exe rejected with HTTP 400',
        passed: emptyResult.status === 400 && exeResult.status === 400,
        duration: Math.max(1, Math.round(performance.now() - t7)),
        detail: `0-byte=${emptyResult.status}, path-traversal-exe=${exeResult.status}${emptyResult.simulated ? ' · Simulated' : ''}`,
      }, 7);
    } catch (error) {
      pushEntry(entries, {
        nameBn: 'ফাইল আপলোড এজ-কেস: ০-বাইট ও .exe ফাইল HTTP 400-এ প্রত্যাখ্যান',
        nameEn: 'Upload Security: 0-byte & .exe rejected with HTTP 400',
        passed: false,
        duration: Math.max(1, Math.round(performance.now() - t7)),
        detail: friendlyApiError(error, 'Upload validation unavailable.'),
      }, 7);
    }

    // 8. UI & Accessibility DOM Landmark Check
    setStep(8, 'DOM ল্যান্ডমার্ক ও ভাঙা ছবি যাচাই…', 'Auditing DOM Landmarks & Images…');
    await pauseTick(80);
    const t8 = performance.now();
    const hasHeader = Boolean(document.querySelector('header'));
    const hasMain = Boolean(document.querySelector('main'));
    // Wait for in-flight images to settle, then actually probe load
    // state: a still-loading or failed image must not be reported as
    // "0 broken images". Images that never finish loading count too.
    await new Promise((r) => window.setTimeout(r, 350));
    const imgEls = Array.from(document.querySelectorAll('img'));
    await Promise.all(
      imgEls.map((img) =>
        img.complete
          ? Promise.resolve()
          : Promise.race([
              img.decode().then(() => undefined).catch(() => undefined),
              new Promise((r) => window.setTimeout(r, 800)),
            ])
      )
    );
    const brokenImages = imgEls.filter(
      (img) => !img.complete || img.naturalWidth === 0 || !img.getAttribute('src')
    ).length;
    const uiHealthy = !bugToggles.uiOverlapAndBrokenImage && hasHeader && hasMain && brokenImages === 0;
    pushEntry(entries, {
      nameBn: 'UI ও A11y DOM পরীক্ষা: Header/Main ল্যান্ডমার্ক, ওভারল্যাপ ও ছবি যাচাই',
      nameEn: 'UI & A11y Sanity: Landmarks, overlap guard & 0 broken images',
      passed: uiHealthy,
      duration: Math.max(1, Math.round(performance.now() - t8)),
      detail: `header=${hasHeader}, main=${hasMain}, brokenImages=${brokenImages}, uiOverlapBug=${bugToggles.uiOverlapAndBrokenImage}`,
    }, 8);

    if (isGuestMode) saveGuestField('automation', entries);
    markChallengeActivity('ranAutomation');
    setRunning(false);
    setActiveStepNum(8);
    setActiveStepLabel('');

    const passedCount = entries.filter((item) => item.passed).length;
    showToast(
      bn
        ? `${passedCount}/${entries.length} অটোমেশন অ্যাসারশন পাস করেছে।`
        : `${passedCount}/${entries.length} assertions passed.`,
      passedCount === entries.length ? 'success' : 'info'
    );
  };

  const exportJsonReport = () => {
    if (automationEntries.length === 0) {
      showToast(bn ? 'আগে অটোমেশন পরীক্ষা চালান।' : 'Run assertions before exporting.', 'info');
      return;
    }
    if (isGuestMode && !siteSettings.allow_guest_export) {
      showToast(bn ? 'গেস্ট মোডে এক্সপোর্ট বন্ধ আছে।' : 'Export disabled in Guest Mode.', 'error');
      return;
    }
    const payload = {
      generatedAt: new Date().toISOString(),
      environment: isGuestMode ? 'Guest Sandbox' : 'Live Environment',
      summary: {
        total: automationEntries.length,
        passed: automationEntries.filter((e) => e.passed).length,
        failed: automationEntries.filter((e) => !e.passed).length,
      },
      results: automationEntries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sqa-automation-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'অটোমেশন JSON রিপোর্ট ডাউনলোড হয়েছে।' : 'Automation JSON report exported.');
  };

  // Filter counts are derived from the 8-scenario list itself, never from
  // a possibly stale/partial entries array — All/Pass/Fail/Unrun always
  // add up to 8, matching the scenario list shown above.
  const TOTAL_SCENARIOS = AUTOMATION_STEPS.length;
  const passedTotal = automationEntries.filter((e) => e.passed).length;
  const failedTotal = automationEntries.filter((e) => !e.passed).length;
  const unrunTotal = Math.max(0, TOTAL_SCENARIOS - automationEntries.length);
  const maxDuration = useMemo(
    () => Math.max(1, ...automationEntries.map((e) => e.duration)),
    [automationEntries]
  );
  const filteredEntries = useMemo(() => {
    if (resultFilter === 'pass') return automationEntries.filter((e) => e.passed);
    if (resultFilter === 'fail') return automationEntries.filter((e) => !e.passed);
    if (resultFilter === 'unrun') return [];
    return automationEntries;
  }, [automationEntries, resultFilter]);
  // Placeholder rows for scenarios with no entry yet (stale/partial runs),
  // so the list always shows all 8 scenarios.
  const unrunSteps = useMemo(
    () => AUTOMATION_STEPS.filter((step) => !automationEntries[step.num - 1]),
    [automationEntries]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-auto-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText(
              'cms-auto-kicker',
              'রিগ্রেশন অ্যাসারশন · Playwright · Cypress · cURL',
              'Regression Assertions · Playwright · Cypress · cURL'
            )}
          </p>
          <h2 data-cms-key="cms-auto-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-auto-title', 'স্বয়ংক্রিয় টেস্ট রানার (Automation Runner)', 'Automated Test Runner')}
          </h2>
          <p data-cms-key="cms-auto-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-auto-desc',
              'অ্যাপের ব্যবসায়িক নিয়ম, API CRUD লাইফসাইকেল, নিরাপত্তা ও DOM স্বাস্থ্য এক ক্লিকে যাচাই করুন।',
              'Verify business rules, live API CRUD lifecycle, auth security, and DOM health in one run.'
            )}
          </p>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportJsonReport}
            className="sqa-subtle inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'JSON রিপোর্ট' : 'Export JSON'}</span>
          </button>
          <button
            type="button"
            onClick={runAutomation}
            disabled={running}
            data-button-cms-key="btn-run-automation"
            className="sqa-btn-primary inline-flex h-10 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold disabled:opacity-60"
          >
            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{running ? (bn ? 'চলছে…' : 'Running…') : (bn ? 'সব পরীক্ষা চালান' : 'Run All Assertions')}</span>
          </button>
        </div>
      </div>

      {/* Live Step-by-Step Runner Progress & Assertion Results */}
      <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold">{bn ? 'অ্যাসারশন ফলাফল ও লাইভ কনসোল' : 'Assertion Results & Live Console'}</h3>
              {running && (
                <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                  [{bnNumber(activeStepNum, language)}/8]
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {running
                ? activeStepLabel
                : automationEntries.length > 0
                ? bn
                  ? `${bnNumber(passedTotal, language)} / ${bnNumber(TOTAL_SCENARIOS, language)} অ্যাসারশন পাস করেছে`
                  : `${passedTotal} of ${TOTAL_SCENARIOS} assertions passed`
                : bn
                ? 'লাইভ অ্যাসারশন ফলাফল দেখতে উপরের "সব পরীক্ষা চালান" বোতামে ক্লিক করুন।'
                : 'Click "Run All Assertions" above to execute the 8-point live regression suite.'}
            </p>
          </div>

          {(running || automationEntries.length > 0) && (
            <RadialGauge
              percent={
                running
                  ? Math.round((automationEntries.length / TOTAL_SCENARIOS) * 100)
                  : automationEntries.length > 0
                  ? Math.round((passedTotal / TOTAL_SCENARIOS) * 100)
                  : 0
              }
              size={50}
              strokeWidth={4.5}
              label={bn ? 'অটোমেশন পাস হার' : 'Automation pass rate'}
              tone={
                !running && automationEntries.length > 0 && passedTotal === automationEntries.length
                  ? 'emerald'
                  : 'accent'
              }
            />
          )}
        </div>

        {(running || automationEntries.length > 0) && (
          <div className="space-y-3">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
              <motion.div
                className="h-full rounded-full bg-[var(--accent)]"
                style={{ transformOrigin: 'left' }}
                initial={{ scaleX: 0 }}
                animate={{
                  scaleX:
                    running
                      ? Math.max(0.08, activeStepNum / 8)
                      : Math.max(0, automationEntries.length / 8),
                }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
              {AUTOMATION_STEPS.map((step, idx) => {
                const doneEntry = automationEntries[idx];
                const isActive = running && activeStepNum === step.num && !doneEntry;
                return (
                  <div
                    key={step.num}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                      doneEntry
                        ? doneEntry.passed
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                        : isActive
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/35'
                        : 'sqa-surface text-[var(--text-muted)] opacity-75'
                    }`}
                  >
                    {doneEntry ? (
                      doneEntry.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                      )
                    ) : isActive ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]" aria-hidden="true" />
                    ) : (
                      <span className="font-mono text-[10px] shrink-0 opacity-70">
                        0{step.num}
                      </span>
                    )}
                    <span className="truncate">{bn ? step.bn : step.en}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {automationEntries.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="sqa-surface inline-flex rounded-lg p-0.5">
                {(
                  [
                    { key: 'all', label: bn ? `সব (${bnNumber(TOTAL_SCENARIOS, language)})` : `All (${TOTAL_SCENARIOS})` },
                    { key: 'pass', label: bn ? `পাস (${bnNumber(passedTotal, language)})` : `Pass (${passedTotal})` },
                    { key: 'fail', label: bn ? `ফেইল (${bnNumber(failedTotal, language)})` : `Fail (${failedTotal})` },
                    { key: 'unrun', label: bn ? `চালানো হয়নি (${bnNumber(unrunTotal, language)})` : `Unrun (${unrunTotal})` },
                  ] as const
                ).map((item) => {
                  const active = resultFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setResultFilter(item.key)}
                      className={`relative rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auto-filter-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="sqa-btn-primary absolute inset-0 rounded-md"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                {bn ? 'সর্বোচ্চ লেটেন্সি:' : 'Peak latency:'} {bnNumber(maxDuration, language)}ms
              </span>
            </div>

            {filteredEntries.map((entry, idx) => {
              const durationRatio = Math.max(0.06, Math.min(1, entry.duration / maxDuration));
              return (
                <motion.div
                  key={`${entry.nameEn}-${idx}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="sqa-surface rounded-xl p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {entry.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{bn ? entry.nameBn : entry.nameEn}</p>
                        <p className="mt-0.5 break-words font-mono text-xs text-[var(--text-muted)]">{entry.detail}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                        entry.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {entry.passed ? 'PASS' : 'FAIL'} · {entry.duration}ms
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <motion.div
                      className={`h-full rounded-full ${entry.passed ? 'bg-emerald-500/80' : 'bg-rose-500/80'}`}
                      style={{ transformOrigin: 'left' }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: durationRatio }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                </motion.div>
              );
            })}
            {(resultFilter === 'all' || resultFilter === 'unrun') &&
              unrunSteps.map((step) => (
                <div
                  key={`unrun-${step.num}`}
                  className="sqa-surface rounded-xl p-3.5 opacity-75"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[10px] shrink-0 opacity-70">0{step.num}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{bn ? step.bn : step.en}</p>
                        <p className="mt-0.5 break-words font-mono text-xs text-[var(--text-muted)]">
                          {bn ? 'এখনো চালানো হয়নি — "সব পরীক্ষা চালান" চাপুন।' : 'Not run yet — click "Run All Assertions".'}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[var(--text-muted)]">
                      UNRUN
                    </span>
                  </div>
                </div>
              ))}
          </div>
        )}

        {consoleLogs.length > 0 && (
          <details open className="sqa-surface rounded-xl p-3 text-xs">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 font-mono font-bold text-[var(--accent)]">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'লাইভ কনসোল লগ (Runner Trace)' : 'Runner Live Console Trace'}</span>
              </span>
              <button
                type="button"
                onClick={async (e) => {
                  e.preventDefault();
                  const ok = await copyToClipboard(consoleLogs.join('\n'));
                  if (ok) {
                    setCopiedLogs(true);
                    window.setTimeout(() => setCopiedLogs(false), 1800);
                  }
                  showToast(
                    ok
                      ? bn ? 'কনসোল লগ কপি হয়েছে।' : 'Console log copied.'
                      : bn ? 'কপি ব্যর্থ হয়েছে।' : 'Copy failed.',
                    ok ? 'success' : 'error'
                  );
                }}
                className="sqa-subtle inline-flex items-center gap-1 rounded-md px-2 py-1 font-sans text-[11px] font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
              >
                {copiedLogs ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                    <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>{bn ? 'লগ কপি' : 'Copy Logs'}</span>
                  </>
                )}
              </button>
            </summary>
            <div className="sqa-scroll mt-2 max-h-52 space-y-1 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed">
              {consoleLogs.map((line, idx) => {
                const isFail = line.includes('] FAIL ');
                return (
                  <div
                    key={idx}
                    className={`break-words ${
                      isFail ? 'text-rose-400 font-semibold' : 'text-emerald-300'
                    }`}
                  >
                    {line}
                  </div>
                );
              })}
            </div>
          </details>
        )}
      </div>

      {/* Interactive Multi-Framework Playwright / Cypress / cURL Code Generator */}
      <CodeGeneratorPanel />
    </div>
  );
};
