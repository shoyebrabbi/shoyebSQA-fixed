import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bug, Check, CheckCircle2, Copy, Eye, EyeOff, FlaskConical, HelpCircle, Play, XCircle } from 'lucide-react';
import { RBAC_PERMISSIONS } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard, createLocalId, getErrorMessage, isValidEmail } from '../../lib/formatters';
import { saveGuestField } from '../../lib/guestStorage';
import { supabase } from '../../lib/supabaseClient';
import type { SqaUser } from '../../types/sqa';

interface BvaCase {
  id: string;
  technique: 'BVA' | 'EP';
  fieldBn: string;
  fieldEn: string;
  name: string;
  email: string;
  password: string;
  age: string;
  displayValue: string;
  expectedValid: boolean;
}

const REG_BVA_CASES: BvaCase[] = [
  {
    id: 'BVA-01',
    technique: 'BVA',
    fieldBn: 'বয়স (নিম্ন সীমা - ১)',
    fieldEn: 'Age (Min - 1)',
    name: 'QA Boundary Low',
    email: 'bva.low@example.test',
    password: 'Sample123',
    age: '17',
    displayValue: '17',
    expectedValid: false,
  },
  {
    id: 'BVA-02',
    technique: 'BVA',
    fieldBn: 'বয়স (সর্বনিম্ন বৈধ)',
    fieldEn: 'Age (Lower Bound)',
    name: 'QA Min Valid',
    email: 'bva.min18@example.test',
    password: 'Sample123',
    age: '18',
    displayValue: '18',
    expectedValid: true,
  },
  {
    id: 'EP-01',
    technique: 'EP',
    fieldBn: 'বয়স (বৈধ মধ্যমান)',
    fieldEn: 'Age (Nominal Valid)',
    name: 'QA Nominal',
    email: 'ep.valid@example.test',
    password: 'Sample123',
    age: '35',
    displayValue: '35',
    expectedValid: true,
  },
  {
    id: 'BVA-03',
    technique: 'BVA',
    fieldBn: 'বয়স (সর্বোচ্চ বৈধ)',
    fieldEn: 'Age (Upper Bound)',
    name: 'QA Max Valid',
    email: 'bva.max60@example.test',
    password: 'Sample123',
    age: '60',
    displayValue: '60',
    expectedValid: true,
  },
  {
    id: 'BVA-04',
    technique: 'BVA',
    fieldBn: 'বয়স (ঊর্ধ্ব সীমা + ১)',
    fieldEn: 'Age (Max + 1)',
    name: 'QA Boundary High',
    email: 'bva.high@example.test',
    password: 'Sample123',
    age: '61',
    displayValue: '61',
    expectedValid: false,
  },
  {
    id: 'BVA-05',
    technique: 'BVA',
    fieldBn: 'পাসওয়ার্ড (< ৬ অক্ষর)',
    fieldEn: 'Password (Min - 1)',
    name: 'QA Short Pass',
    email: 'bva.pass5@example.test',
    password: 'Abc12',
    age: '24',
    displayValue: '"Abc12" (5 chars)',
    expectedValid: false,
  },
  {
    id: 'EP-02',
    technique: 'EP',
    fieldBn: 'ইমেইল (অবৈধ ফরম্যাট)',
    fieldEn: 'Email (Invalid Format)',
    name: 'QA Bad Email',
    email: 'invalid-email-format',
    password: 'Sample123',
    age: '24',
    displayValue: 'invalid-email-format',
    expectedValid: false,
  },
];

