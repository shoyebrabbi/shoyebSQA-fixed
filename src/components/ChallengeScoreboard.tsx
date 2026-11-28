import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Award, Check, CheckCircle2, Circle, Copy, Download, FileBadge2, RotateCcw, Sparkles, X } from 'lucide-react';
import { useSqa } from '../context/SqaContext';
import { bnNumber, copyToClipboard } from '../lib/formatters';
import type { TabKey } from '../types/sqa';
import { RadialGauge } from './ui/MotionPrimitives';

interface ChallengeScoreboardProps {
  open: boolean;
  onClose: () => void;
  onJumpToTab?: (tab: TabKey) => void;
}

const BUG_MILESTONES: Array<{ id: string; tab: TabKey; bn: string; en: string }> = [
  { id: 'REQ-01', tab: 'registration', bn: 'REQ-01 · নিবন্ধন বয়স ১৭ বাগ', en: 'REQ-01 · Registration Age 17 Bypass' },
  { id: 'REQ-02', tab: 'orders', bn: 'REQ-02 · ঋণাত্মক অর্ডার পরিমাণ বাগ', en: 'REQ-02 · Negative Order Quantity Bug' },
  { id: 'REQ-03', tab: 'database', bn: 'REQ-03 · ডেটাবেস সম্পর্ক (FK) যাচাই', en: 'REQ-03 · Database FK & Data Integrity' },
  { id: 'REQ-04', tab: 'ui', bn: 'REQ-04 · UI ওভারল্যাপ ও ভাঙা ছবি', en: 'REQ-04 · UI Overlap & Broken Image' },
  { id: 'REQ-05', tab: 'bugs', bn: 'REQ-05 · রিগ্রেশন ও বাগ লাইফসাইকেল', en: 'REQ-05 · Bug Workflow & Regression' },
];

