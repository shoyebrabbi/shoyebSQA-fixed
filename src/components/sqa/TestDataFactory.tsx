import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Gauge,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard, csvCell } from '../../lib/formatters';

type PayloadCategory = 'all' | 'valid' | 'bva' | 'unicode-negative' | 'security';

interface GeneratedVector {
  id: string;
  category: Exclude<PayloadCategory, 'all'>;
  labelBn: string;
  labelEn: string;
  fullName: string;
  email: string;
  password: string;
  age: string;
  role: string;
  expectedBn: string;
  expectedEn: string;
}

function buildVectors(seed: number): GeneratedVector[] {
  const s = String(seed).slice(-4);
  return [
    {
      id: `VEC-V1`,
      category: 'valid',
      labelBn: 'বৈধ QA ব্যবহারকারী (ইংরেজি)',
      labelEn: 'Valid QA Tester (Standard)',
      fullName: 'Nadia Karim',
      email: `nadia.qa.${s}@example.test`,
      password: `QaPass${s}!`,
      age: '26',
      role: 'QA',
      expectedBn: 'সফল (HTTP 201 / বৈধ নিবন্ধন)',
      expectedEn: 'Valid — Registration accepted',
    },
    {
      id: `VEC-V2`,
      category: 'valid',
      labelBn: 'বৈধ বাংলা নাম + ইউনিকোড',
      labelEn: 'Valid Bengali Unicode Name',
      fullName: 'তানভীর আহমেদ',
      email: `tanvir.bn.${s}@example.test`,
      password: `Test${s}99`,
      age: '34',
      role: 'User',
      expectedBn: 'সফল (UTF-8 সাপোর্ট যাচাই)',
      expectedEn: 'Valid — UTF-8 Bengali name accepted',
    },
    {
      id: `VEC-BVA-17`,
      category: 'bva',
      labelBn: 'BVA নিম্ন সীমা - ১ (বয়স ১৭)',
      labelEn: 'BVA Lower Bound - 1 (Age 17)',
      fullName: 'Boundary Minor',
      email: `bva17.${s}@example.test`,
      password: 'Sample123',
      age: '17',
      role: 'User',
      expectedBn: 'Fixed মোডে ব্লক হবে (Buggy-তে পাস বাগ)',
      expectedEn: 'Rejected in Fixed mode (Bypassed in Buggy)',
    },
    {
      id: `VEC-BVA-18`,
      category: 'bva',
      labelBn: 'BVA সর্বনিম্ন বৈধ (বয়স ১৮)',
      labelEn: 'BVA Lower Bound Valid (Age 18)',
      fullName: 'Boundary Min Valid',
      email: `bva18.${s}@example.test`,
      password: 'Pass18',
      age: '18',
      role: 'User',
      expectedBn: 'সফল (বয়স ১৮ ও পাসওয়ার্ড ৬ অক্ষর)',
      expectedEn: 'Valid (Exact min age 18 & 6-char password)',
    },
    {
      id: `VEC-BVA-60`,
      category: 'bva',
      labelBn: 'BVA সর্বোচ্চ বৈধ (বয়স ৬০)',
      labelEn: 'BVA Upper Bound Valid (Age 60)',
      fullName: 'Boundary Max Valid',
      email: `bva60.${s}@example.test`,
      password: 'Pass12345678',
      age: '60',
      role: 'User',
      expectedBn: 'সফল (বয়স ৬০ ও পাসওয়ার্ড ১২ অক্ষর)',
      expectedEn: 'Valid (Exact max age 60 & 12-char password)',
    },
    {
      id: `VEC-BVA-61`,
      category: 'bva',
      labelBn: 'BVA ঊর্ধ্ব সীমা + ১ (বয়স ৬১)',
      labelEn: 'BVA Upper Bound + 1 (Age 61)',
      fullName: 'Boundary Over 60',
      email: `bva61.${s}@example.test`,
      password: 'Sample123',
      age: '61',
      role: 'User',
      expectedBn: 'প্রত্যাখ্যাত (বয়স > ৬০)',
      expectedEn: 'Rejected (Age exceeds 60)',
    },
    {
      id: `VEC-NEG-SP`,
      category: 'unicode-negative',
      labelBn: 'শুধু স্পেস ও ইমোজি নাম',
      labelEn: 'Whitespace / Bad Email Negative',
      fullName: '   A   ',
      email: 'broken-email@@test',
      password: '123',
      age: '25',
      role: 'User',
      expectedBn: 'প্রত্যাখ্যাত (নাম <২, অবৈধ ইমেইল, পাসওয়ার্ড <৬)',
      expectedEn: 'Rejected (short trimmed name, bad email, short pw)',
    },
    {
      id: `VEC-NEG-EM`,
      category: 'unicode-negative',
      labelBn: 'ইমোজি ও দীর্ঘ নাম (UTF-8 Stress)',
      labelEn: 'Emoji & Special Chars Stress',
      fullName: 'QA 🧪 Tester — O’Connor',
      email: `emoji.${s}@example.test`,
      password: 'Sample123',
      age: '29',
      role: 'QA',
      expectedBn: 'সফল বা নিরাপদ ইউনিকোড হ্যান্ডলিং',
      expectedEn: 'Safe Unicode / apostrophe handling',
    },
    {
      id: `VEC-SEC-SQL`,
      category: 'security',
      labelBn: 'SQL ইনজেকশন প্রোব (নিরাপদ পরীক্ষা)',
      labelEn: 'SQL Injection Probe (Safe Test)',
      fullName: "Robert'; DROP TABLE sqa_users;--",
      email: `sqli.${s}@example.test`,
      password: 'Sample123',
      age: '28',
      role: 'User',
      expectedBn: 'প্লেইন টেক্সট/এস্কেপড হিসেবে হ্যান্ডেল (কোনো SQL রান নয়)',
      expectedEn: 'Handled strictly as literal string (no SQL execution)',
    },
    {
      id: `VEC-SEC-XSS`,
      category: 'security',
      labelBn: 'XSS স্ক্রিপ্ট ট্যাগ প্রোব',
      labelEn: 'XSS Script Payload Probe',
      fullName: '<img src=x onerror=alert(1)>',
      email: `xss.${s}@example.test`,
      password: 'Sample123',
      age: '24',
      role: 'User',
      expectedBn: 'React টেক্সট হিসেবে নিরাপদে এস্কেপড থাকবে',
      expectedEn: 'Safely escaped as text content in DOM',
    },
  ];
}

