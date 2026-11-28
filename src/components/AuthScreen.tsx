import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
} from 'lucide-react';
import sqaLabHero from '../assets/images/sqa_lab_hero.svg';
import { AUTH_REDIRECT_URL, THEMES } from '../config/sqaConfig';
import { useSqa } from '../context/SqaContext';
import { getErrorMessage } from '../lib/formatters';
import { supabase } from '../lib/supabaseClient';
import type { ThemeName } from '../types/sqa';
import { BrandTitle } from './BrandTitle';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthScreen: React.FC = () => {
  const {
    language,
    toggleLanguage,
    theme,
    setTheme,
    appearance,
    toggleAppearance,
    isAdmin,
    siteSettings,
    componentStyles,
    enterGuestMode,
    cmsText,
  } = useSqa();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const bn = language === 'bn';
  const themeLocked = siteSettings.lock_theme && !isAdmin;
  const languageLocked = siteSettings.lock_language && !isAdmin;

  const welcomeNotice = cmsText(
    'cms-auth-welcome',
    'স্বাগতম! লগইন ছাড়াই সব ১১টি SQA মডিউল পরীক্ষা করতে নিচের Guest Mode বাটনে ক্লিক করুন।',
    'Welcome! Click Guest Mode below to explore and test all 11 SQA modules without login.'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setMessage({
        text: bn ? 'ইমেইল ও পাসওয়ার্ড দিন।' : 'Enter your email and password.',
        isError: true,
      });
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      setMessage({ text: bn ? 'পূর্ণ নাম দিন।' : 'Enter your full name.', isError: true });
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setMessage({
        text: bn ? 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.',
        isError: true,
      });
      return;
    }

    setLoading(true);
    setMessage(null);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: AUTH_REDIRECT_URL,
          },
        });
        if (error) throw error;
        setMessage({
          text: data.session
            ? bn
              ? 'অ্যাকাউন্ট তৈরি হয়েছে। এখন প্রবেশ করা যাচ্ছে…'
              : 'Account created. Signing you in…'
            : bn
            ? 'ইমেইল নিশ্চিতকরণ লিংক পাঠানো হয়েছে। ইমেইল নিশ্চিত করে লগইন করুন।'
            : 'A confirmation link was sent. Confirm your email, then sign in.',
          isError: false,
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        setMessage({
          text: bn ? 'লগইন সফল হয়েছে।' : 'Signed in successfully.',
          isError: false,
        });
      }
    } catch (error) {
      const msg = getErrorMessage(error, 'Authentication failed');
      let friendly = msg;
      if (/invalid login credentials/i.test(msg)) {
        friendly = bn
          ? 'লগইন ব্যর্থ হয়েছে। ইমেইল ও পাসওয়ার্ড যাচাই করুন।'
          : 'Sign-in failed. Check your email and password.';
      } else if (/already registered|user already exists/i.test(msg)) {
        friendly = bn
          ? 'এই ইমেইল দিয়ে অ্যাকাউন্ট আছে। লগইন করুন অথবা পাসওয়ার্ড পুনরুদ্ধার করুন।'
          : 'An account already exists for this email. Sign in or reset your password.';
      } else if (/email not confirmed/i.test(msg)) {
        friendly = bn
          ? 'ইমেইল নিশ্চিত করা হয়নি। নিশ্চিতকরণ ইমেইল আবার পাঠান।'
          : 'Email has not been confirmed. Resend the confirmation email.';
      }
      setMessage({ text: friendly, isError: true });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setMessage({
        text: bn
          ? 'পাসওয়ার্ড পুনরুদ্ধারের জন্য প্রথমে ইমেইল লিখুন।'
          : 'Enter your email first to reset your password.',
        isError: true,
      });
      return;
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);
      if (error) throw error;
      setMessage({
        text: bn
          ? 'পাসওয়ার্ড পুনরুদ্ধারের লিংক পাঠানো হয়েছে। আপনার ইমেইল দেখুন।'
          : 'A password reset link was sent. Check your email.',
        isError: false,
      });
    } catch (error) {
      setMessage({
        text: getErrorMessage(error, 'Password reset failed'),
        isError: true,
      });
    }
  };

  const handleResendConfirmation = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setMessage({
        text: bn
          ? 'নিশ্চিতকরণ ইমেইল পাঠানোর জন্য প্রথমে ইমেইল লিখুন।'
          : 'Enter your email first to resend the confirmation link.',
        isError: true,
      });
      return;
    }
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: trimmedEmail,
        options: { emailRedirectTo: AUTH_REDIRECT_URL },
      });
      if (error) throw error;
      setMessage({
        text: bn
          ? 'নতুন নিশ্চিতকরণ লিংক পাঠানো হয়েছে। আপনার ইমেইল দেখুন।'
          : 'A new confirmation link was sent. Check your email.',
        isError: false,
      });
    } catch (error) {
      setMessage({
        text: getErrorMessage(error, 'Could not resend confirmation email'),
        isError: true,
      });
    }
  };

  return (
    <section
      id="auth-screen"
      aria-labelledby="auth-heading"
      className="relative flex min-h-screen min-h-[100dvh] items-center justify-center px-3 py-2.5 sm:px-5 sm:py-3.5 lg:px-8 lg:py-3"
    >
      <div className="sqa-instrument-deck w-full max-w-6xl overflow-hidden rounded-2xl sm:rounded-3xl">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-[1.12fr_0.88fr]">
          {/* Left Studio Showcase Column */}
          <div className="sqa-subtle flex min-w-0 flex-col justify-between gap-2.5 border-b border-[var(--border-subtle)] p-4 sm:gap-3 sm:p-5 lg:border-b-0 lg:border-r lg:p-5 xl:p-6 2xl:p-7">
            <div className="space-y-2.5 sm:space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  data-cms-key="cms-auth-kicker"
                  className="font-mono text-[11px] font-semibold tracking-wide text-[var(--accent)] sm:text-xs"
                >
                  {cmsText(
                    'cms-auth-kicker',
                    'SUPABASE AUTH · LIVE SQA SANDBOX',
                    'SUPABASE AUTH · LIVE SQA SANDBOX'
                  )}
                </p>
                <PWAInstallButton language={language} />
              </div>

              <div>
                <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl 2xl:text-[1.8rem] 2xl:leading-[1.18] break-words">
                  <BrandTitle
                    language={language}
                    componentStyles={componentStyles}
                    themeOverrides={siteSettings.theme_overrides}
                    isDark={appearance === 'dark'}
                  />
                </h2>
                <p
                  data-cms-key="cms-auth-subtitle"
                  className="mt-1 max-w-xl text-xs sm:text-[13px] leading-snug text-[var(--text-muted)]"
                >
                  {cmsText(
                    'cms-auth-subtitle',
                    'বাস্তবসম্মত SQA অনুশীলন, ইচ্ছাকৃত ডিফেক্ট হান্ট, REST API ও AI QA কো-পাইলট প্ল্যাটফর্ম।',
                    'Enterprise QA practice platform with intentional defects, live REST API, PostgreSQL, and AI QA Copilot.'
                  )}
                </p>
              </div>

              {/* Architectural Workbench Visual Frame (Sleek height so laptop viewports stay single-screen) */}
              <div className="relative aspect-[21/9] min-h-[124px] max-h-[150px] sm:max-h-[144px] xl:max-h-[150px] 2xl:max-h-[188px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src={sqaLabHero}
                    alt={
                      bn
                        ? 'সফটওয়্যার কোয়ালিটি অ্যাসিউরেন্স ওয়ার্কবেঞ্চ ইলাস্ট্রেশন'
                        : 'Software Quality Assurance Engineering Workbench'
                    }
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950 p-4 text-center text-slate-200">
                    <ShieldCheck className="h-8 w-8 text-teal-400" aria-hidden="true" />
                    <span className="text-xs font-semibold">SQA A to Z Live Testing Studio</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                <div className="absolute inset-x-3.5 bottom-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-medium leading-tight text-slate-200 sm:bottom-3 sm:text-[11px]">
                  <span className="min-w-0 break-words">
                    {bn
                      ? '১১টি ইন্টার‌্যাকটিভ মডিউল · BVA · API ফাজিং · SQL · WCAG'
                      : '11 Interactive Modules · BVA · API Fuzzing · SQL · WCAG'}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-teal-300">A–Z QA Workbench</span>
                </div>
              </div>

              {/* Clean 2x2 Capability Grid */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="sqa-surface flex items-start gap-2 rounded-xl p-2 xl:p-2.5">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">{bn ? '১১টি SQA মডিউল' : '11 QA Lab Modules'}</p>
                    <p className="mt-0.5 text-[11px] leading-tight text-[var(--text-muted)]">
                      {bn ? 'BVA, Decision Table ও RTM' : 'BVA, Decision Table & RTM'}
                    </p>
                  </div>
                </div>
                <div className="sqa-surface flex items-start gap-2 rounded-xl p-2 xl:p-2.5">
                  <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">{bn ? 'Express + PostgreSQL API' : 'Express + PostgreSQL API'}</p>
                    <p className="mt-0.5 text-[11px] leading-tight text-[var(--text-muted)]">
                      {bn ? 'ফাজিং, EXPLAIN ও Idempotency' : 'Fuzzing, EXPLAIN & Idempotency'}
                    </p>
                  </div>
                </div>
                <div className="sqa-surface flex items-start gap-2 rounded-xl p-2 xl:p-2.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">{bn ? 'বাগ লাইফসাইকেল ও CI গেট' : 'Defects & CI Quality Gate'}</p>
                    <p className="mt-0.5 text-[11px] leading-tight text-[var(--text-muted)]">
                      {bn ? 'Evidence, Jira/GitHub ও Sign-off' : 'Evidence, Jira/GitHub & Sign-off'}
                    </p>
                  </div>
                </div>
                <div className="sqa-surface flex items-start gap-2 rounded-xl p-2 xl:p-2.5">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">{bn ? 'Playwright ও AI কো-পাইলট' : 'Playwright & AI Copilot'}</p>
                    <p className="mt-0.5 text-[11px] leading-tight text-[var(--text-muted)]">
                      {bn ? 'লাইভ কোড জেনারেটর ও স্ক্যানার' : 'Live Code Generator & Scanner'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5">
              {siteSettings.guest_enabled !== false && (
                <>
                  <p
                    role="status"
                    data-cms-key="cms-auth-welcome"
                    className="text-xs font-medium leading-snug text-[var(--text-primary)]"
                  >
                    {welcomeNotice}
                  </p>
                  <button
                    id="guest-mode-button"
                    type="button"
                    onClick={enterGuestMode}
                    data-button-cms-key="btn-guest-mode-button"
                    className="sqa-btn-primary group inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold shadow-sm transition-shadow hover:shadow-md"
                  >
                    <span>
                      {bn
                        ? 'লগইন ছাড়াই পরীক্ষা করুন (Guest Mode)'
                        : 'Test Without Login (Guest Mode)'}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                  <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                    {bn
                      ? 'গেস্ট মোডে ব্রাউজার ট্যাব খোলা থাকা পর্যন্ত সব ডেটা নিরাপদে সংরক্ষিত থাকবে এবং CSV/রিপোর্ট এক্সপোর্ট করতে পারবেন।'
                      : 'Guest Mode keeps all your test records locally in this browser tab with full CSV & report export.'}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Right Auth Form Column */}
          <div className="flex min-w-0 flex-col justify-between p-4 sm:p-5 lg:p-5 xl:p-6 2xl:p-7">
            {/* Compact Utility Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                disabled={themeLocked}
                onClick={toggleAppearance}
                data-button-cms-key="btn-auth-appearance"
                aria-pressed={appearance === 'light'}
                className="sqa-subtle inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {appearance === 'dark' ? (
                  <Sun className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {bn
                    ? appearance === 'dark'
                      ? 'দিন'
                      : 'রাত'
                    : appearance === 'dark'
                    ? 'Light'
                    : 'Dark'}
                </span>
              </button>

              <button
                type="button"
                disabled={languageLocked}
                onClick={toggleLanguage}
                data-button-cms-key="btn-auth-language"
                aria-label={bn ? 'ভাষা পরিবর্তন (BN / EN)' : 'Switch Language (BN / EN)'}
                className="sqa-subtle inline-flex min-h-[38px] items-center gap-0.5 rounded-lg p-1 font-mono text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {(['bn', 'en'] as const).map((langKey) => {
                  const active = language === langKey;
                  return (
                    <span
                      key={langKey}
                      className={`relative rounded-md px-2 py-1 text-[11px] font-bold uppercase transition-colors ${
                        active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-lang-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="sqa-surface absolute inset-0 rounded-md shadow-xs"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{langKey}</span>
                    </span>
                  );
                })}
              </button>

              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] pl-2.5 pr-1">
                <span
                  className="h-3 w-3 shrink-0 rounded-full border border-white/30 shadow-xs"
                  style={{ backgroundColor: THEMES[theme].background }}
                  aria-hidden="true"
                />
                <select
                  aria-label={bn ? 'রঙের থিম নির্বাচন করুন' : 'Choose a color theme'}
                  disabled={themeLocked}
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ThemeName)}
                  className="min-h-[36px] max-w-full min-w-0 bg-transparent px-1.5 text-xs font-medium outline-none disabled:opacity-50"
                >
                  {(Object.keys(THEMES) as ThemeName[]).map((key) => (
                    <option key={key} value={key} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      {bn ? THEMES[key].bn : THEMES[key].en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="my-auto py-3.5 lg:py-3 space-y-4">
              {/* Segmented Login / Signup Switch */}
              <div className="sqa-subtle inline-grid w-full grid-cols-2 gap-1 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setMessage(null);
                  }}
                  className={`relative min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    mode === 'login'
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode === 'login' && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="sqa-surface absolute inset-0 rounded-lg shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{bn ? 'সাইন ইন' : 'Sign In'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setMessage(null);
                  }}
                  className={`relative min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    mode === 'signup'
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode === 'signup' && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="sqa-surface absolute inset-0 rounded-lg shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{bn ? 'নিবন্ধন' : 'Create Account'}</span>
                </button>
              </div>

              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'নিরাপদ প্রবেশ' : 'Secure Access'}</span>
                </div>
                <h1 id="auth-heading" className="mt-1 text-xl font-extrabold sm:text-2xl">
                  {mode === 'signup'
                    ? bn
                      ? 'নতুন অ্যাকাউন্ট তৈরি'
                      : 'Create account'
                    : bn
                    ? 'অ্যাকাউন্টে প্রবেশ করুন'
                    : 'Sign in to workspace'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  {mode === 'signup'
                    ? bn
                      ? 'লাইভ ডাটাবেস সিঙ্ক ও অ্যাডমিন সুবিধার জন্য নিবন্ধন করুন।'
                      : 'Register for live Supabase database persistence.'
                    : bn
                    ? 'আপনার ইমেইল ও পাসওয়ার্ড দিয়ে সরাসরি ডাটাবেসে প্রবেশ করুন।'
                    : 'Use your credentials to connect to the live database.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'signup' && (
                  <label className="block text-xs font-semibold">
                    <span>{bn ? 'পূর্ণ নাম' : 'Full Name'}</span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={bn ? 'আপনার পূর্ণ নাম' : 'Your full name'}
                      className="sqa-input mt-1 w-full px-3.5 py-2 text-sm font-normal"
                    />
                  </label>
                )}

                <label className="block text-xs font-semibold">
                  <span>{bn ? 'ইমেইল' : 'Email'}</span>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="sqa-input mt-1 w-full px-3.5 py-2 text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold">
                  <span>{bn ? 'পাসওয়ার্ড' : 'Password'}</span>
                  <div className="relative mt-1">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={bn ? 'কমপক্ষে ৬ অক্ষর' : 'At least 6 characters'}
                      className="sqa-input w-full py-2 pl-3.5 pr-11 text-sm font-normal"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? (bn ? 'পাসওয়ার্ড লুকান' : 'Hide password') : bn ? 'পাসওয়ার্ড দেখুন' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {mode === 'signup' && password.length > 0 && (() => {
                    const score =
                      (password.length >= 6 ? 1 : 0) +
                      (password.length >= 10 ? 1 : 0) +
                      (/[A-Z]/.test(password) && /[0-9]/.test(password) ? 1 : 0) +
                      (/[^A-Za-z0-9]/.test(password) ? 1 : 0);
                    const tone =
                      score <= 1 ? 'bg-rose-500' : score <= 2 ? 'bg-amber-500' : 'bg-emerald-500';
                    const textTone =
                      score <= 1
                        ? 'text-rose-600 dark:text-rose-400'
                        : score <= 2
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400';
                    const label =
                      score <= 1
                        ? bn ? 'দুর্বল' : 'Weak'
                        : score <= 2
                        ? bn ? 'মাঝারি' : 'Fair'
                        : bn ? 'শক্তিশালী' : 'Strong';
                    return (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="grid flex-1 grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((seg) => (
                            <span
                              key={seg}
                              className={`h-1 rounded-full transition-colors ${
                                score >= seg ? tone : 'bg-[var(--border-subtle)]'
                              }`}
                            />
                          ))}
                        </div>
                        <span className={`font-mono text-[10px] font-bold ${textTone}`}>{label}</span>
                      </div>
                    );
                  })()}
                </label>

                <button
                  id="auth-submit"
                  type="submit"
                  disabled={loading}
                  data-button-cms-key="btn-auth-submit"
                  className="sqa-btn-primary min-h-[42px] w-full rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-60"
                >
                  {loading
                    ? bn
                      ? 'অপেক্ষা করুন…'
                      : 'Please wait…'
                    : mode === 'signup'
                    ? bn
                      ? 'অ্যাকাউন্ট তৈরি করুন'
                      : 'Create Account'
                    : bn
                    ? 'লগইন করুন'
                    : 'Sign In'}
                </button>
              </form>

              {mode === 'login' && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
                  >
                    {bn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    {bn ? 'নিশ্চিতকরণ ইমেইল আবার পাঠান' : 'Resend confirmation'}
                  </button>
                </div>
              )}

              <AnimatePresence>
                {message && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    aria-live="polite"
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      message.isError
                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
                    }`}
                  >
                    {message.text}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="space-y-1 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
              <p>
                {bn
                  ? 'অ্যাডমিন ও নিবন্ধিত পরীক্ষকদের ডেটা Supabase Auth ও Row-Level Security দ্বারা সুরক্ষিত।'
                  : 'Authenticated tester and admin sessions are protected with Supabase Auth & RLS.'}
              </p>
              <p>
                {bn
                  ? 'নির্মাতা: Md Shoyeb Rabbi · © ২০২৬ সর্বস্বত্ব সংরক্ষিত'
                  : 'Architected & Built by Md Shoyeb Rabbi · © 2026 All Rights Reserved'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