export const ChallengeScoreboard: React.FC<ChallengeScoreboardProps> = ({ open, onClose, onJumpToTab }) => {
  const { language, challenge, resetChallengeProgress, showToast } = useSqa();
  const bn = language === 'bn';
  const [copiedSummary, setCopiedSummary] = useState(false);

  const activityItems: Array<{ key: keyof Omit<typeof challenge, 'discoveredBugs'>; tab: TabKey; bn: string; en: string }> = [
    { key: 'testedApiSandbox', tab: 'api', bn: 'REST API স্যান্ডবক্স অনুশীলন', en: 'Tested REST API Sandbox' },
    { key: 'ranAutomation', tab: 'automation', bn: 'অটোমেশন রানার চালানো হয়েছে', en: 'Ran Automated Test Runner' },
    { key: 'testedUploadEdgeCase', tab: 'edge-cases', bn: 'ফাইল আপলোড বা ডাবল-সাবমিট পরীক্ষা', en: 'Tested Upload / Concurrency Edge Cases' },
    { key: 'auditedSecurityHeaders', tab: 'security', bn: 'HTTP সিকিউরিটি হেডার অডিট সম্পন্ন', en: 'Audited Live HTTP Security Headers' },
    { key: 'completedExploratorySession', tab: 'suite', bn: 'এক্সপ্লোরেটরি সেশন (SBTM) সম্পন্ন', en: 'Completed Exploratory Testing Charter' },
    { key: 'testedSqlLab', tab: 'database', bn: 'SQL কুয়েরি প্লেগ্রাউন্ড ও অডিট সম্পন্ন', en: 'Ran SQL Playground & Integrity Audit' },
    { key: 'usedAiCopilot', tab: 'ai-copilot', bn: 'AI QA কো-পাইলট ব্যবহার', en: 'Used AI QA Copilot' },
  ];

  const bugDone = BUG_MILESTONES.filter((m) => challenge.discoveredBugs.includes(m.id)).length;
  const actDone = activityItems.filter((a) => challenge[a.key]).length;
  const totalCount = BUG_MILESTONES.length + activityItems.length;
  const completedCount = bugDone + actDone;
  const percent = Math.round((completedCount / totalCount) * 100);

  const masteryRank =
    percent >= 80
      ? { bn: 'QA আর্কিটেক্ট', en: 'QA Architect', tone: 'emerald' as const }
      : percent >= 40
      ? { bn: 'বাগ হান্টার', en: 'Bug Hunter', tone: 'accent' as const }
      : { bn: 'নবিশ SQA', en: 'QA Apprentice', tone: 'amber' as const };

  const exportProgress = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      completionPercent: percent,
      masteryRank: masteryRank.en,
      discoveredBugs: challenge.discoveredBugs,
      activities: {
        testedApiSandbox: challenge.testedApiSandbox,
        ranAutomation: challenge.ranAutomation,
        testedUploadEdgeCase: challenge.testedUploadEdgeCase,
        auditedSecurityHeaders: challenge.auditedSecurityHeaders,
        completedExploratorySession: challenge.completedExploratorySession,
        testedSqlLab: challenge.testedSqlLab,
        usedAiCopilot: challenge.usedAiCopilot,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sqa-challenge-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'অগ্রগতির সারাংশ ডাউনলোড হয়েছে।' : 'Progress summary downloaded.');
  };

  const downloadSummaryCardSvg = () => {
    const today = new Date().toISOString().slice(0, 10);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="520" viewBox="0 0 960 520">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#040d17"/>
          <stop offset="100%" stop-color="#0b1f33"/>
        </linearGradient>
        <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#06b6d4"/>
        </linearGradient>
      </defs>
      <rect width="960" height="520" rx="28" fill="url(#bg)"/>
      <rect x="24" y="24" width="912" height="472" rx="22" fill="none" stroke="#10b981" stroke-opacity="0.35" stroke-width="1.5"/>
      <text x="64" y="88" fill="#34d399" font-family="monospace" font-size="18" font-weight="700" letter-spacing="3">SQA A TO Z LIVE TESTING HUB · PRACTICE RECORD</text>
      <text x="64" y="152" fill="#f1f5f9" font-family="sans-serif" font-size="44" font-weight="800">${masteryRank.en}</text>
      <text x="64" y="196" fill="#94a3b8" font-family="sans-serif" font-size="20">Completed ${completedCount} of ${totalCount} QA Milestones (${percent}%)</text>
      <rect x="64" y="232" width="832" height="14" rx="7" fill="#0f2942"/>
      <rect x="64" y="232" width="${Math.max(24, Math.round((832 * percent) / 100))}" height="14" rx="7" fill="url(#accent)"/>
      <rect x="64" y="284" width="396" height="128" rx="16" fill="#091a2c" stroke="#1e3a5f"/>
      <text x="92" y="330" fill="#94a3b8" font-family="sans-serif" font-size="16" font-weight="600">Intentional Bugs Discovered</text>
      <text x="92" y="382" fill="#34d399" font-family="monospace" font-size="40" font-weight="800">${bugDone} / ${BUG_MILESTONES.length}</text>
      <rect x="500" y="284" width="396" height="128" rx="16" fill="#091a2c" stroke="#1e3a5f"/>
      <text x="528" y="330" fill="#94a3b8" font-family="sans-serif" font-size="16" font-weight="600">Hands-On Module Activities</text>
      <text x="528" y="382" fill="#38bdf8" font-family="monospace" font-size="40" font-weight="800">${actDone} / ${activityItems.length}</text>
      <text x="64" y="462" fill="#64748b" font-family="monospace" font-size="15">Generated on ${today} · SQA A to Z Practice Platform</text>
    </svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sqa-practice-summary-${today}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(bn ? 'QA প্র্যাকটিস সামারি কার্ড (.SVG) ডাউনলোড হয়েছে।' : 'QA Practice Summary Card (.SVG) downloaded.');
  };

  const handleCopySummary = async () => {
    const summaryText = `SQA A to Z Live Testing Hub · ${masteryRank.en} (${percent}%)\nMilestones: ${completedCount}/${totalCount} | Bugs Discovered: ${bugDone}/${BUG_MILESTONES.length} | Module Activities: ${actDone}/${activityItems.length}`;
    const ok = await copyToClipboard(summaryText);
    if (ok) {
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    }
    showToast(
      ok ? (bn ? 'অগ্রগতির সারাংশ কপি হয়েছে।' : 'Summary copied to clipboard.') : bn ? 'কপি করা যায়নি।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          aria-label={bn ? 'QA অনুশীলন অগ্রগতি' : 'QA Practice Progress'}
          className="sqa-instrument-deck rounded-2xl p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <RadialGauge
                percent={percent}
                size={54}
                strokeWidth={5}
                label={bn ? 'সামগ্রিক দক্ষতা' : 'Overall Mastery'}
                tone={masteryRank.tone}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold sm:text-base">
                    {bn ? 'QA চ্যালেঞ্জ ও অনুশীলন স্কোরবোর্ড' : 'QA Challenge & Practice Scoreboard'}
                  </h3>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[var(--accent)]">
                    <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{bn ? masteryRank.bn : masteryRank.en}</span>
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {bn
                    ? `${bnNumber(completedCount, language)} / ${bnNumber(totalCount, language)} মাইলফলক সম্পূর্ণ · ক্লিক করে সরাসরি মডিউলে যান`
                    : `${completedCount} / ${totalCount} milestones completed · Click any item to jump directly`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadSummaryCardSvg}
                className="sqa-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                <FileBadge2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'সামারি কার্ড' : 'Summary Card'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className={`sqa-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  copiedSummary
                    ? 'border-emerald-500/60 text-emerald-600 dark:text-emerald-400'
                    : 'hover:border-[var(--accent)]'
                }`}
              >
                {copiedSummary ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{copiedSummary ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'সারাংশ কপি' : 'Copy Summary'}</span>
              </button>
              <button
                type="button"
                onClick={exportProgress}
                className="sqa-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'JSON' : 'Export JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetChallengeProgress();
                  showToast(bn ? 'অগ্রগতি রিসেট করা হয়েছে।' : 'Challenge progress reset.', 'info');
                }}
                className="sqa-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'রিসেট' : 'Reset'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={bn ? 'বন্ধ করুন' : 'Close scoreboard'}
                className="sqa-subtle inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <motion.div
              className="h-full rounded-full bg-[var(--accent)]"
              initial={{ width: 0 }}
              animate={{ width: `${percent}%` }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>

          {completedCount === totalCount && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs"
            >
              <span className="inline-flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {bn
                    ? 'অভিনন্দন! আপনি ১০০% QA মাইলফলক সম্পন্ন করেছেন — সামারি কার্ড ডাউনলোড করতে পারেন।'
                    : 'All 100% QA milestones mastered! Download your Summary Card to keep a record.'}
                </span>
              </span>
              <button
                type="button"
                onClick={downloadSummaryCardSvg}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
              >
                <FileBadge2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>QA MASTER · 100%</span>
              </button>
            </motion.div>
          )}

          <div className="mt-5 grid gap-5 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--text-muted)]">
                  {bn ? 'শনাক্তকৃত ইচ্ছাকৃত বাগ' : 'Intentional Bugs Discovered'}
                </p>
                <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                  {bnNumber(bugDone, language)} / {bnNumber(BUG_MILESTONES.length, language)}
                </span>
              </div>
              <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <motion.div
                  className="h-full rounded-full bg-emerald-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round((bugDone / BUG_MILESTONES.length) * 100)}%` }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              {BUG_MILESTONES.map((m) => {
                const done = challenge.discoveredBugs.includes(m.id);
                return onJumpToTab ? (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onJumpToTab(m.tab)}
                    className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                      <span className={`truncate ${done ? 'font-semibold' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'}`}>
                        {bn ? m.bn : m.en}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-semibold text-[var(--accent)] opacity-0 transition group-hover:opacity-100">
                      <span>{bn ? 'যান' : 'Go'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                ) : (
                  <div key={m.id} className="flex items-center gap-2.5 px-2 py-1 text-xs">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                    <span className={done ? 'font-semibold' : 'text-[var(--text-muted)]'}>
                      {bn ? m.bn : m.en}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--text-muted)]">
                  {bn ? 'হাতে-কলমে মডিউল অনুশীলন' : 'Hands-On Module Activities'}
                </p>
                <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                  {bnNumber(actDone, language)} / {bnNumber(activityItems.length, language)}
                </span>
              </div>
              <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <motion.div
                  className="h-full rounded-full bg-sky-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round((actDone / activityItems.length) * 100)}%` }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              {activityItems.map((item) => {
                const done = challenge[item.key];
                return onJumpToTab ? (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onJumpToTab(item.tab)}
                    className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                      <span className={`truncate ${done ? 'font-semibold' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'}`}>
                        {bn ? item.bn : item.en}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-semibold text-[var(--accent)] opacity-0 transition group-hover:opacity-100">
                      <span>{bn ? 'যান' : 'Go'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                ) : (
                  <div key={item.key} className="flex items-center gap-2.5 px-2 py-1 text-xs">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                    <span className={done ? 'font-semibold' : 'text-[var(--text-muted)]'}>
                      {bn ? item.bn : item.en}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
