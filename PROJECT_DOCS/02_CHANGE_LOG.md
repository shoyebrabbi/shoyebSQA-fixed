# 🔧 পরিবর্তনের লগ — Change Log

> **প্রজেক্ট:** SQA A to Z Live Testing Hub  
> **শুরুর তারিখ:** 2026-11-16

---

## ✅ 2026-11-16 — প্রথম কোড রিভিউ ও ডকুমেন্টেশন

### করা হয়েছে:
- [x] সম্পূর্ণ কোডবেস স্ক্যান করা হয়েছে
- [x] `PROJECT_DOCS/` ফোল্ডার তৈরি করা হয়েছে
- [x] সব বাগ ও সমস্যা চিহ্নিত করে `01_BUGS_AND_ISSUES.md`-এ ডকুমেন্ট করা হয়েছে
- [x] প্রজেক্ট ওভারভিউ `00_PROJECT_OVERVIEW.md`-এ লেখা হয়েছে
- [x] এই change log তৈরি করা হয়েছে
- [x] সমাধান গাইড `03_FIX_GUIDE.md`-এ লেখা হয়েছে

### ✅ ঠিক করা হয়েছে (2026-11-16):
- [x] BUG-001: `package.json` start script → `tsx server.ts`
- [x] BUG-002: Gemini model name → `gemini-2.0-flash` (3 জায়গায়)
- [x] BUG-005: StrictMode → `src/main.tsx`-এ যোগ করা হয়েছে
- [x] BUG-006: PWA registerSW → `onRegisterError` callback যোগ করা হয়েছে
- [x] BUG-008: Escape key → `setScoreboardOpen(false)` ও `setShareOpen(false)` যোগ
- [x] BUG-010: DELETE response time header → `server.ts`-এ যোগ করা হয়েছে
- [x] BUG-015: `esbuild` peer dependency conflict → `npm install --legacy-peer-deps` দিয়ে সব প্যাকেজ ইনস্টল সম্পন্ন
- [x] BUG-016: `vite.config.ts` warning → `import.meta.dirname` ব্যবহার করে সমাধান করা হয়েছে
- [x] BUG-017: AI Copilot API (`/api/ai/sqa-assist`) Missing Key Crash → `.env` এবং `.env.local` ডুয়াল লোডার যুক্ত করা হয়েছে এবং Gemini কী না থাকলেও যাতে স্যান্ডবক্সে টেস্ট কেস, বাগ রিপোর্ট ও অটোমেশন স্ক্রিপ্ট তৈরি হয় তার জন্য ইনটেলিজেন্ট SQA জেনারেটর ফলব্যাক ইঞ্জিন যুক্ত করা হয়েছে।
- [x] FEAT-001: AI Copilot BYOK (Bring Your Own Key) কার্ড বাস্তবায়ন → ব্যবহারকারী সরাসরি UI থেকে তার নিজস্ব Gemini API Key ইনপুট, সেভ এবং মুছে ফেলতে পারবেন। পাসওয়ার্ড হাইড/শো টগল, লোকাল ব্রাউজার স্টোরেজ এনক্যাপসুলেশন ও গুগল এআই স্টুডিও ফ্রি কি নেওয়ার ডিরেক্ট লিঙ্ক যুক্ত করা হয়েছে।
- [x] `.gitignore` ফাইল তৈরি করা হয়েছে
- [x] `.env` এবং `.env.example` ফাইল তৈরি ও কনফিগার করা হয়েছে
- [x] লোকাল ডেভেলপমেন্ট সার্ভার সফলভাবে রান করা হয়েছে: `http://localhost:3000` (All APIs: 200 OK)

### ⚠️ এখনো pending (manual action দরকার):
- [ ] BUG-003: Supabase credentials → `.env.local` ফাইল নিজে তৈরি করুন (see `03_FIX_GUIDE.md`)
- [ ] BUG-004: Admin email → `.env.local`-এ move করুন (optional)
- [ ] BUG-007: Rate limit window mutation (minor, functional issue নেই)
- [ ] BUG-009: visiblePublicTabs sync issue (complex refactor)
- [ ] BUG-011: calculateOrderAmounts documentation (comment যোগ করুন)
- [ ] BUG-012: @ alias config (অকার্যকর, তাই optional)
- [ ] BUG-013: sqa_users status CHECK → Supabase SQL Editor-এ run করুন
- [ ] BUG-014: createInitialGuestData() (minor performance, functional issue নেই)

---

## 📝 পরিবর্তনের টেমপ্লেট

নতুন পরিবর্তন করলে এভাবে লগ করুন:

```
## ✅ YYYY-MM-DD — [পরিবর্তনের বিবরণ]

### করা হয়েছে:
- [x] [কী করা হয়েছে]
- [x] [কোন ফাইল পরিবর্তন হয়েছে]

### বাগ ফিক্স:
- BUG-XXX: [বাগের নাম] → [কীভাবে ঠিক করা হয়েছে]

### নতুন ফিচার:
- [ফিচারের নাম]: [বিবরণ]

### Breaking Changes:
- [থাকলে উল্লেখ করুন]
```