export const TestDataFactory: React.FC = () => {
  const { language, injectTestUserToRegistration, showToast } = useSqa();
  const bn = language === 'bn';

  const [seed, setSeed] = useState<number>(() => Date.now());
  const [category, setCategory] = useState<PayloadCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const vectors = useMemo(() => buildVectors(seed), [seed]);
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vectors.filter((v) => {
      if (category !== 'all' && v.category !== category) return false;
      if (!q) return true;
      return [v.id, v.labelBn, v.labelEn, v.fullName, v.email, v.expectedBn, v.expectedEn].some((field) =>
        field.toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery, vectors]);

  const copyAllJson = async () => {
    const ok = await copyToClipboard(JSON.stringify(filtered, null, 2));
    if (ok) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    }
    showToast(
      ok
        ? bn ? `${bnNumber(filtered.length, language)}টি পেলোড JSON কপি হয়েছে।` : `Copied ${filtered.length} payloads as JSON.`
        : bn ? 'কপি করা যায়নি।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const copyPayloadJson = async (v: GeneratedVector) => {
    const ok = await copyToClipboard(
      JSON.stringify(
        { full_name: v.fullName, email: v.email, password: v.password, age: Number(v.age), role: v.role },
        null,
        2
      )
    );
    if (ok) {
      setCopiedId(v.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === v.id ? null : prev)), 1600);
    }
    showToast(
      ok
        ? bn ? `${v.id} JSON কপি হয়েছে।` : `Copied ${v.id} JSON.`
        : bn ? 'কপি করা যায়নি।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const downloadDataset = (format: 'json' | 'csv') => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'json') {
      const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sqa-test-data-${stamp}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const header = ['id', 'category', 'full_name', 'email', 'password', 'age', 'role', 'expected'].map(csvCell).join(',');
      const rows = filtered.map((v) =>
        [v.id, v.category, v.fullName, v.email, v.password, v.age, v.role, bn ? v.expectedBn : v.expectedEn]
          .map(csvCell)
          .join(',')
      );
      const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sqa-test-data-${stamp}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast(bn ? `টেস্ট ডেটা ${format.toUpperCase()} ডাউনলোড হয়েছে।` : `Exported test dataset as ${format.toUpperCase()}.`);
  };

  return (
    <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              {bn
                ? 'টেস্ট ডেটা ও বাউন্ডারি পেলোড ফ্যাক্টরি (Test Data Factory)'
                : 'Test Data & Boundary Payload Factory'}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {bn
              ? 'ইউনিক ইমেইল, BVA সীমামান, বাংলা ইউনিকোড, নেগেটিভ এবং XSS/SQLi টেস্ট পেলোড তৈরি করে সরাসরি মডিউল ০১-এ ইনজেক্ট করুন।'
              : 'Generate unique valid, BVA, Unicode, negative & security payloads and inject them straight into Module 01 or export as CSV/JSON.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSeed(Date.now());
              showToast(bn ? 'নতুন ইউনিক টেস্ট ডেটা সিড তৈরি হয়েছে।' : 'Generated fresh unique test seed.', 'info');
            }}
            className="sqa-surface inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'নতুন ডেটা তৈরি' : 'Regenerate Seed'}</span>
          </button>
          <button
            type="button"
            onClick={copyAllJson}
            className="sqa-surface inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
          >
            {copiedAll ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            )}
            <span>{copiedAll ? (bn ? 'সব কপি হয়েছে' : 'Copied All') : bn ? 'সব JSON কপি' : 'Copy All JSON'}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadDataset('json')}
            className="sqa-surface inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => downloadDataset('csv')}
            className="sqa-surface inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Category Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
          {(
            [
              ['all', bn ? 'সব' : 'All'],
              ['valid', bn ? 'বৈধ' : 'Valid'],
              ['bva', 'BVA'],
              ['unicode-negative', bn ? 'নেগেটিভ / ইউনিকোড' : 'Negative & Unicode'],
              ['security', bn ? 'নিরাপত্তা প্রোব' : 'Security Probes'],
            ] as const
          ).map(([key, label]) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="tdf-category-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="sqa-btn-primary absolute inset-0 rounded-lg"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={bn ? 'পেলোড খুঁজুন' : 'Filter test payloads'}
              placeholder={bn ? 'ভেক্টর খুঁজুন…' : 'Search vectors…'}
              className="sqa-input h-8 w-44 pl-8 pr-2.5 text-xs sm:w-52"
            />
          </div>
          <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {bnNumber(filtered.length, language)} {bn ? 'টি ভেক্টর' : 'vectors'}
          </span>
        </div>
      </div>

      {/* Generated Vectors Grid */}
      <div className="grid gap-3 @lg:grid-cols-2">
        {filtered.map((v) => {
          const catMeta =
            v.category === 'valid'
              ? { tone: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/25', Icon: CheckCircle2 }
              : v.category === 'bva'
              ? { tone: 'text-sky-600 dark:text-sky-400', border: 'border-sky-500/25', Icon: Gauge }
              : v.category === 'unicode-negative'
              ? { tone: 'text-amber-600 dark:text-amber-400', border: 'border-amber-500/25', Icon: AlertTriangle }
              : { tone: 'text-rose-600 dark:text-rose-400', border: 'border-rose-500/25', Icon: ShieldAlert };
          const CatIcon = catMeta.Icon;
          const isCopied = copiedId === v.id;
          return (
            <div
              key={v.id}
              className={`sqa-surface flex min-w-0 flex-col justify-between gap-3 rounded-xl border p-3.5 text-xs transition hover:border-[var(--accent)]/55 ${catMeta.border}`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--accent)]">
                    <CatIcon className={`h-3.5 w-3.5 shrink-0 ${catMeta.tone}`} aria-hidden="true" />
                    <span>{v.id}</span>
                  </span>
                  <span className={`font-mono text-[10px] font-bold uppercase tracking-wider ${catMeta.tone}`}>
                    {v.category}
                  </span>
                </div>
                <p className="font-bold">{bn ? v.labelBn : v.labelEn}</p>
                <div className="space-y-0.5 rounded-lg bg-[var(--bg-subtle)] p-2.5 font-mono text-[11px] break-all">
                  <div>name: {v.fullName}</div>
                  <div>email: {v.email}</div>
                  <div>age: {v.age} · pw: {v.password} · role: {v.role}</div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  <strong>{bn ? 'প্রত্যাশিত:' : 'Expected:'}</strong> {bn ? v.expectedBn : v.expectedEn}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyPayloadJson(v)}
                  className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  {isCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  )}
                  <span>{isCopied ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'JSON কপি' : 'Copy JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    injectTestUserToRegistration({
                      fullName: v.fullName,
                      email: v.email,
                      password: v.password,
                      age: v.age,
                      role: v.role,
                    });
                    showToast(
                      bn
                        ? `${v.id} মডিউল ০১ নিবন্ধন ফর্মে ইনজেক্ট হয়েছে।`
                        : `Injected ${v.id} into Module 01 Registration.`
                    );
                  }}
                  className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'নিবন্ধন ফর্মে বসান' : 'Inject to Module 01'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
