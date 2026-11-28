# 🛠️ সমাধান গাইড — Step-by-Step Fix Guide

> এই ফাইলে প্রতিটি বাগের সমাধান ধাপে ধাপে দেওয়া আছে।

---

## FIX-001 · `package.json` — `start` স্ক্রিপ্ট ঠিক করুন

**ফাইল:** `package.json`

```json
// আগে (ভুল):
"start": "node server.ts"

// পরে (সঠিক — development):
"start": "tsx server.ts"

// অথবা production build করতে চাইলে:
"build:server": "esbuild server.ts --platform=node --bundle --outfile=server.js --external:vite",
"start": "NODE_ENV=production node server.js"
```

---

## FIX-002 · `server.ts` — Gemini মডেলের নাম ঠিক করুন

**ফাইল:** `server.ts` (লাইন 511, 549, 580)

```typescript
// আগে (ভুল):
model: 'gemini-4-hydrogen',

// পরে (সঠিক):
model: 'gemini-2.0-flash',
// অথবা: 'gemini-1.5-flash', 'gemini-1.5-pro'
```

**তিনটি জায়গায় পরিবর্তন করতে হবে:**
1. `action === 'test-cases'` ব্লকে (লাইন ~511)
2. `action === 'bug-report'` ব্লকে (লাইন ~549)
3. `action === 'automation-script'` ব্লকে (লাইন ~580)

---

## FIX-003 · Credentials `.env` ফাইলে নিয়ে যান

**ধাপ ১:** প্রজেক্ট root-এ `.env.local` ফাইল তৈরি করুন:
```
VITE_SUPABASE_URL=https://kmwjbvbraveiticesexm.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable__rWwIO8-QwBLF8_uOOVLPA_N2MacjAb
VITE_ADMIN_EMAIL=md.shoyeb.rabbi@gmail.com
GEMINI_API_KEY=আপনার_আসল_key_এখানে
```

**ধাপ ২:** `.gitignore`-এ `.env.local` যোগ করুন:
```
.env.local
.env*.local
```

**ধাপ ৩:** `src/config/sqaConfig.ts` আপডেট করুন:
```typescript
// আগে (ভুল):
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://kmwjbvbraveiticesexm.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable__rWwIO8...';
export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || 'md.shoyeb.rabbi@gmail.com').toLowerCase();

// পরে (সঠিক):
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? (() => { throw new Error('VITE_SUPABASE_URL is required'); })();
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? (() => { throw new Error('VITE_SUPABASE_ANON_KEY is required'); })();
export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL ?? '').toLowerCase();
```

> ⚠️ **গুরুত্বপূর্ণ:** যদি ইতিমধ্যে GitHub-এ credentials push হয়ে গিয়ে থাকে, তাহলে Supabase Dashboard থেকে নতুন anon key জেনারেট করুন।

---

## FIX-004 · `main.tsx` — StrictMode যোগ করুন

**ফাইল:** `src/main.tsx`

```tsx
// আগে:
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({ immediate: true });
createRoot(document.getElementById('root')!).render(<App />);

// পরে:
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

registerSW({
  immediate: true,
  onRegisterError(error) {
    console.error('SW registration failed:', error);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

---

## FIX-005 · `App.tsx` — Escape Key সব modal বন্ধ করে

**ফাইল:** `src/App.tsx` (লাইন 188-194)

```typescript
// আগে:
if (e.key === 'Escape') {
  setInlineDraft(null);
  setMobileNavOpen(false);
  setGuideOpen(false);
  setPaletteOpen(false);
  setShortcutsOpen(false);
}

// পরে:
if (e.key === 'Escape') {
  setInlineDraft(null);
  setMobileNavOpen(false);
  setGuideOpen(false);
  setPaletteOpen(false);
  setShortcutsOpen(false);
  setScoreboardOpen(false);  // ✅ নতুন
  setShareOpen(false);       // ✅ নতুন
  // নোট: tourOpen Escape দিয়ে বন্ধ না করাই ভালো (intentional UX)
}
```

---

## FIX-006 · `server.ts` — DELETE method-এ response time header

**ফাইল:** `server.ts` (লাইন 432-434)

```typescript
// আগে:
if (req.method === 'DELETE') {
  sandboxItems.splice(index, 1);
  return res.status(204).send();
}

