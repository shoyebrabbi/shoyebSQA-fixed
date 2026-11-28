import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  GitBranch,
  Layers,
  Plus,
  RotateCcw,
  TableProperties,
  XCircle,
} from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { bnNumber } from '../../lib/formatters';

interface DecisionRuleRow {
  id: string;
  ageValid: boolean;
  emailUnique: boolean;
  qtyValid: boolean;
  couponSave20: boolean;
  expectedOutcomeBn: string;
  expectedOutcomeEn: string;
  reqId: string;
}

const CANONICAL_DECISION_RULES: DecisionRuleRow[] = [
  {
    id: 'DT-01',
    ageValid: true,
    emailUnique: true,
    qtyValid: true,
    couponSave20: true,
    expectedOutcomeBn: 'নিবন্ধন সফল + অর্ডার গৃহীত (২০% ছাড় + ১০% কর)',
    expectedOutcomeEn: 'User created + Order saved (20% discount + 10% tax)',
    reqId: 'REQ-02',
  },
  {
    id: 'DT-02',
    ageValid: true,
    emailUnique: true,
    qtyValid: true,
    couponSave20: false,
    expectedOutcomeBn: 'নিবন্ধন সফল + সাধারণ মূল্যে অর্ডার (+ ১০% কর)',
    expectedOutcomeEn: 'User created + Standard order saved (+ 10% tax)',
    reqId: 'REQ-02',
  },
  {
    id: 'DT-03',
    ageValid: false,
    emailUnique: true,
    qtyValid: true,
    couponSave20: false,
    expectedOutcomeBn: 'নিবন্ধন প্রত্যাখ্যাত (বয়স ১৮–৬০ সীমা লঙ্ঘন)',
    expectedOutcomeEn: 'Registration blocked (Age outside 18–60 BVA)',
    reqId: 'REQ-01',
  },
  {
    id: 'DT-04',
    ageValid: true,
    emailUnique: false,
    qtyValid: true,
    couponSave20: true,
    expectedOutcomeBn: 'ডুপ্লিকেট ইমেইল ব্লক (PostgreSQL UNIQUE 23505)',
    expectedOutcomeEn: 'Duplicate email blocked (PostgreSQL UNIQUE 23505)',
    reqId: 'REQ-01',
  },
  {
    id: 'DT-05',
    ageValid: true,
    emailUnique: true,
    qtyValid: false,
    couponSave20: true,
    expectedOutcomeBn: 'অর্ডার প্রত্যাখ্যাত (পরিমাণ ≥ ১ আবশ্যক)',
    expectedOutcomeEn: 'Order rejected (Quantity must be >= 1)',
    reqId: 'REQ-02',
  },
  {
    id: 'DT-06',
    ageValid: false,
    emailUnique: false,
    qtyValid: false,
    couponSave20: false,
    expectedOutcomeBn: 'প্রথম ধাপেই নিবন্ধন ও অর্ডার উভয়ই প্রত্যাখ্যাত',
    expectedOutcomeEn: 'Both Registration and Order rejected cleanly',
    reqId: 'REQ-01',
  },
];

type StateMachineKey = 'order' | 'bug';

interface StateTransitionLog {
  id: string;
  machine: StateMachineKey;
  from: string;
  to: string;
  allowed: boolean;
  noteBn: string;
  noteEn: string;
  at: string;
}

