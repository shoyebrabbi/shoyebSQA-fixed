import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Layers } from 'lucide-react';
import { useSqa } from '../context/SqaContext';
import { bnNumber } from '../lib/formatters';
import type { TabKey } from '../types/sqa';
import { MODULE_ICON_MAP } from './ModuleNavRail';

interface SqaPipelineMapProps {
  activeTab: TabKey;
  availableKeys: TabKey[];
  onSelectTab: (key: TabKey) => void;
}

interface StageDef {
  id: string;
  num: string;
  bn: string;
  en: string;
  descBn: string;
  descEn: string;
  modules: Array<{ key: TabKey; bn: string; en: string }>;
}

const STAGES: StageDef[] = [
  {
    id: 'input-ux',
    num: '01',
    bn: 'ইনপুট ও UI যাচাই',
    en: 'Input & UI Lab',
    descBn: 'ফর্ম সীমামান, অর্ডার ও WCAG',
    descEn: 'BVA, Order Rules & WCAG',
    modules: [
      { key: 'registration', bn: 'নিবন্ধন', en: 'Registration' },
      { key: 'orders', bn: 'অর্ডার', en: 'Orders' },
      { key: 'ui', bn: 'UI/WCAG', en: 'UI/WCAG' },
    ],
  },
  {
    id: 'design-bugs',
    num: '02',
    bn: 'টেস্ট ডিজাইন ও বাগ',
    en: 'Design & Defects',
    descBn: 'চেকলিস্ট, RTM ও বাগ লগ',
    descEn: 'Checklist, RTM & Bugs',
    modules: [
      { key: 'suite', bn: 'টেস্ট স্যুট', en: 'Test Suite' },
      { key: 'bugs', bn: 'বাগ লগ', en: 'Bug Log' },
    ],
  },
  {
    id: 'api-sql-edge',
    num: '03',
    bn: 'API, SQL ও এজ কেস',
    en: 'API, SQL & Edge',
    descBn: 'ফাজিং, EXPLAIN ও রেস',
    descEn: 'Fuzzing, EXPLAIN & Race',
    modules: [
      { key: 'api', bn: 'REST API', en: 'REST API' },
      { key: 'database', bn: 'SQL ও DB', en: 'SQL & DB' },
      { key: 'edge-cases', bn: 'আপলোড/রেস', en: 'Edge Cases' },
    ],
  },
  {
    id: 'hardening-auto',
    num: '04',
    bn: 'সিকিউরিটি ও অটোমেশন',
    en: 'Hardening & Auto',
    descBn: 'SLA, Playwright ও AI',
    descEn: 'SLA, Playwright & AI',
    modules: [
      { key: 'security', bn: 'সিকিউরিটি', en: 'Security' },
      { key: 'automation', bn: 'অটোমেশন', en: 'Automation' },
      { key: 'ai-copilot', bn: 'AI কপাইলট', en: 'AI Copilot' },
    ],
  },
];