// পরে:
if (req.method === 'DELETE') {
  sandboxItems.splice(index, 1);
  res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
  return res.status(204).send();
}
```

---

## FIX-007 · `supabase-schema.sql` — `sqa_users.status` CHECK constraint

**ফাইল:** `supabase-schema.sql`

```sql
-- আগে:
status TEXT NOT NULL DEFAULT 'User',

-- পরে:
status TEXT NOT NULL DEFAULT 'User' CHECK (status IN ('User', 'QA', 'Admin')),
```

Supabase Dashboard → SQL Editor-এ run করুন:
```sql
ALTER TABLE public.sqa_users
  DROP CONSTRAINT IF EXISTS sqa_users_status_check,
  ADD CONSTRAINT sqa_users_status_check CHECK (status IN ('User', 'QA', 'Admin'));
```

---

## FIX-008 · AI Copilot API (`/api/ai/sqa-assist`) — অফলাইন ও স্যান্ডবক্স সাপোর্ট

**ফাইল:** `server.ts`

API Key ছাড়া যাতে AI Copilot ক্র্যাশ না করে, সেজন্য ডুয়াল-মোড আর্কিটেকচার যুক্ত করা হয়েছে:
1. `GEMINI_API_KEY` কনফিগার করা থাকলে এটি সরাসরি লাইভ Google Gemini 2.0 Flash মডেল ব্যবহার করবে।
2. কী না থাকলে বা কোটা শেষ হলেও এটি স্বয়ংক্রিয়ভাবে স্যান্ডবক্সের জন্য প্রম্পট অনুযায়ী অ্যাকুরেট টেস্ট কেস, বাগ রিপোর্ট এবং Playwright টেস্ট স্ক্রিপ্ট জেনারেট করবে।

---

## FEAT-001 · AI Copilot BYOK (Bring Your Own Key) ইউজার ইন্টারফেস

**ফাইল:** `src/components/modules/AiCopilotModule.tsx`, `server.ts`

- ইউজার সরাসরি ব্রাউজার ইন্টারফেস থেকে তার নিজস্ব Google Gemini API Key ইনপুট ও সংরক্ষণ করতে পারেন।
- নিরাপত্তা নিশ্চিত করতে এই কি-টি ব্রাউজারের `localStorage`-এ এনক্যাপসুলেটেড থাকে এবং ডেটাবেজে সংরক্ষিত হয় না।
- রিকোয়েস্টে `x-gemini-api-key` হেডার হিসেবে ব্যাকএন্ডে পাঠানো হয়। ব্যাকএন্ড ইউজারের কি > সার্ভারের কি > স্যান্ডবক্স ফলব্যাক অনুসারে রেসপন্স প্রদান করে।

---

## 📋 ফিক্স সম্পন্ন করার পর চেকলিস্ট

```
[ ] package.json start script ঠিক হয়েছে
[ ] Gemini model name পরিবর্তন হয়েছে
[ ] .env.local ফাইল তৈরি হয়েছে
[ ] .gitignore-এ .env.local যোগ হয়েছে
[ ] sqaConfig.ts-এ hardcoded credentials সরানো হয়েছে
[ ] main.tsx-এ StrictMode যোগ হয়েছে
[ ] main.tsx-এ registerSW error handler যোগ হয়েছে
[ ] App.tsx Escape key handler আপডেট হয়েছে
[ ] server.ts DELETE header যোগ হয়েছে
[ ] supabase-schema.sql CHECK constraint যোগ হয়েছে
[ ] npm run lint / tsc --noEmit দিয়ে TypeScript error চেক করা হয়েছে
```