const ORDER_STATES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const;
const ORDER_ALLOWED: Record<string, string[]> = {
  Pending: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

const BUG_STATES = ['Open', 'In Progress', 'Fixed', 'Closed'] as const;
const BUG_ALLOWED: Record<string, string[]> = {
  Open: ['In Progress'],
  'In Progress': ['Fixed', 'Open'],
  Fixed: ['Closed', 'Open'],
  Closed: ['Open'],
};

export const TestDesignStudio: React.FC = () => {
  const { language, bugToggles, addCustomTestCases, logBugShortcut, showToast } = useSqa();
  const bn = language === 'bn';

  // Interactive Decision Evaluator state
  const [condAgeValid, setCondAgeValid] = useState(false);
  const [condEmailUnique, setCondEmailUnique] = useState(true);
  const [condQtyValid, setCondQtyValid] = useState(true);
  const [condCoupon, setCondCoupon] = useState(true);

  // State Transition Lab state
  const [machine, setMachine] = useState<StateMachineKey>('order');
  const [orderState, setOrderState] = useState<string>('Pending');
  const [bugState, setBugState] = useState<string>('Open');
  const [testedPairs, setTestedPairs] = useState<string[]>([]);
  const [transitionLogs, setTransitionLogs] = useState<StateTransitionLog[]>([]);

  const decisionEvaluation = useMemo(() => {
    const regShouldPass = condAgeValid && condEmailUnique;
    const orderShouldPass = regShouldPass && condQtyValid;
    const appRegPass = (condAgeValid || bugToggles.age17Bypass) && condEmailUnique;
    const appOrderPass = appRegPass && (condQtyValid || bugToggles.negativeQuantity);
    const hasMismatch = regShouldPass !== appRegPass || orderShouldPass !== appOrderPass;

    let mismatchReasonBn = '';
    let mismatchReasonEn = '';
    if (!condAgeValid && bugToggles.age17Bypass) {
      mismatchReasonBn = 'সক্রিয় age17Bypass বাগের কারণে অবৈধ বয়স (যেমন ১৭) সিস্টেম গ্রহণ করছে!';
      mismatchReasonEn = 'Active age17Bypass bug causes invalid age (e.g. 17) to bypass validation!';
    } else if (!condQtyValid && bugToggles.negativeQuantity && regShouldPass) {
      mismatchReasonBn = 'সক্রিয় negativeQuantity বাগের কারণে শূন্য/ঋণাত্মক পরিমাণ সিস্টেম গ্রহণ করছে!';
      mismatchReasonEn = 'Active negativeQuantity bug permits quantity <= 0 in checkout!';
    }

    return {
      regShouldPass,
      orderShouldPass,
      appRegPass,
      appOrderPass,
      hasMismatch,
      mismatchReasonBn,
      mismatchReasonEn,
    };
  }, [condAgeValid, condEmailUnique, condQtyValid, bugToggles.age17Bypass, bugToggles.negativeQuantity]);

  const matchedRuleId = useMemo(() => {
    return (
      CANONICAL_DECISION_RULES.find(
        (r) =>
          r.ageValid === condAgeValid &&
          r.emailUnique === condEmailUnique &&
          r.qtyValid === condQtyValid &&
          r.couponSave20 === condCoupon
      )?.id ?? null
    );
  }, [condAgeValid, condEmailUnique, condQtyValid, condCoupon]);

  const exportDecisionCasesToSuite = () => {
    const created = addCustomTestCases(
      CANONICAL_DECISION_RULES.map((r) => ({
        reqId: r.reqId,
        title: `[Decision Table ${r.id}] ${bn ? r.expectedOutcomeBn : r.expectedOutcomeEn}`,
        priority: !r.ageValid || !r.qtyValid || !r.emailUnique ? 'High' : 'Medium',
        precondition: `AgeValid=${r.ageValid}, UniqueEmail=${r.emailUnique}, QtyValid=${r.qtyValid}, SAVE20=${r.couponSave20}`,
        steps: `Set inputs matching ${r.id} decision conditions and submit form.`,
        expected: bn ? r.expectedOutcomeBn : r.expectedOutcomeEn,
      }))
    );
    showToast(
      bn
        ? `${bnNumber(created.length, language)}টি Decision Table টেস্ট কেস স্যুটে যোগ হয়েছে।`
        : `Added ${created.length} Decision Table test cases to Module 04.`
    );
  };

  const activeStates = machine === 'order' ? ORDER_STATES : BUG_STATES;
  const allowedMap = machine === 'order' ? ORDER_ALLOWED : BUG_ALLOWED;
  const currentState = machine === 'order' ? orderState : bugState;

  const validPairsCount = useMemo(() => {
    const mMap = machine === 'order' ? ORDER_ALLOWED : BUG_ALLOWED;
    return Object.values(mMap).reduce((sum, arr) => sum + arr.length, 0);
  }, [machine]);

  const testedValidForMachine = useMemo(() => {
    const mMap = machine === 'order' ? ORDER_ALLOWED : BUG_ALLOWED;
    return testedPairs.filter((key) => {
      if (!key.startsWith(`${machine}:`)) return false;
      const [, from, to] = key.split(':');
      return (mMap[from] ?? []).includes(to);
    }).length;
  }, [machine, testedPairs]);

  const transitionCoveragePct =
    validPairsCount > 0 ? Math.min(100, Math.round((testedValidForMachine / validPairsCount) * 100)) : 0;

  const attemptTransition = (targetState: string) => {
    if (targetState === currentState) return;
    const allowed = (allowedMap[currentState] ?? []).includes(targetState);
    const pairKey = `${machine}:${currentState}:${targetState}`;
    setTestedPairs((prev) => (prev.includes(pairKey) ? prev : [...prev, pairKey]));

    const logItem: StateTransitionLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      machine,
      from: currentState,
      to: targetState,
      allowed,
      noteBn: allowed
        ? `বৈধ রূপান্তর অনুমোদিত হয়েছে: ${currentState} → ${targetState}`
        : `অবৈধ স্টেট জাম্প সঠিকভাবে প্রত্যাখ্যাত হয়েছে: ${currentState} ↛ ${targetState}`,
      noteEn: allowed
        ? `Valid transition executed: ${currentState} → ${targetState}`
        : `Invalid state jump properly blocked: ${currentState} ↛ ${targetState}`,
      at: new Date().toLocaleTimeString(),
    };
    setTransitionLogs((prev) => [logItem, ...prev.slice(0, 11)]);

    if (allowed) {
      if (machine === 'order') setOrderState(targetState);
      else setBugState(targetState);
      showToast(bn ? `${currentState} → ${targetState} রূপান্তর সম্পন্ন` : `Transitioned: ${currentState} → ${targetState}`);
    } else {
      showToast(
        bn
          ? `অবৈধ রূপান্তর ব্লক হয়েছে (${currentState} → ${targetState})`
          : `Invalid transition blocked (${currentState} → ${targetState})`,
        'info'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* A. Decision Table & Equivalence Partitioning Studio */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <TableProperties className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {bn
                  ? 'ডিসিশন টেবিল ও ইকুইভ্যালেন্স পার্টিশনিং স্টুডিও (Decision Table & EP)'
                  : 'Decision Table & Equivalence Partitioning Studio'}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'একাধিক শর্ত একসাথে পরিবর্তন করে সিস্টেমের প্রত্যাশিত আচরণ বনাম সক্রিয় বাগ টগলের পার্থক্য পরীক্ষা করুন।'
                : 'Combine Age, Email, Quantity & Coupon conditions to evaluate business rules and spot active bug-toggle mismatches.'}
            </p>
          </div>

          <button
            type="button"
            onClick={exportDecisionCasesToSuite}
            className="sqa-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bn ? 'সব নিয়ম স্যুটে যোগ করুন' : 'Add All Rules to Suite'}</span>
          </button>
        </div>

        {/* Interactive Condition Toggles */}
        <div className="grid gap-4 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="sqa-surface min-w-0 rounded-xl p-4 space-y-3">
            <p className="text-xs font-bold text-[var(--text-muted)]">
              {bn ? 'শর্তাবলি নির্ধারণ করুন (Conditions)' : 'Interactive Condition Matrix'}
            </p>
            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              {[
                {
                  label: bn ? 'বয়স বৈধ (১৮–৬০)' : 'Age Valid (18–60)',
                  value: condAgeValid,
                  toggle: () => setCondAgeValid((v) => !v),
                },
                {
                  label: bn ? 'ইমেইল ইউনিক' : 'Email Unique',
                  value: condEmailUnique,
                  toggle: () => setCondEmailUnique((v) => !v),
                },
                {
                  label: bn ? 'অর্ডার পরিমাণ ≥ ১' : 'Order Qty ≥ 1',
                  value: condQtyValid,
                  toggle: () => setCondQtyValid((v) => !v),
                },
                {
                  label: bn ? 'কুপন SAVE20' : 'Coupon SAVE20',
                  value: condCoupon,
                  toggle: () => setCondCoupon((v) => !v),
                },
              ].map((cond) => (
                <button
                  key={cond.label}
                  type="button"
                  role="switch"
                  aria-checked={cond.value}
                  onClick={cond.toggle}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left font-medium transition ${
                    cond.value
                      ? 'border-emerald-500/45 bg-emerald-500/10 text-[var(--text-primary)]'
                      : 'border-rose-500/35 bg-rose-500/5 text-[var(--text-muted)]'
                  }`}
                >
                  <span className="truncate">{cond.label}</span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      cond.value
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {cond.value ? 'TRUE' : 'FALSE'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="sqa-surface min-w-0 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2 text-xs">
              <p className="font-bold text-[var(--text-muted)]">
                {bn ? 'মূল্যায়নকৃত ফলাফল (Expected vs Actual App)' : 'Evaluated Outcome (Expected vs Actual)'}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-2">
                <span>{bn ? 'স্পেক অনুযায়ী প্রত্যাশিত:' : 'Spec Expected:'}</span>
                <span className="font-mono font-bold text-[var(--accent)]">
                  {decisionEvaluation.orderShouldPass
                    ? condCoupon
                      ? bn ? 'সফল (২০% ছাড় + কর)' : 'PASS (20% off + tax)'
                      : bn ? 'সফল (সাধারণ মূল্য)' : 'PASS (Standard)'
                    : decisionEvaluation.regShouldPass
                    ? bn ? 'অর্ডার ব্লক (পরিমাণ)' : 'BLOCK ORDER'
                    : bn ? 'নিবন্ধন ব্লক' : 'BLOCK REGISTRATION'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-2">
                <span>{bn ? 'বর্তমান অ্যাপ আচরণ:' : 'Current App Behavior:'}</span>
                <span
                  className={`inline-flex items-center gap-1 font-mono font-bold ${
                    decisionEvaluation.hasMismatch
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {decisionEvaluation.hasMismatch ? (
                    <>
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'অমিল (DEFECT)' : 'MISMATCH (DEFECT)'}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'সামঞ্জস্যপূর্ণ (PASS)' : 'ALIGNED (PASS)'}</span>
                    </>
                  )}
                </span>
              </div>
              {decisionEvaluation.hasMismatch && (
                <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                  {bn ? decisionEvaluation.mismatchReasonBn : decisionEvaluation.mismatchReasonEn}
                </p>
              )}
            </div>

            {decisionEvaluation.hasMismatch && (
              <button
                type="button"
                onClick={() =>
                  logBugShortcut({
                    requirementId: !condAgeValid ? 'REQ-01' : 'REQ-02',
                    module: !condAgeValid ? 'Registration' : 'Orders',
                    title: bn
                      ? 'ডিসিশন টেবিল অসংগতি: অবৈধ শর্ত সিস্টেম গ্রহণ করছে'
                      : 'Decision table mismatch: invalid boundary accepted by app',
                    severity: 'Major',
                    steps: `Evaluate Decision Matrix: AgeValid=${condAgeValid}, UniqueEmail=${condEmailUnique}, QtyValid=${condQtyValid}`,
                    expected: bn ? 'অবৈধ ইনপুট প্রত্যাখ্যাত হবে।' : 'Invalid combination should be rejected.',
                    actual: bn ? decisionEvaluation.mismatchReasonBn : decisionEvaluation.mismatchReasonEn,
                  })
                }
                className="sqa-subtle inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'এই অসংগতি বাগ হিসেবে লগ করুন' : 'Log Decision Defect'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Canonical 6-Rule Decision Table */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span className="font-semibold">
              {bn ? 'ক্যাননিক্যাল ৬-রুল ডিসিশন টেবিল' : 'Canonical 6-Rule Decision Table'}
            </span>
            <span className="font-mono">
              {matchedRuleId
                ? bn
                  ? `সক্রিয় ম্যাচিং রুল: ${matchedRuleId}`
                  : `Matching Rule: ${matchedRuleId}`
                : bn
                ? 'কাস্টম কন্ডিশন কম্বিনেশন'
                : 'Custom Condition Combination'}
            </span>
          </div>
          <div className="sqa-scroll max-h-[340px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Rule</th>
                  <th className="px-3 py-2.5 font-semibold">{bn ? 'বয়স (18–60)' : 'Age 18–60'}</th>
                  <th className="px-3 py-2.5 font-semibold">{bn ? 'ইউনিক ইমেইল' : 'Unique Email'}</th>
                  <th className="px-3 py-2.5 font-semibold">{bn ? 'পরিমাণ ≥ 1' : 'Qty ≥ 1'}</th>
                  <th className="px-3 py-2.5 font-semibold">SAVE20</th>
                  <th className="px-3 py-2.5 font-semibold">{bn ? 'প্রত্যাশিত ফল (Action)' : 'Expected Outcome'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {CANONICAL_DECISION_RULES.map((rule) => {
                  const isMatched = matchedRuleId === rule.id;
                  const renderBool = (val: boolean) => (
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono text-[11px] font-bold ${
                        val
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {val ? 'T' : 'F'}
                    </span>
                  );
                  return (
                    <tr
                      key={rule.id}
                      onClick={() => {
                        setCondAgeValid(rule.ageValid);
                        setCondEmailUnique(rule.emailUnique);
                        setCondQtyValid(rule.qtyValid);
                        setCondCoupon(rule.couponSave20);
                      }}
                      title={bn ? 'এই রুলটি প্রয়োগ করতে ক্লিক করুন' : 'Click to load this rule conditions'}
                      className={`cursor-pointer transition-colors ${
                        isMatched
                          ? 'bg-[var(--accent-soft)]/70 ring-1 ring-inset ring-[var(--accent)]/40'
                          : 'hover:bg-[var(--bg-subtle)]/60'
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-[var(--accent)]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{rule.id}</span>
                          {isMatched && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-sans font-bold uppercase text-emerald-700 dark:text-emerald-300">
                              {bn ? 'ম্যাচ' : 'MATCH'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">{renderBool(rule.ageValid)}</td>
                      <td className="px-3 py-2.5">{renderBool(rule.emailUnique)}</td>
                      <td className="px-3 py-2.5">{renderBool(rule.qtyValid)}</td>
                      <td className="px-3 py-2.5">{renderBool(rule.couponSave20)}</td>
                      <td className="px-3 py-2.5 font-medium">{bn ? rule.expectedOutcomeBn : rule.expectedOutcomeEn}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* B. Interactive State Transition Testing Lab */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {bn
                  ? 'স্টেট ট্রানজিশন টেস্টিং ল্যাব (State Transition Lab)'
                  : 'State Transition Testing Lab'}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'অর্ডার ও বাগের বিভিন্ন অবস্থায় ক্লিক করে বৈধ এবং অবৈধ স্টেট পরিবর্তন (State Jump) পরীক্ষা করুন।'
                : 'Click target states to test valid lifecycle paths and verify invalid state jumps are rejected.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="sqa-surface inline-flex rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setMachine('order')}
                className={`relative rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  machine === 'order' ? 'text-white' : 'text-[var(--text-muted)]'
                }`}
              >
                {machine === 'order' && (
                  <motion.span
                    layoutId="design-machine-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="sqa-btn-primary absolute inset-0 rounded-md"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{bn ? 'অর্ডার লাইফসাইকেল' : 'Order States'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMachine('bug')}
                className={`relative rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  machine === 'bug' ? 'text-white' : 'text-[var(--text-muted)]'
                }`}
              >
                {machine === 'bug' && (
                  <motion.span
                    layoutId="design-machine-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="sqa-btn-primary absolute inset-0 rounded-md"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{bn ? 'বাগ লাইফসাইকেল' : 'Bug States'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                if (machine === 'order') setOrderState('Pending');
                else setBugState('Open');
              }}
              aria-label={bn ? 'স্টেট রিসেট' : 'Reset state'}
              className="sqa-surface inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bn ? 'রিসেট' : 'Reset'}</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 @lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="sqa-surface min-w-0 rounded-xl p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {bn ? 'বর্তমান অবস্থা (Current State):' : 'Current State:'}{' '}
                  <strong className="font-mono text-sm text-[var(--accent)]">{currentState}</strong>
                </span>
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--text-muted)] tabular-nums">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  {bn ? 'ট্রানজিশন কভারেজ:' : 'Coverage:'} {bnNumber(transitionCoveragePct, language)}% (
                  {bnNumber(testedValidForMachine, language)}/{bnNumber(validPairsCount, language)})
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <motion.div
                  className={`h-full rounded-full ${
                    transitionCoveragePct >= 100 ? 'bg-emerald-500' : 'bg-[var(--accent)]'
                  }`}
                  style={{ transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: transitionCoveragePct / 100 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>

            {/* Connected Visual State-Machine Flow Diagram */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-3">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {activeStates.map((st, idx) => {
                  const isCurrent = st === currentState;
                  const isValidTarget = (allowedMap[currentState] ?? []).includes(st);
                  const isLast = idx === activeStates.length - 1;
                  const isBranchNode = machine === 'order' && st === 'Cancelled';
                  return (
                    <React.Fragment key={st}>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => attemptTransition(st)}
                        className={`group relative flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left text-xs transition ${
                          isCurrent
                            ? 'ring-2 ring-[var(--accent)]/40 border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] cursor-default'
                            : isValidTarget
                            ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 hover:-translate-y-0.5'
                            : 'border-rose-500/30 bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] opacity-65">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-bold">{st}</span>
                        </div>
                        <span className="font-mono text-[10px] font-semibold">
                          {isCurrent
                            ? bn ? 'সক্রিয় নোড' : 'ACTIVE'
                            : isValidTarget
                            ? bn ? 'বৈধ পথ →' : 'Valid →'
                            : bn ? 'অবৈধ জাম্প ↛' : 'Blocked ↛'}
                        </span>
                      </button>
                      {!isLast && (
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isBranchNode || (machine === 'order' && st === 'Delivered')
                              ? 'text-[var(--text-muted)]/35'
                              : 'text-[var(--accent)]/70'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
                <span className="font-semibold text-[var(--text-muted)]">
                  {bn ? `${currentState} থেকে বৈধ পথ:` : `Valid outgoing from ${currentState}:`}
                </span>
                {(allowedMap[currentState] ?? []).length > 0 ? (
                  (allowedMap[currentState] ?? []).map((target) => (
                    <span
                      key={target}
                      className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                    >
                      {currentState} → {target}
                    </span>
                  ))
                ) : (
                  <span className="font-mono text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                    {bn ? 'টার্মিনাল স্টেট (কোনো পরবর্তী ধাপ নেই)' : 'Terminal state (no outgoing transitions)'}
                  </span>
                )}
              </div>
            </div>

            <p className="text-[11px] text-[var(--text-muted)]">
              {bn
                ? 'টিপস: সবুজ নোডগুলো বৈধ পরবর্তী স্টেট; লাল-বর্ডার নোডে ক্লিক করে নেগেটিভ স্টেট-জাম্প পরীক্ষা করুন।'
                : 'Tip: Green nodes are valid transitions; click muted nodes to test negative invalid state-jump blocking.'}
            </p>
          </div>

          <div className="sqa-surface min-w-0 rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-bold text-[var(--text-muted)]">
              {bn ? 'ট্রানজিশন অডিট লগ' : 'Transition Audit Log'}
            </p>
            {transitionLogs.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                {bn
                  ? 'বাম পাশ থেকে যেকোনো স্টেট বাটনে ক্লিক করে পরীক্ষা শুরু করুন।'
                  : 'Click any target state on the left to record state-transition tests.'}
              </p>
            ) : (
              <div className="sqa-scroll max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {transitionLogs.map((log) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="sqa-subtle flex items-start justify-between gap-2 rounded-lg px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        <span className={log.allowed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                          {log.allowed ? 'ALLOW' : 'BLOCK'}
                        </span>{' '}
                        · {bn ? log.noteBn : log.noteEn}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">{log.at}</span>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
