import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Layers,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { useSqa } from '../context/SqaContext';
import {
  DEFECT_LIFECYCLE_STATES,
  INTERVIEW_QA_LIST,
  SEVERITY_PRIORITY_MATRIX,
  SQA_GLOSSARY_A_TO_Z,
  SQA_QUIZ_QUESTIONS,
  STLC_PHASES,
  TESTING_TYPES_COMPARISON,
} from '../data/sqaGuideData';
import { bnNumber } from '../lib/formatters';
import type { TabKey } from '../types/sqa';

interface SqaGuideModalProps {
  open: boolean;
  onClose: () => void;
  onJumpToModule: (tab: TabKey) => void;
}

type GuideTab = 'stlc' | 'defects' | 'glossary' | 'interview';
type InterviewCategory = 'all' | 'manual' | 'api-sql' | 'security-auto';

export const SqaGuideModal: React.FC<SqaGuideModalProps> = ({ open, onClose, onJumpToModule }) => {
  const { language, showToast } = useSqa();
  const bn = language === 'bn';

  const [activeTab, setActiveTab] = useState<GuideTab>('stlc');
  const [selectedStlcStep, setSelectedStlcStep] = useState<number>(1);
  const [glossarySearch, setGlossarySearch] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [interviewCat, setInterviewCat] = useState<InterviewCategory>('all');
  const [expandedQaId, setExpandedQaId] = useState<string | null>('iq-1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const letters = useMemo(() => {
    const set = new Set(SQA_GLOSSARY_A_TO_Z.map((g) => g.letter));
    return Array.from(set).sort();
  }, []);

  const filteredGlossary = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    return SQA_GLOSSARY_A_TO_Z.filter((item) => {
      if (selectedLetter !== 'ALL' && item.letter !== selectedLetter) return false;
      if (!q) return true;
      return (
        item.termEn.toLowerCase().includes(q) ||
        item.termBn.toLowerCase().includes(q) ||
        item.defEn.toLowerCase().includes(q) ||
        item.defBn.toLowerCase().includes(q)
      );
    });
  }, [glossarySearch, selectedLetter]);

  const filteredInterviewQa = useMemo(() => {
    if (interviewCat === 'all') return INTERVIEW_QA_LIST;
    return INTERVIEW_QA_LIST.filter((item) => item.category === interviewCat);
  }, [interviewCat]);

  const activeStlcPhase = STLC_PHASES.find((p) => p.step === selectedStlcStep) ?? STLC_PHASES[0];

  const quizScore = useMemo(() => {
    return SQA_QUIZ_QUESTIONS.reduce((sum, q) => (quizAnswers[q.id] === q.correctIndex ? sum + 1 : sum), 0);
  }, [quizAnswers]);

  const answeredCount = Object.keys(quizAnswers).length;

  const handleCopyAnswer = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast(bn ? 'উত্তর কপি হয়েছে।' : 'Answer copied to clipboard.');
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      showToast(bn ? 'কপি করা যায়নি।' : 'Could not copy text.', 'error');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sqa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 sm:p-5 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="sqa-instrument-deck flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl shadow-2xl"
          >
            {/* Top Modal Header */}
            <div className="flex items-start justify-between gap-2.5 border-b border-[var(--border-subtle)] px-3.5 py-3 sm:items-center sm:px-5 sm:py-4">
              <div className="flex items-start gap-2.5 min-w-0 sm:items-center">
                <BookOpen className="sqa-ui-icon mt-0.5 h-5 w-5 shrink-0 sm:mt-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 id="sqa-guide-title" className="break-words text-sm font-extrabold leading-snug sm:text-lg">
                    {bn ? 'SQA A–Z থিওরি, পরিভাষা ও ইন্টারভিউ গাইড' : 'SQA A–Z Theory, Glossary & Interview Guide'}
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)] sm:text-xs">
                    {bn
                      ? 'STLC ধাপ · বাগ ম্যাট্রিক্স · A থেকে Z পরিভাষা · ইন্টারভিউ প্রশ্নোত্তর ও কুইজ'
                      : 'STLC Phases · Severity Matrix · A–Z Glossary · Interview Q&A & Self-Quiz'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={bn ? 'গাইড বন্ধ করুন' : 'Close guide'}
                className="sqa-subtle inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Section Segmented Navigation */}
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-3.5 py-2 sm:px-5 sm:py-2.5">
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { key: 'stlc', icon: Layers, bn: '১. STLC ও টেস্টিং ধরন', en: '1. STLC & Testing Types' },
                    { key: 'defects', icon: ShieldAlert, bn: '২. বাগ লাইফসাইকেল ও ম্যাট্রিক্স', en: '2. Defect & Matrix' },
                    { key: 'glossary', icon: BookOpen, bn: '৩. A–Z পরিভাষা (৩০টি)', en: '3. A–Z Glossary (30)' },
                    { key: 'interview', icon: HelpCircle, bn: '৪. ইন্টারভিউ ও কুইজ', en: '4. Interview & Quiz' },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition sm:px-3.5 ${
                        active
                          ? 'text-[var(--btn-primary-text)]'
                          : 'sqa-surface text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="guide-section-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="sqa-btn-primary absolute inset-0 rounded-lg shadow-xs"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? tab.bn : tab.en}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-5 sm:space-y-6">
          {/* TAB 1: STLC & TESTING TYPES */}
          {activeTab === 'stlc' && (
            <div className="space-y-5 sm:space-y-6">
              <div>
                <h3 className="text-sm font-bold">
                  {bn ? 'STLC (Software Testing Life Cycle) — ৬টি ধাপ' : 'STLC (Software Testing Life Cycle) — 6 Phases'}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {bn
                    ? 'যেকোনো ধাপে ক্লিক করে তার লক্ষ্য, Entry/Exit Criteria এবং এই অ্যাপের প্র্যাকটিস ল্যাব দেখুন।'
                    : 'Select any phase to inspect its objective, Entry/Exit criteria, and jump straight to the matching lab.'}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {STLC_PHASES.map((phase) => {
                    const selected = selectedStlcStep === phase.step;
                    return (
                      <button
                        key={phase.id}
                        type="button"
                        onClick={() => setSelectedStlcStep(phase.step)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'sqa-subtle hover:border-[var(--accent)]/50'
                        }`}
                      >
                        <p className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                          {bn ? `ধাপ ০${bnNumber(phase.step, language)}` : `Phase 0${phase.step}`}
                        </p>
                        <p className="mt-1 text-xs font-bold leading-snug">
                          {(bn ? phase.titleBn : phase.titleEn).replace(/^\d+\.\s*|[১-৬]\.\s*/, '')}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStlcPhase.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="sqa-subtle mt-4 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold">
                        {bn ? activeStlcPhase.titleBn : activeStlcPhase.titleEn}
                      </h4>
                      {activeStlcPhase.labTab && (
                        <button
                          type="button"
                          onClick={() => onJumpToModule(activeStlcPhase.labTab!)}
                          className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                        >
                          <span>{bn ? activeStlcPhase.labLabelBn : activeStlcPhase.labLabelEn}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed">
                      <strong className="text-[var(--accent)]">{bn ? 'মূল লক্ষ্য: ' : 'Objective: '}</strong>
                      {bn ? activeStlcPhase.objectiveBn : activeStlcPhase.objectiveEn}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sqa-surface rounded-lg p-3">
                        <p className="text-[11px] font-bold text-[var(--text-muted)]">Entry Criteria</p>
                        <p className="mt-1 text-xs leading-relaxed">{bn ? activeStlcPhase.entryBn : activeStlcPhase.entryEn}</p>
                      </div>
                      <div className="sqa-surface rounded-lg p-3">
                        <p className="text-[11px] font-bold text-[var(--text-muted)]">
                          {bn ? 'প্রস্তুত ডকুমেন্ট (Deliverables)' : 'Deliverables'}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed">
                          {bn ? activeStlcPhase.deliverablesBn : activeStlcPhase.deliverablesEn}
                        </p>
                      </div>
                      <div className="sqa-surface rounded-lg p-3">
                        <p className="text-[11px] font-bold text-[var(--text-muted)]">Exit Criteria</p>
                        <p className="mt-1 text-xs leading-relaxed">{bn ? activeStlcPhase.exitBn : activeStlcPhase.exitEn}</p>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Smoke vs Sanity vs Regression vs Retesting */}
              <div>
                <h3 className="text-sm font-bold">
                  {bn ? 'Smoke বনাম Sanity বনাম Regression বনাম Retesting' : 'Smoke vs Sanity vs Regression vs Retesting'}
                </h3>
                <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead className="bg-[var(--bg-subtle)]">
                      <tr>
                        <th className="px-3.5 py-2.5 font-bold">{bn ? 'ধরন' : 'Type'}</th>
                        <th className="px-3.5 py-2.5 font-bold">{bn ? 'উদ্দেশ্য' : 'Purpose'}</th>
                        <th className="px-3.5 py-2.5 font-bold">{bn ? 'কখন চালানো হয়' : 'When Run'}</th>
                        <th className="px-3.5 py-2.5 font-bold">{bn ? 'পরিধি' : 'Scope'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {TESTING_TYPES_COMPARISON.map((row) => (
                        <tr key={row.typeEn}>
                          <td className="px-3.5 py-2.5 font-bold text-[var(--accent)] whitespace-nowrap">
                            {bn ? row.typeBn : row.typeEn}
                          </td>
                          <td className="px-3.5 py-2.5 leading-relaxed">{bn ? row.goalBn : row.goalEn}</td>
                          <td className="px-3.5 py-2.5 text-[var(--text-muted)]">{bn ? row.whenBn : row.whenEn}</td>
                          <td className="px-3.5 py-2.5 text-[var(--text-muted)]">{bn ? row.scopeBn : row.scopeEn}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SDLC vs STLC & Levels */}
              <div className="grid gap-3 md:grid-cols-2">
                <div className="sqa-subtle rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-bold text-[var(--accent)]">
                    {bn ? 'টেস্টিং পিরামিড ও ৪টি স্তর (Testing Levels)' : 'Testing Pyramid & 4 Levels'}
                  </h4>
                  <ul className="space-y-1.5 text-xs leading-relaxed">
                    <li>
                      <strong>{bn ? '১. Unit Testing:' : '1. Unit Testing:'}</strong>{' '}
                      {bn ? 'একক ফাংশন বা মেথড পরীক্ষা (সাধারণত ডেভেলপার করেন)।' : 'Isolated functions & modules (Developer-owned).'}
                    </li>
                    <li>
                      <strong>{bn ? '২. Integration Testing:' : '2. Integration Testing:'}</strong>{' '}
                      {bn ? 'একাধিক মডিউল, API এবং ডেটাবেসের সংযোগ যাচাই।' : 'Interfaces across APIs, services, and database.'}
                    </li>
                    <li>
                      <strong>{bn ? '৩. System Testing:' : '3. System Testing:'}</strong>{' '}
                      {bn ? 'সম্পূর্ণ অ্যাপ্লিকেশন End-to-End কার্যকরী ও অ-কার্যকরী পরীক্ষা।' : 'End-to-end functional, security & performance validation.'}
                    </li>
                    <li>
                      <strong>{bn ? '৪. UAT (Acceptance):' : '4. UAT (Acceptance):'}</strong>{' '}
                      {bn ? 'রিলিজের আগে ক্লায়েন্ট বা আসল ব্যবহারকারীর চূড়ান্ত অনুমোদন।' : 'Real-world validation by client/users before release.'}
                    </li>
                  </ul>
                </div>

                <div className="sqa-subtle rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-bold text-[var(--accent)]">
                    {bn ? 'কার্যকরী বনাম অ-কার্যকরী পরীক্ষা' : 'Functional vs Non-Functional Testing'}
                  </h4>
                  <ul className="space-y-1.5 text-xs leading-relaxed">
                    <li>
                      <strong>{bn ? 'Functional (কী কাজ করে):' : 'Functional (What it does):'}</strong>{' '}
                      {bn ? 'ফর্ম ভ্যালিডেশন, BVA, EP, কুপন লজিক, CRUD, API স্ট্যাটাস।' : 'Validation rules, BVA, EP, business math, CRUD, API responses.'}
                    </li>
                    <li>
                      <strong>{bn ? 'Non-Functional (কেমন চলে):' : 'Non-Functional (How well it runs):'}</strong>{' '}
                      {bn ? 'লোড/পারফরম্যান্স (TTFB), OWASP সিকিউরিটি, WCAG অ্যাক্সেসিবিলিটি ও রেসপন্সিভ UI।' : 'Load latency (TTFB), OWASP security, WCAG accessibility, usability.'}
                    </li>
                    <li className="pt-1">
                      <button
                        type="button"
                        onClick={() => onJumpToModule('security')}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline"
                      >
                        <span>{bn ? 'নিরাপত্তা ও পারফরম্যান্স ল্যাবে পরীক্ষা করুন' : 'Practice in Security & Perf Lab'}</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DEFECT LIFECYCLE & SEVERITY/PRIORITY MATRIX */}
          {activeTab === 'defects' && (
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">
                      {bn ? 'বাগ লাইফসাইকেল (Defect Lifecycle)' : 'Defect / Bug Lifecycle'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {bn
                        ? 'একটি বাগ শনাক্ত হওয়া থেকে শুরু করে ফিক্স ও বন্ধ হওয়া পর্যন্ত ধাপসমূহ।'
                        : 'Standard workflow from initial discovery through verification and closure.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToModule('bugs')}
                    className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <span>{bn ? 'বাগ ট্র্যাকার খুলুন' : 'Open Bug Tracker'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {DEFECT_LIFECYCLE_STATES.map((item, idx) => (
                    <div key={item.state} className="sqa-subtle rounded-xl p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                          0{idx + 1} · {item.state}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold">{bn ? item.labelBn : item.labelEn}</p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        {bn ? item.descBn : item.descEn}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold">
                  {bn ? 'Severity বনাম Priority ২×২ ম্যাট্রিক্স' : 'Severity vs Priority 2×2 Matrix'}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {bn
                    ? 'Severity ঠিক করে বাগটি সিস্টেমের কতটা ক্ষতি করছে (QA/Tech); Priority ঠিক করে কত দ্রুত ফিক্স করা দরকার (Business)।'
                    : 'Severity measures technical impact on the system; Priority measures business urgency for scheduling the fix.'}
                </p>

                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {SEVERITY_PRIORITY_MATRIX.map((cell) => {
                    const toneCls =
                      cell.tone === 'critical'
                        ? 'border-rose-500/35 bg-rose-500/8'
                        : cell.tone === 'amber'
                        ? 'border-amber-500/35 bg-amber-500/8'
                        : cell.tone === 'sky'
                        ? 'border-sky-500/35 bg-sky-500/8'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]';
                    return (
                      <div key={cell.id} className={`rounded-xl border p-4 space-y-1.5 ${toneCls}`}>
                        <p className="text-xs font-extrabold">{bn ? cell.titleBn : cell.titleEn}</p>
                        <p className="text-xs leading-relaxed">{bn ? cell.meaningBn : cell.meaningEn}</p>
                        <p className="pt-1 text-xs text-[var(--text-muted)]">
                          <strong>{bn ? 'উদাহরণ: ' : 'Example: '}</strong>
                          {bn ? cell.exampleBn : cell.exampleEn}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="sqa-subtle rounded-xl p-4 space-y-2">
                <h4 className="text-xs font-bold text-[var(--accent)]">
                  {bn ? 'আদর্শ বাগ রিপোর্টের ৬টি অপরিহার্য অংশ' : '6 Essential Fields of an Actionable Bug Report'}
                </h4>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {bn
                    ? '১) সুস্পষ্ট শিরোনাম (কোথায় + কী ঘটছে) · ২) মডিউল ও এনভায়রনমেন্ট · ৩) Severity ও Priority · ৪) পুনরাবৃত্তির ধাপ (Steps to Reproduce) · ৫) Expected Result বনাম Actual Result · ৬) স্ক্রিনশট, কনসোল বা API রেসপন্স প্রমাণ।'
                    : '1) Clear Title (Where + What) · 2) Module & Environment · 3) Severity & Priority · 4) Deterministic Steps to Reproduce · 5) Expected vs Actual Result · 6) Evidence (Screenshot, Console, or API Payload).'}
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: A TO Z GLOSSARY */}
          {activeTab === 'glossary' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[220px] sm:flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label={bn ? 'পরিভাষা খুঁজুন' : 'Search glossary terms'}
                    value={glossarySearch}
                    onChange={(e) => setGlossarySearch(e.target.value)}
                    placeholder={
                      bn
                        ? 'A থেকে Z যেকোনো পরিভাষা খুঁজুন (যেমন: BVA, SQL, JWT, Idempotency)…'
                        : 'Search any SQA A–Z term (e.g., BVA, SQL, JWT, Idempotency)…'
                    }
                    className="sqa-input w-full pl-9 pr-8 py-2 text-xs"
                  />
                  {glossarySearch && (
                    <button
                      type="button"
                      onClick={() => setGlossarySearch('')}
                      aria-label={bn ? 'সার্চ মুছুন' : 'Clear search'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {bn
                    ? `${bnNumber(filteredGlossary.length, language)}টি পাওয়া গেছে`
                    : `${filteredGlossary.length} matching terms`}
                </span>
              </div>

              {/* A–Z Letter Quick Filter */}
              <div className="flex flex-wrap gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
                {(['ALL', ...letters] as const).map((l) => {
                  const active = selectedLetter === l;
                  return (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setSelectedLetter(l)}
                      className={`relative rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                        active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="guide-letter-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="sqa-btn-primary absolute inset-0 rounded-md"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{l === 'ALL' ? (bn ? 'সব' : 'ALL') : l}</span>
                    </button>
                  );
                })}
              </div>

              {filteredGlossary.length === 0 ? (
                <div className="sqa-subtle rounded-xl p-6 text-center text-xs text-[var(--text-muted)]">
                  {bn ? 'খোঁজা শব্দের সাথে কোনো পরিভাষা মেলেনি।' : 'No matching terms found.'}
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {filteredGlossary.map((entry) => (
                    <div key={entry.termEn} className="sqa-subtle flex flex-col justify-between gap-2 rounded-xl p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="font-mono font-bold text-[var(--accent)]">
                            {entry.letter} · {bn ? entry.categoryBn : entry.categoryEn}
                          </span>
                        </div>
                        <h4 className="mt-1 text-sm font-bold">{bn ? entry.termBn : entry.termEn}</h4>
                        {bn && <p className="text-[11px] font-mono text-[var(--text-muted)]">{entry.termEn}</p>}
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                          {bn ? entry.defBn : entry.defEn}
                        </p>
                      </div>
                      {entry.labTab && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => onJumpToModule(entry.labTab!)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline"
                          >
                            <span>{bn ? 'লাইভ ল্যাবে দেখুন' : 'Try in Live Lab'}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: INTERVIEW Q&A & SELF QUIZ */}
          {activeTab === 'interview' && (
            <div className="space-y-8">
              {/* Interview Q&A Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">
                      {bn ? 'SQA ইন্টারভিউ প্রশ্নোত্তর (১৪টি গুরুত্বপূর্ণ প্রশ্ন)' : 'SQA Interview Q&A (14 Core Questions)'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {bn
                        ? 'প্রশ্নে ক্লিক করে বাংলা/ইংরেজি উত্তর পড়ুন, কপি করুন বা সংশ্লিষ্ট মডিউলে অনুশীলন করুন।'
                        : 'Expand any question to read the concise model answer, copy it, or jump to practice.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
                    {(
                      [
                        { key: 'all', bn: 'সব', en: 'All' },
                        { key: 'manual', bn: 'Manual ও প্রসেস', en: 'Manual & Process' },
                        { key: 'api-sql', bn: 'API ও SQL', en: 'API & SQL' },
                        { key: 'security-auto', bn: 'Security ও Auto', en: 'Security & Auto' },
                      ] as const
                    ).map((cat) => {
                      const active = interviewCat === cat.key;
                      return (
                        <button
                          key={cat.key}
                          type="button"
                          onClick={() => setInterviewCat(cat.key)}
                          className={`relative rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                            active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="guide-interview-cat-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="sqa-btn-primary absolute inset-0 rounded-lg"
                            />
                          )}
                          <span className="relative z-10">{bn ? cat.bn : cat.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  {filteredInterviewQa.map((item, index) => {
                    const expanded = expandedQaId === item.id;
                    const answer = bn ? item.answerBn : item.answerEn;
                    return (
                      <div key={item.id} className="sqa-subtle overflow-hidden rounded-xl transition hover:border-[var(--accent)]/40">
                        <button
                          type="button"
                          onClick={() => setExpandedQaId(expanded ? null : item.id)}
                          aria-expanded={expanded}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-bold hover:bg-[var(--bg-surface)]/40"
                        >
                          <span className="leading-snug">
                            <span className="mr-2 font-mono text-[var(--accent)] tabular-nums">
                              Q{String(index + 1).padStart(2, '0')}.
                            </span>
                            {bn ? item.questionBn : item.questionEn}
                          </span>
                          {expanded ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                          )}
                        </button>

                        <AnimatePresence initial={false}>
                          {expanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                              className="overflow-hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                            >
                              <div className="px-4 py-3 space-y-2.5">
                                <p className="text-xs leading-relaxed">{answer}</p>
                                <div className="flex flex-wrap items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyAnswer(item.id, answer)}
                                    className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                                  >
                                    {copiedId === item.id ? (
                                      <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                                    ) : (
                                      <Copy className="h-3 w-3" aria-hidden="true" />
                                    )}
                                    <span>{copiedId === item.id ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'উত্তর কপি' : 'Copy Answer'}</span>
                                  </button>
                                  {item.labTab && (
                                    <button
                                      type="button"
                                      onClick={() => onJumpToModule(item.labTab!)}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline"
                                    >
                                      <span>{bn ? 'সংশ্লিষ্ট মডিউলে অনুশীলন করুন' : 'Practice in Module'}</span>
                                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Self-Assessment Quick Quiz */}
              <div className="border-t border-[var(--border-subtle)] pt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold">
                      <Award className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      <span>{bn ? 'SQA দক্ষতা যাচাই কুইজ (৮টি প্রশ্ন)' : 'SQA Readiness Self-Quiz (8 Questions)'}</span>
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {bn
                        ? 'আপনার উত্তর বাছাই করে "ফলাফল দেখুন" বোতামে ক্লিক করুন।'
                        : 'Select your answers and submit to check your score with explanations.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {quizSubmitted && (
                      <span className="font-mono text-xs font-extrabold text-[var(--accent)] tabular-nums">
                        {bn
                          ? `স্কোর: ${bnNumber(quizScore, language)} / ${bnNumber(SQA_QUIZ_QUESTIONS.length, language)}`
                          : `Score: ${quizScore} / ${SQA_QUIZ_QUESTIONS.length}`}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizSubmitted(false);
                      }}
                      className="sqa-subtle inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>{bn ? 'রিসেট' : 'Reset'}</span>
                    </button>
                  </div>
                </div>

                {quizSubmitted && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                      quizScore >= 6
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-amber-500/40 bg-amber-500/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        {quizScore >= 6
                          ? bn
                            ? 'চমৎকার! আপনি SQA ইন্টারভিউয়ের জন্য প্রস্তুত (Job Ready)।'
                            : 'Great work! You are Job Ready on core SQA fundamentals.'
                          : bn
                          ? 'আরও অনুশীলন প্রয়োজন — নিচের ব্যাখ্যাগুলো দেখে আবার চেষ্টা করুন।'
                          : 'Needs Review — read the explanations below and retry.'}
                      </span>
                      <span className="font-mono font-extrabold tabular-nums">
                        {bnNumber(Math.round((quizScore / SQA_QUIZ_QUESTIONS.length) * 100), language)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/15 dark:bg-white/10">
                      <motion.div
                        style={{ transformOrigin: 'left' }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: quizScore / Math.max(1, SQA_QUIZ_QUESTIONS.length) }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className={`h-full rounded-full ${quizScore >= 6 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                      />
                    </div>
                  </motion.div>
                )}

                <div className="grid gap-3 md:grid-cols-2">
                  {SQA_QUIZ_QUESTIONS.map((q, qIdx) => {
                    const selectedIdx = quizAnswers[q.id];
                    const opts = bn ? q.optionsBn : q.optionsEn;
                    const isCorrect = selectedIdx === q.correctIndex;
                    return (
                      <div key={q.id} className="sqa-subtle rounded-xl p-4 space-y-2.5">
                        <p className="text-xs font-bold leading-snug">
                          <span className="mr-1.5 font-mono text-[var(--accent)] tabular-nums">
                            {bn ? `${bnNumber(qIdx + 1, language)}.` : `${qIdx + 1}.`}
                          </span>
                          {bn ? q.questionBn : q.questionEn}
                        </p>
                        <div className="space-y-1.5">
                          {opts.map((opt, oIdx) => {
                            const chosen = selectedIdx === oIdx;
                            let stateStyle = chosen
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]';
                            if (quizSubmitted) {
                              if (oIdx === q.correctIndex) {
                                stateStyle = 'border-emerald-500/50 bg-emerald-500/12';
                              } else if (chosen && oIdx !== q.correctIndex) {
                                stateStyle = 'border-rose-500/50 bg-rose-500/12';
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${stateStyle}`}
                              >
                                <span>{opt}</span>
                                {quizSubmitted && oIdx === q.correctIndex && (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                                )}
                                {quizSubmitted && chosen && oIdx !== q.correctIndex && (
                                  <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {quizSubmitted && (
                          <p
                            className={`text-[11px] leading-relaxed ${
                              isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {bn ? q.explanationBn : q.explanationEn}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!quizSubmitted && (
                  <div className="space-y-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <motion.div
                        style={{ transformOrigin: 'left' }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: answeredCount / Math.max(1, SQA_QUIZ_QUESTIONS.length) }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-[var(--accent)]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                        {bn
                          ? `উত্তর দেওয়া হয়েছে: ${bnNumber(answeredCount, language)} / ${bnNumber(SQA_QUIZ_QUESTIONS.length, language)}`
                          : `Answered: ${answeredCount} / ${SQA_QUIZ_QUESTIONS.length}`}
                      </span>
                      <button
                        type="button"
                        disabled={answeredCount === 0}
                        onClick={() => setQuizSubmitted(true)}
                        className="sqa-btn-primary rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-50"
                      >
                        {bn ? 'কুইজের ফলাফল দেখুন' : 'Check Quiz Score'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