export const SqaPipelineMap: React.FC<SqaPipelineMapProps> = ({
  activeTab,
  availableKeys,
  onSelectTab,
}) => {
  const {
    language,
    users,
    orders,
    suiteResults,
    bugs,
    automationEntries,
    challenge,
  } = useSqa();

  const bn = language === 'bn';
  const [expanded, setExpanded] = useState(false);

  const stageProgress = useMemo(() => {
    const s1 =
      (users.length > 0 ? 34 : 0) +
      (orders.length > 0 ? 33 : 0) +
      (challenge.discoveredBugs.includes('REQ-04') ? 33 : 0);

    const s2 =
      Math.min(50, Math.round((suiteResults.size / 10) * 50)) +
      (bugs.length > 0 ? 50 : 0);

    const s3 =
      (challenge.testedApiSandbox ? 34 : 0) +
      (challenge.testedSqlLab ? 33 : 0) +
      (challenge.testedUploadEdgeCase ? 33 : 0);

    const s4 =
      (challenge.auditedSecurityHeaders ? 34 : 0) +
      (automationEntries.length > 0 || challenge.ranAutomation ? 33 : 0) +
      (challenge.usedAiCopilot ? 33 : 0);

    const map: Record<string, number> = {
      'input-ux': s1,
      'design-bugs': s2,
      'api-sql-edge': s3,
      'hardening-auto': s4,
    };
    const overall = Math.round((s1 + s2 + s3 + s4) / 4);
    return { map, overall };
  }, [
    users.length,
    orders.length,
    suiteResults.size,
    bugs.length,
    automationEntries.length,
    challenge,
  ]);

  const activeStage = STAGES.find((s) => s.modules.some((m) => m.key === activeTab)) ?? STAGES[0];

  return (
    <section
      aria-label={bn ? 'SQA এ-টু-জেড পাইপলাইন ম্যাপ' : 'SQA A-to-Z Lifecycle Pipeline'}
      className="sqa-instrument-deck overflow-hidden rounded-2xl"
    >
      {/* Compact Always-Accessible Studio Bar */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-[var(--bg-subtle)]/55"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="sqa-subtle flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
            <Layers className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-bold text-[var(--text-primary)]">
                {bn ? 'SQA A–Z লাইফসাইকেল পাইপলাইন' : 'SQA A–Z Lifecycle Pipeline'}
              </span>
              <span className="hidden text-[var(--text-muted)] sm:inline" aria-hidden="true">·</span>
              <span className="hidden truncate text-[var(--text-muted)] sm:inline">
                {bn ? `সক্রিয় ধাপ: ${activeStage.num} ${activeStage.bn}` : `Active Stage: ${activeStage.num} ${activeStage.en}`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {/* 4-Stage Mini Stepper Preview */}
          <div className="hidden items-center gap-1 md:flex" aria-hidden="true">
            {STAGES.map((st, idx) => {
              const pct = stageProgress.map[st.id] ?? 0;
              const complete = pct >= 100;
              const isCurr = activeStage.id === st.id;
              return (
                <React.Fragment key={st.id}>
                  <span
                    className={`inline-flex h-5 items-center gap-1 rounded px-1.5 font-mono text-[10px] font-bold tabular-nums transition-colors ${
                      complete
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : isCurr
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {complete ? <CheckCircle2 className="h-2.5 w-2.5" /> : <span>{st.num}</span>}
                  </span>
                  {idx < STAGES.length - 1 && (
                    <span className="h-px w-2 bg-[var(--border-subtle)]" />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <motion.div
                className={`h-full rounded-full ${
                  stageProgress.overall >= 100 ? 'bg-emerald-500' : 'bg-[var(--accent)]'
                }`}
                initial={{ width: 0 }}
                animate={{ width: `${stageProgress.overall}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
              {bnNumber(stageProgress.overall, language)}%
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--text-muted)]">
            <span className="sm:hidden tabular-nums">{bnNumber(stageProgress.overall, language)}%</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </div>
      </button>

      {/* Expandable Interactive 4-Stage Instrument Matrix */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-[var(--border-subtle)]"
          >
            <div className="relative grid gap-3 p-3.5 sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
              {STAGES.map((stage, stageIdx) => {
                const visibleMods = stage.modules.filter((m) => availableKeys.includes(m.key));
                if (visibleMods.length === 0) return null;
                const pct = stageProgress.map[stage.id] ?? 0;
                const isCurrentStage = visibleMods.some((m) => m.key === activeTab);

                return (
                  <div
                    key={stage.id}
                    className={`relative flex flex-col justify-between gap-3 rounded-xl border p-3 transition ${
                      isCurrentStage
                        ? 'ring-2 ring-[var(--accent)]/25 border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-extrabold text-[var(--accent)] tabular-nums">
                            {stage.num}
                          </span>
                          {stageIdx < STAGES.length - 1 && (
                            <ArrowRight className="hidden lg:inline h-3 w-3 text-[var(--text-muted)]/60" aria-hidden="true" />
                          )}
                          {isCurrentStage && (
                            <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                              {bn ? 'সক্রিয়' : 'ACTIVE'}
                            </span>
                          )}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold tabular-nums ${
                            pct >= 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {pct >= 100 && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                          <span>{bnNumber(pct, language)}%</span>
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {bn ? stage.bn : stage.en}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {bn ? stage.descBn : stage.descEn}
                        </p>
                      </div>

                      <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <motion.div
                          className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-[var(--accent)]'}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {visibleMods.map((mod) => {
                        const Icon = MODULE_ICON_MAP[mod.key];
                        const active = activeTab === mod.key;
                        return (
                          <button
                            key={mod.key}
                            type="button"
                            onClick={() => onSelectTab(mod.key)}
                            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                              active
                                ? 'sqa-btn-primary'
                                : 'sqa-surface text-[var(--text-primary)] hover:border-[var(--accent)]'
                            }`}
                          >
                            <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{bn ? mod.bn : mod.en}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
