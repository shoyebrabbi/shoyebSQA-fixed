import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Bug, CheckCircle2, Compass, Play, Sliders, X } from 'lucide-react';
import { useSqa } from '../context/SqaContext';
import { bnNumber } from '../lib/formatters';
import type { TabKey } from '../types/sqa';

interface OnboardingTourProps {
  open: boolean;
  onDismiss: () => void;
  onJumpToTab: (key: TabKey) => void;
}

interface TourStep {
  num: number;
  tab: TabKey;
  icon: React.ReactNode;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  ctaBn: string;
  ctaEn: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    num: 1,
    tab: 'registration',
    icon: <Sliders className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />,
    titleBn: 'ধাপ ১ · Buggy (v1.0) বনাম Fixed (v1.1) বিল্ড তুলনা করুন',
    titleEn: 'Step 1 · Compare Buggy (v1.0) vs Fixed (v1.1) Build',
    descBn: 'নিবন্ধন বা অর্ডার ফর্মে ইচ্ছাকৃত বাগ (যেমন: বয়স ১৭ বা ঋণাত্মক পরিমাণ) পরীক্ষা করুন, তারপর স্যান্ডবক্স বিল্ড Fixed (v1.1)-এ বদলে রিগ্রেশন পাস দেখুন।',
    descEn: 'Test intentional defects in Registration or Orders (e.g. age 17 or negative qty), then switch Sandbox Build to Fixed (v1.1) to verify the regression fix.',
    ctaBn: 'নিবন্ধন মডিউল খুলুন',
    ctaEn: 'Open Registration',
  },
  {
    num: 2,
    tab: 'bugs',
    icon: <Bug className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />,
    titleBn: 'ধাপ ২ · বাগ লগ করুন ও Kanban বোর্ডে ট্র্যাক করুন',
    titleEn: 'Step 2 · Log Defects & Triage on the Kanban Board',
    descBn: 'বাগ ট্র্যাকারে নতুন ডিফেক্ট নথিভুক্ত করুন, List বা Kanban বোর্ড ভিউতে Open → In Progress → Fixed → Verified ধাপ পরিবর্তন করুন ও Evidence যুক্ত করুন।',
    descEn: 'File defects with expected vs actual results, switch between List & Kanban Board views to transition statuses, and attach API traces or screenshots.',
    ctaBn: 'বাগ ট্র্যাকার খুলুন',
    ctaEn: 'Open Bug Tracker',
  },
  {
    num: 3,
    tab: 'automation',
    icon: <Play className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />,
    titleBn: 'ধাপ ৩ · Automation Runner চালান ও QA Sign-Off নিন',
    titleEn: 'Step 3 · Run Live Automation & Export QA Sign-Off',
    descBn: 'এক ক্লিকে ৮-দফা অটোমেটেড অ্যাসারশন চালান, API ও SQL ল্যাব যাচাই করুন এবং প্রিন্টযোগ্য QA Release Sign-Off রিপোর্ট ডাউনলোড করুন।',
    descEn: 'Execute the 8-point live regression runner, inspect API & SQL integrity, and generate a printable QA Release Sign-Off report.',
    ctaBn: 'অটোমেশন রানার খুলুন',
    ctaEn: 'Open Automation Runner',
  },
];

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ open, onDismiss, onJumpToTab }) => {
  const { language } = useSqa();
  const bn = language === 'bn';
  const [stepIndex, setStepIndex] = useState(0);
  const current = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          aria-label={bn ? 'দ্রুত শুরু গাইড' : 'Quick Start Walkthrough'}
          className="sqa-surface overflow-hidden rounded-2xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/55"
        >
          <div className="h-1 w-full bg-[var(--bg-subtle)]">
            <motion.div
              className="h-full bg-[var(--accent)]"
              initial={{ width: 0 }}
              animate={{ width: `${Math.round(((stepIndex + 1) / TOUR_STEPS.length) * 100)}%` }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <div className="p-3.5 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.num}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="flex min-w-0 flex-1 items-start gap-3"
              >
                <div className="sqa-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                  {current.icon}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold text-[var(--accent)]">
                    <span className="inline-flex items-center gap-1">
                      <Compass className="h-3 w-3" aria-hidden="true" />
                      <span>{bn ? 'দ্রুত শুরু ওয়াকথ্রু' : 'QUICK START TOUR'}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {bnNumber(stepIndex + 1, language)} / {bnNumber(TOUR_STEPS.length, language)}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {bn ? current.titleBn : current.titleEn}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {bn ? current.descBn : current.descEn}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            <button
              type="button"
              onClick={onDismiss}
              aria-label={bn ? 'ট্যুর বন্ধ করুন' : 'Dismiss tour'}
              className="sqa-surface inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)]/70 pt-2.5">
            {/* Step Selector Dots (Clickable numbered tabs with sliding active pill) */}
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((st, idx) => {
                const active = idx === stepIndex;
                return (
                  <button
                    key={st.num}
                    type="button"
                    onClick={() => setStepIndex(idx)}
                    aria-label={`${bn ? 'ধাপ' : 'Step'} ${st.num}`}
                    className={`relative h-7 overflow-hidden rounded-lg px-2.5 font-mono text-[11px] font-bold transition-colors ${
                      active
                        ? 'text-white'
                        : 'sqa-surface text-[var(--text-muted)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="tour-step-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="sqa-btn-primary absolute inset-0 rounded-lg"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">0{st.num}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onDismiss}
                className="px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {bn ? 'এড়িয়ে যান' : 'Skip Tour'}
              </button>
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="sqa-surface inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'আগের ধাপ' : 'Previous'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onJumpToTab(current.tab)}
                className="sqa-surface inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--accent)] hover:border-[var(--accent)]"
              >
                <span>{bn ? current.ctaBn : current.ctaEn}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {stepIndex < TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                  className="sqa-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold"
                >
                  <span>{bn ? 'পরবর্তী ধাপ' : 'Next Step'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="sqa-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'সম্পন্ন' : 'Done'}</span>
                </button>
              )}
            </div>
          </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