export const RegistrationModule: React.FC = () => {
  const {
    language,
    isGuestMode,
    users,
    setUsers,
    refreshDatabase,
    showToast,
    bugToggles,
    logBugShortcut,
    regPrefill,
    setRegPrefill,
    cmsText,
  } = useSqa();

  const bn = language === 'bn';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('');
  const [role, setRole] = useState('User');
  const [rbacRole, setRbacRole] = useState('User');
  const [saving, setSaving] = useState(false);
  const [savedUserId, setSavedUserId] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string>('');
  const [showHint, setShowHint] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [bvaChecked, setBvaChecked] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!regPrefill) return;
    setName(regPrefill.fullName);
    setEmail(regPrefill.email);
    setPassword(regPrefill.password);
    setAge(regPrefill.age);
    setRole(regPrefill.role || 'User');
    showToast(
      bn
        ? 'টেস্ট ডেটা ফ্যাক্টরি থেকে ফর্মের মান ইনজেক্ট করা হয়েছে।'
        : 'Test vector injected from Test Data Factory.',
      'info'
    );
    setRegPrefill(null);
  }, [regPrefill, setRegPrefill, bn, showToast]);

  const bvaResults = useMemo(() => {
    const minAge = bugToggles.age17Bypass ? 17 : 18;
    return REG_BVA_CASES.map((tc) => {
      const numericAge = Number(tc.age);
      const actualValid =
        tc.name.trim().length >= 2 &&
        isValidEmail(tc.email.trim()) &&
        tc.password.length >= 6 &&
        tc.password.length <= 12 &&
        Number.isInteger(numericAge) &&
        numericAge >= minAge &&
        numericAge <= 60;
      const passed = actualValid === tc.expectedValid;
      return { ...tc, actualValid, passed };
    });
  }, [bugToggles.age17Bypass]);

  const bvaPassCount = bvaResults.filter((r) => r.passed).length;

  // Live inline field validation status
  const minAgeBoundary = bugToggles.age17Bypass ? 17 : 18;
  const parsedAgeNum = Number(age);
  const nameValid = name.trim().length >= 2;
  const emailValid = isValidEmail(email.trim());
  const passwordValid = password.length >= 6 && password.length <= 12;
  const ageValid =
    age.trim() !== '' && Number.isInteger(parsedAgeNum) && parsedAgeNum >= minAgeBoundary && parsedAgeNum <= 60;

  const applyBvaCase = (tc: BvaCase) => {
    setName(tc.name);
    setEmail(tc.email.includes('@') ? `${tc.id.toLowerCase()}-${Date.now()}@example.test` : tc.email);
    setPassword(tc.password);
    setAge(tc.age);
    showToast(
      bn ? `${tc.id} টেস্ট ডেটা ফর্মে বসানো হয়েছে।` : `${tc.id} test vector applied to form.`,
      'info'
    );
  };

  const runBvaMatrix = () => {
    setBvaChecked(true);
    const failed = bvaResults.length - bvaPassCount;
    showToast(
      failed === 0
        ? bn
          ? `সব ${bnNumber(bvaResults.length, language)}টি BVA/EP কেস পাস করেছে।`
          : `All ${bvaResults.length} BVA/EP vectors passed.`
        : bn
        ? `${bnNumber(bvaPassCount, language)}/${bnNumber(bvaResults.length, language)} পাস · ${bnNumber(failed, language)}টি ডিফেক্ট শনাক্ত হয়েছে।`
        : `${bvaPassCount}/${bvaResults.length} passed · ${failed} defect detected.`,
      failed === 0 ? 'success' : 'error'
    );
  };

  const fillBuggySample = () => {
    setName('QA Sample');
    setEmail(`qa-${Date.now()}@example.test`);
    setPassword('Sample123');
    setAge('17');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const numericAge = Number(age);

    if (trimmedName.length < 2) {
      showToast(
        bn ? 'পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।' : 'Full name must be at least 2 characters.',
        'error'
      );
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      showToast(
        bn ? 'একটি বৈধ ইমেইল ঠিকানা লিখুন।' : 'Enter a valid email address.',
        'error'
      );
      return;
    }

    if (password.length < 6 || password.length > 12) {
      showToast(
        bn ? 'পাসওয়ার্ড ৬ থেকে ১২ অক্ষরের মধ্যে হতে হবে।' : 'Password must be 6 to 12 characters.',
        'error'
      );
      return;
    }

    const minAge = bugToggles.age17Bypass ? 17 : 18;
    if (!Number.isInteger(numericAge) || numericAge < minAge || numericAge > 60) {
      showToast(
        bn
          ? `বয়স ${minAge} থেকে ৬০-এর মধ্যে দিন।`
          : `Enter an age from ${minAge} to 60.`,
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const payload: SqaUser = {
        id: createLocalId(),
        full_name: name.trim(),
        email: email.trim(),
        age: numericAge,
        status: role,
        created_at: new Date().toISOString(),
      };

      let saved = payload;
      if (isGuestMode) {
        if (users.some((u) => u.email.trim().toLowerCase() === trimmedEmail.toLowerCase())) {
          throw new Error(
            bn ? 'এই ইমেইল দিয়ে ইতিমধ্যেই নিবন্ধন করা আছে।' : 'This email is already registered.'
          );
        }
        const next = [payload, ...users];
        saveGuestField('users', next);
        setUsers(next);
      } else {
        const { data, error } = await supabase
          .from('sqa_users')
          .insert({
            full_name: payload.full_name,
            email: payload.email,
            password: `AUTH_MANAGED_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            age: payload.age,
            status: payload.status,
          })
          .select('id, full_name, email, age, status')
          .single();
        if (error) throw error;
        saved = data as SqaUser;
      }

      setSavedUserId(String(saved.id));
      setResultMsg(
        bn
          ? `ব্যবহারকারী সংরক্ষিত হয়েছে · ভূমিকা: ${role}`
          : `User saved · Role: ${role}`
      );
      showToast(bn ? 'ব্যবহারকারী সফলভাবে সংরক্ষিত হয়েছে।' : 'User saved successfully.');
      await refreshDatabase();
    } catch (error) {
      const msg = getErrorMessage(error, 'Could not save user');
      setSavedUserId(null);
      setResultMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (bugToggles.resetNoOp) {
      const msg = bn
        ? 'ইচ্ছাকৃত বাগ: রিসেট বোতাম চাপলেও ফর্মের তথ্য অপরিবর্তিত রয়েছে।'
        : 'Intentional bug: Form values remain unchanged after clicking Reset.';
      setSavedUserId(null);
      setResultMsg(msg);
      showToast(msg, 'error');
      return;
    }
    setName('');
    setEmail('');
    setPassword('');
    setAge('');
    setRole('User');
    setSavedUserId(null);
    setResultMsg(bn ? 'ফর্ম পরিষ্কার করা হয়েছে।' : 'Form cleared.');
  };

  const copySavedId = async () => {
    if (!savedUserId) return;
    const ok = await copyToClipboard(savedUserId);
    if (ok) {
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    }
    showToast(
      ok
        ? bn ? 'User ID কপি হয়েছে।' : 'User ID copied.'
        : bn ? 'ক্লিপবোর্ডে কপি করা যায়নি।' : 'Could not copy to clipboard.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p
            data-cms-key="cms-reg-kicker"
            className="text-xs font-semibold text-[var(--accent)]"
          >
            {cmsText(
              'cms-reg-kicker',
              'কার্যকরী · নেগেটিভ · সীমামান · ভূমিকা',
              'Functional · Negative · Boundary · Roles'
            )}
          </p>
          <h2 data-cms-key="cms-reg-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-reg-title', 'ব্যবহারকারী নিবন্ধন পরীক্ষা', 'User Registration Testing')}
          </h2>
          <p data-cms-key="cms-reg-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-reg-desc',
              'ইনপুট যাচাই, সীমামান বিশ্লেষণ (Boundary Value Analysis) এবং ভূমিকা-ভিত্তিক প্রবেশাধিকার (RBAC) অনুশীলন করুন।',
              'Practice input validation, Boundary Value Analysis, and role-based access control (RBAC).'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'বাগ হান্ট ইঙ্গিত' : 'Bug Hunt Hint'}</span>
          </button>
          <button
            type="button"
            onClick={fillBuggySample}
            data-button-cms-key="btn-fill-buggy-registration"
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bn ? 'নমুনা বাগ ইনপুট দিন (বয়স ১৭)' : 'Fill Buggy Input (Age 17)'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              logBugShortcut({
                requirementId: 'REQ-01',
                module: 'Registration',
                title: bn
                  ? '১৭ বছর বয়সের সীমা যাচাই এড়িয়ে যায়'
                  : 'Age 17 bypasses registration boundary validation',
                severity: 'Major',
                steps: bn
                  ? 'সঠিক নাম, ইমেইল ও পাসওয়ার্ড দিয়ে বয়স ১৭ লিখে জমা দিন।'
                  : 'Enter valid name, email, password and age 17, then submit.',
                expected: bn
                  ? '১৮ বছরের কম বয়স স্পষ্ট বার্তাসহ প্রত্যাখ্যাত হবে।'
                  : 'Age below 18 is rejected with a clear validation message.',
                actual: bn
                  ? 'ক্লায়েন্ট যাচাই ১৭ বছর বয়স গ্রহণ করে।'
                  : 'Age 17 is accepted by client-side validation.',
              })
            }
            data-button-cms-key="btn-log-bug-registration"
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            <Bug className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bn ? 'এই বাগটি রিপোর্ট করুন' : 'Log This Bug'}</span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {showHint && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="sqa-surface rounded-xl border border-[var(--accent)]/40 p-4 text-xs leading-relaxed">
              <p className="font-bold text-[var(--accent)]">
                {bn ? 'QA অনুশীলন নির্দেশিকা (REQ-01):' : 'QA Practice Hint (REQ-01):'}
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-muted)]">
                <li>
                  {bn
                    ? '১) নিয়ম হলো বয়স ১৮–৬০ হতে হবে। "নমুনা বাগ ইনপুট দিন (বয়স ১৭)" চেপে সাবমিট করলে দেখবেন এটি ১৭ বছর গ্রহণ করছে।'
                    : '1) Requirement states Age must be 18–60. Click "Fill Buggy Input (Age 17)" and submit to reproduce the boundary bypass.'}
                </li>
                <li>
                  {bn
                    ? '২) ফর্মে কিছু লিখে "ফর্ম রিসেট করুন" বাটনে ক্লিক করে দেখুন ইনপুটগুলো পরিষ্কার হয় কিনা।'
                    : '2) Type values in the inputs and click "Reset Form" to verify the reset defect.'}
                </li>
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid items-start gap-6 @lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <form onSubmit={handleSubmit} noValidate className="@container sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <h3 className="text-sm font-bold">
              {bn ? 'ব্যবহারকারী নিবন্ধন ফর্ম' : 'Registration Form'}
            </h3>
            <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
              REQ-01 · BVA
            </span>
          </div>

          <div className="grid gap-4 @md:grid-cols-2">
            <label className="block min-w-0 text-xs font-semibold">
              <span className="flex items-center justify-between gap-2 text-[var(--text-primary)]">
                <span>{bn ? 'পূর্ণ নাম (Full Name)' : 'Full Name'}</span>
                {name.length > 0 && (
                  <span className={`inline-flex items-center gap-1 font-mono text-[10px] ${nameValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {nameValid ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <XCircle className="h-3 w-3" aria-hidden="true" />}
                    <span>{nameValid ? 'OK' : '≥2'}</span>
                  </span>
                )}
              </span>
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={bn ? 'যেমন: শোয়েব রাব্বি' : 'e.g., Shoyeb Rabbi'}
                className="sqa-input mt-1.5 h-[42px] w-full min-w-0 px-3.5 text-sm font-normal"
              />
            </label>

            <label className="block min-w-0 text-xs font-semibold">
              <span className="flex items-center justify-between gap-2 text-[var(--text-primary)]">
                <span>{bn ? 'ইমেইল (Email)' : 'Email'}</span>
                {email.length > 0 && (
                  <span className={`inline-flex items-center gap-1 font-mono text-[10px] ${emailValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {emailValid ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <XCircle className="h-3 w-3" aria-hidden="true" />}
                    <span>{emailValid ? 'Valid' : 'Format'}</span>
                  </span>
                )}
              </span>
              <input
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="sqa-input mt-1.5 h-[42px] w-full min-w-0 px-3.5 text-sm font-normal"
              />
            </label>

            <label className="block min-w-0 text-xs font-semibold">
              <span className="flex items-center justify-between gap-2 text-[var(--text-primary)]">
                <span>{bn ? 'পাসওয়ার্ড (৬–১২ অক্ষর)' : 'Password (6–12 chars)'}</span>
                {password.length > 0 && (
                  <span className={`inline-flex items-center gap-1 font-mono text-[10px] tabular-nums ${passwordValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {passwordValid ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <XCircle className="h-3 w-3" aria-hidden="true" />}
                    <span>{password.length}/12</span>
                  </span>
                )}
              </span>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  maxLength={12}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={bn ? '৬ থেকে ১২ অক্ষর' : '6 to 12 characters'}
                  className="sqa-input h-[42px] w-full min-w-0 pl-3.5 pr-10 text-sm font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? (bn ? 'পাসওয়ার্ড লুকান' : 'Hide password') : bn ? 'পাসওয়ার্ড দেখুন' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </div>
            </label>

            <label className="block min-w-0 text-xs font-semibold">
              <span className="flex items-center justify-between gap-2 text-[var(--text-primary)]">
                <span>{bn ? 'বয়স (Age · ১৮–৬০)' : 'Age (18–60)'}</span>
                {age.length > 0 && (
                  <span className={`inline-flex items-center gap-1 font-mono text-[10px] tabular-nums ${ageValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {ageValid ? <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> : <XCircle className="h-3 w-3" aria-hidden="true" />}
                    <span>{ageValid ? 'In Range' : 'BVA Fail'}</span>
                  </span>
                )}
              </span>
              <input
                type="number"
                required
                max={60}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder={bn ? '১৮–৬০' : '18–60'}
                className="sqa-input mt-1.5 h-[42px] w-full min-w-0 px-3.5 text-sm font-normal"
              />
            </label>

            {/* Interactive Visual BVA Boundary Scale Bar */}
            <div className="sqa-surface rounded-xl p-3 @md:col-span-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[var(--text-muted)]">
                  {bn ? 'ইন্টারেক্টিভ BVA বয়স সীমা স্কেল (ক্লিক করে পরীক্ষা করুন):' : 'Interactive BVA Age Boundary Scale (click to test):'}
                </span>
                <span className="font-mono text-[10px] text-[var(--accent)]">
                  {bugToggles.age17Bypass
                    ? bn ? 'বাগ সক্রিয়: ১৭ অনুমোদিত' : 'Bug Active: 17 Allowed'
                    : bn ? 'নিয়ম: ১৮–৬০ বৈধ' : 'Spec: 18–60 Valid'}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 font-mono text-[11px]">
                {[
                  { val: '16', label: '16', zone: 'invalid' },
                  { val: '17', label: '17', zone: bugToggles.age17Bypass ? 'bug' : 'invalid' },
                  { val: '18', label: '18', zone: 'valid' },
                  { val: '35', label: '35', zone: 'valid' },
                  { val: '60', label: '60', zone: 'valid' },
                  { val: '61', label: '61', zone: 'invalid' },
                ].map((pt) => {
                  const selected = age.trim() === pt.val;
                  const zoneClass =
                    pt.zone === 'valid'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : pt.zone === 'bug'
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                  return (
                    <button
                      key={pt.val}
                      type="button"
                      onClick={() => setAge(pt.val)}
                      className={`rounded-lg border py-1.5 text-center font-bold transition ${zoneClass} ${
                        selected ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)] scale-[1.03]' : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      {pt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 text-xs font-semibold @md:col-span-2">
              <span className="block text-[var(--text-primary)]">{bn ? 'ব্যবহারকারীর ভূমিকা (Role)' : 'User Role'}</span>
              <div
                role="group"
                aria-label={bn ? 'ব্যবহারকারীর ভূমিকা' : 'User Role'}
                className="sqa-surface mt-1.5 grid grid-cols-3 gap-1 rounded-xl p-1"
              >
                {(
                  [
                    { value: 'User', bn: 'User (ব্যবহারকারী)', en: 'User' },
                    { value: 'QA', bn: 'QA (পরীক্ষক)', en: 'QA' },
                    { value: 'Admin', bn: 'Admin (প্রশাসক)', en: 'Admin' },
                  ] as const
                ).map((item) => {
                  const active = role === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setRole(item.value)}
                      className={`relative rounded-lg px-2 py-2 text-xs font-bold transition-colors ${
                        active
                          ? 'text-white'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="reg-role-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                          className="sqa-btn-primary absolute inset-0 rounded-lg"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 truncate block">{bn ? item.bn : item.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1 @md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                data-button-cms-key="btn-save-user"
                className="sqa-btn-primary h-[42px] w-full sm:w-auto rounded-xl px-5 text-sm font-bold disabled:opacity-60"
              >
                {saving
                  ? bn
                    ? 'সংরক্ষণ হচ্ছে…'
                    : 'Saving…'
                  : bn
                  ? 'ব্যবহারকারী সংরক্ষণ করুন'
                  : 'Save User'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                data-button-cms-key="btn-reset-registration"
                className="sqa-surface h-[42px] w-full sm:w-auto rounded-xl px-5 text-sm font-semibold"
              >
                {bn ? 'ফর্ম রিসেট করুন' : 'Reset Form'}
              </button>
            </div>
          </div>
        </form>

        <aside className="min-w-0 w-full space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <strong>
              {bn
                ? bugToggles.age17Bypass || bugToggles.resetNoOp
                  ? 'ইচ্ছাকৃত বাগ (সক্রিয়): '
                  : 'বাগ ফিক্স মোড: '
                : bugToggles.age17Bypass || bugToggles.resetNoOp
                ? 'Intentional bugs (Active): '
                : 'Bug-fix mode: '}
            </strong>
            {bugToggles.age17Bypass || bugToggles.resetNoOp
              ? bn
                ? '১৭ বছর বয়সের সীমার নিচের মানটি জাভাস্ক্রিপ্ট যাচাই এড়িয়ে সংরক্ষণের চেষ্টা করে এবং রিসেট বোতাম ইনপুট পরিষ্কার করে না (অ্যাডমিন কন্ট্রোল থেকে টগল করা যায়)।'
                : 'Age 17 bypasses client validation and Reset does not clear inputs (toggleable in Admin Control).'
              : bn
              ? 'অ্যাডমিন কন্ট্রোল থেকে বাগগুলো বন্ধ করা হয়েছে: এখন বয়স ≥ ১৮ বাধ্যতামূলক এবং রিসেট বোতাম সঠিকভাবে কাজ করছে।'
              : 'Intentional bugs are disabled: Age ≥ 18 is enforced and Reset clears all inputs.'}
          </div>

          <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5">
            <h3 className="text-sm font-bold">
              {bn ? 'RBAC ও Role Simulator' : 'RBAC & Role Simulator'}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {bn
                ? 'ভূমিকা বেছে অনুমতির নমুনা দেখুন (শুধু UI অনুকরণ)।'
                : 'Choose a role to preview permissions (UI simulation only).'}
            </p>
            <div
              role="group"
              aria-label={bn ? 'Simulator-এর ভূমিকা' : 'Simulator role'}
              className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1"
            >
              {(
                [
                  { value: 'User', bn: 'User', en: 'User' },
                  { value: 'QA', bn: 'QA', en: 'QA' },
                  { value: 'Admin', bn: 'Admin', en: 'Admin' },
                ] as const
              ).map((r) => {
                const active = rbacRole === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setRbacRole(r.value)}
                    className={`relative rounded-lg py-1.5 text-xs font-semibold transition ${
                      active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="rbac-role-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="sqa-btn-primary absolute inset-0 rounded-lg"
                      />
                    )}
                    <span className="relative z-10">{bn ? r.bn : r.en}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
              {RBAC_PERMISSIONS.map((perm) => {
                const allowed = perm.roles.includes(rbacRole);
                return (
                  <div key={perm.key} className="flex items-center justify-between gap-2 py-2 first:pt-1 last:pb-0">
                    <span className="min-w-0 text-[var(--text-muted)]">{bn ? perm.bn : perm.en}</span>
                    <span
                      className={`shrink-0 font-semibold ${
                        allowed
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {allowed ? (bn ? '✓ অনুমোদিত' : '✓ Allowed') : bn ? '× অনুমোদিত নয়' : '× Denied'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            aria-live="polite"
            className="sqa-subtle min-w-0 rounded-xl p-4 text-xs leading-relaxed"
          >
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {bn ? 'সংরক্ষণের ফলাফল' : 'Submission Result'}
            </p>
            <p className="break-words font-medium">
              {resultMsg ||
                (bn ? 'সংরক্ষণের ফল এখানে দেখা যাবে।' : 'The save result will appear here.')}
            </p>
            {savedUserId && (
              <div className="mt-2.5 flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[11px]">{savedUserId}</code>
                <button
                  type="button"
                  onClick={copySavedId}
                  className={`inline-flex shrink-0 items-center gap-1 font-semibold transition ${
                    copiedId
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[var(--accent)] hover:underline'
                  }`}
                >
                  {copiedId ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                  <span>{copiedId ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'আইডি কপি' : 'Copy ID'}</span>
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* BVA & Equivalence Partitioning Matrix */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold">
              {bn
                ? 'সীমামান বিশ্লেষণ (BVA) ও ইকুইভ্যালেন্স পার্টিশনিং (EP) ম্যাট্রিক্স'
                : 'Boundary Value Analysis (BVA) & Equivalence Partitioning Matrix'}
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {bn
                ? 'যেকোনো টেস্ট ভেক্টর এক ক্লিকে ফর্মে বসিয়ে পরীক্ষা করুন অথবা একসাথে সবগুলো যাচাই করুন।'
                : 'Apply any test vector directly into the form above or run automated verification across all partitions.'}
            </p>
          </div>
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
            {bvaChecked && (
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                {bnNumber(bvaPassCount, language)} / {bnNumber(bvaResults.length, language)}{' '}
                {bn ? 'পাস' : 'passed'}
              </span>
            )}
            <button
              type="button"
              onClick={runBvaMatrix}
              className="sqa-btn-primary inline-flex min-h-9 h-auto py-1.5 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{bn ? 'সব BVA/EP যাচাই করুন' : 'Verify All BVA/EP'}</span>
            </button>
          </div>
        </div>

        {bvaChecked && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.round((bvaPassCount / bvaResults.length) * 100)}%` }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full ${
                bvaPassCount === bvaResults.length ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
          </div>
        )}

        <div className="sqa-scroll max-h-[380px] overflow-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-3 font-semibold">ID · Type</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'ক্ষেত্র ও পার্টিশন' : 'Field & Partition'}</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'ইনপুট মান' : 'Input Value'}</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'প্রত্যাশিত ফল' : 'Expected'}</th>
                <th className="py-2 pr-3 font-semibold">{bn ? 'যাচাই অবস্থা' : 'Verification'}</th>
                <th className="py-2 font-semibold text-right">{bn ? 'কাজ' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {bvaResults.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-[var(--bg-surface)]/70">
                  <td className="py-2.5 pr-3 font-mono font-semibold text-[var(--accent)] whitespace-nowrap">
                    {row.id} · {row.technique}
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{bn ? row.fieldBn : row.fieldEn}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums">{row.displayValue}</td>
                  <td className="py-2.5 pr-3">
                    {row.expectedValid
                      ? bn ? 'গ্রহণ (Accept)' : 'Accept'
                      : bn ? 'প্রত্যাখ্যান (Reject)' : 'Reject'}
                  </td>
                  <td className="py-2.5 pr-3">
                    {!bvaChecked ? (
                      <span className="text-[var(--text-muted)]">{bn ? 'অপেক্ষমাণ' : 'Not run'}</span>
                    ) : row.passed ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'পাস' : 'PASS'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'ডিফেক্ট (বাগ)' : 'DEFECT'}</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyBvaCase(row)}
                        className="sqa-surface rounded-md px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--accent)]"
                      >
                        {bn ? 'ফর্মে বসান' : 'Apply'}
                      </button>
                      {bvaChecked && !row.passed && (
                        <button
                          type="button"
                          onClick={() =>
                            logBugShortcut({
                              requirementId: 'REQ-01',
                              module: 'Registration',
                              title: bn
                                ? `${row.id}: ${row.fieldBn} (${row.displayValue}) নিয়ম ভঙ্গ করছে`
                                : `${row.id}: ${row.fieldEn} (${row.displayValue}) violates rule`,
                              severity: 'Major',
                              steps: `Apply test vector ${row.id} (${row.displayValue}) and submit Registration form.`,
                              expected: row.expectedValid ? 'Accepted' : 'Rejected with validation error',
                              actual: row.actualValid ? 'Accepted invalid boundary value' : 'Unexpectedly rejected',
                            })
                          }
                          className="rounded-md border border-rose-500/40 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                        >
                          {bn ? 'বাগ লগ' : 'Log Bug'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
