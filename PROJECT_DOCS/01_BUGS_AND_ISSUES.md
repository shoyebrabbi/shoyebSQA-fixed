# 🐛 শনাক্তকৃত বাগ ও সমস্যা — সম্পূর্ণ রিপোর্ট

> **তারিখ:** 2026-11-16  
> **বিশ্লেষক:** AI Code Review  
> **সোর্স ফাইল রিভিউ:** সম্পূর্ণ কোডবেস স্ক্যান করা হয়েছে

---

## 🔴 CRITICAL (অবশ্যই ঠিক করতে হবে)

### BUG-001 · `package.json` — `start` স্ক্রিপ্টে TypeScript ফাইল Node দিয়ে চালানোর চেষ্টা
**ফাইল:** [`package.json`](../package.json)  
**লাইন:** 9  

```json
"start": "node server.ts"  // ❌ ভুল
```

**সমস্যা:** `node` সরাসরি `.ts` ফাইল রান করতে পারে না। প্রোডাকশনে এই কমান্ড দিলে ক্র্যাশ হবে।  
**সমাধান:**
```json
"start": "tsx server.ts"  // ✅ সঠিক (dev-এর মতো)
```
অথবা প্রোডাকশনে বিল্ড করে চালাতে হলে:
```json
"build:server": "esbuild server.ts --platform=node --bundle --outfile=server.js",
"start": "node server.js"
```

---

### BUG-002 · `server.ts` — `gemini-4-hydrogen` মডেলের নাম অজানা/অস্তিত্বহীন
**ফাইল:** [`server.ts`](../server.ts)  
**লাইন:** 511, 549, 580  

```typescript
model: 'gemini-4-hydrogen',  // ❌ এই মডেল নামটি অস্তিত্বহীন
```

**সমস্যা:** Google Gemini API-তে `gemini-4-hydrogen` নামের কোনো মডেল নেই। AI Copilot মডিউল কাজ করবে না।  
**সমাধান:** সঠিক মডেল নাম ব্যবহার করুন:
```typescript
model: 'gemini-2.0-flash',   // অথবা 'gemini-1.5-flash'
```

---

### BUG-003 · `sqaConfig.ts` — Supabase Anon Key সরাসরি সোর্সকোডে হার্ডকোড
**ফাইল:** [`src/config/sqaConfig.ts`](../src/config/sqaConfig.ts)  
**লাইন:** 15-16  

```typescript
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://kmwjbvbraveiticesexm.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable__rWwIO8-QwBLF8_uOOVLPA_N2MacjAb';
```

**সমস্যা:** Supabase credentials সোর্সকোডে থাকলে GitHub-এ push করলে সবাই দেখতে পাবে। এটি Security Vulnerability।  
**সমাধান:** `.env` ফাইলে রাখুন এবং কখনো fallback হার্ডকোড করবেন না:
```typescript
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL!;
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY!;
```
`.env.local` ফাইলে:
```
VITE_SUPABASE_URL=https://kmwjbvbraveiticesexm.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable__rWwIO8-QwBLF8_uOOVLPA_N2MacjAb
```

---

### BUG-004 · `sqaConfig.ts` — Admin Email সোর্সকোডে হার্ডকোড
**ফাইল:** [`src/config/sqaConfig.ts`](../src/config/sqaConfig.ts)  
**লাইন:** 14  

```typescript
export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || 'md.shoyeb.rabbi@gmail.com').toLowerCase();
```

**সমস্যা:** Admin email পাবলিক সোর্সকোডে দেখা যাচ্ছে। Privacy ও Security risk।  
**সমাধান:** `.env` ফাইলে রাখুন, কোনো hardcoded fallback ছাড়া।

---

## 🟠 MAJOR (জরুরি ভিত্তিতে সমাধান প্রয়োজন)

### BUG-005 · `main.tsx` — React StrictMode নেই
**ফাইল:** [`src/main.tsx`](../src/main.tsx)  
**লাইন:** 8  

```tsx
createRoot(document.getElementById('root')!).render(<App />);  // ❌
```

**সমস্যা:** `StrictMode` ছাড়া React-এর অনেক ডেভেলপমেন্ট warning মিস হয়।  
**সমাধান:**
```tsx
import { StrictMode } from 'react';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

---

### BUG-006 · `main.tsx` — PWA `registerSW` এরর হ্যান্ডেলিং নেই
**ফাইল:** [`src/main.tsx`](../src/main.tsx)  
**লাইন:** 6  

```typescript
registerSW({ immediate: true });  // ❌ onError callback নেই
```

**সমস্যা:** Service Worker রেজিস্ট্রেশন ব্যর্থ হলে কোনো এরর হ্যান্ডলিং নেই।  
**সমাধান:**
```typescript
registerSW({
  immediate: true,
  onRegistered(r) {
    console.log('SW registered:', r);
  },
  onRegisterError(error) {
    console.error('SW registration error:', error);
  },
});
```

---

### BUG-007 · `server.ts` — Rate Limit window reset এ bug (race condition)
**ফাইল:** [`server.ts`](../server.ts)  
**লাইন:** 109-124  

```typescript
if (!record || now > record.resetAt) {
  rateLimitWindow.set(clientKey, { count: 1, resetAt: now + 15000 });
  res.setHeader('X-RateLimit-Remaining', '4');  // ❌ count=1 হলে remaining হওয়া উচিত 4, কিন্তু...
} else if (record.count >= 5) {
  // 429 পাঠানো হয়
} else {
  record.count += 1;  // ❌ Map-এর entry mutate করা হচ্ছে সরাসরি
  res.setHeader('X-RateLimit-Remaining', String(5 - record.count));
}
```

**সমস্যা:**  
1. `record.count += 1` করে Map-এর মধ্যের object সরাসরি mutate করা হচ্ছে। এটি JavaScript-এ technically কাজ করে কিন্তু best practice নয়।
2. প্রথম request-এ remaining `4` দেখানো হচ্ছে (count=1 হলে 5-1=4 remaining, তাই এটি সঠিক, কিন্তু inconsistent)।

---

### BUG-008 · `App.tsx` — Keyboard shortcut handler-এ `tourOpen` state control নেই
**ফাইল:** [`src/App.tsx`](../src/App.tsx)  
**লাইন:** 188-194  

```typescript
if (e.key === 'Escape') {
  setInlineDraft(null);
  setMobileNavOpen(false);
  setGuideOpen(false);
  setPaletteOpen(false);
  setShortcutsOpen(false);
  // ❌ setScoreboardOpen(false), setShareOpen(false), setTourOpen(false) নেই!
}
```

**সমস্যা:** Escape দিলে Scoreboard, Share Panel, এবং Onboarding Tour বন্ধ হয় না।  
**সমাধান:**
```typescript
if (e.key === 'Escape') {
  setInlineDraft(null);
  setMobileNavOpen(false);
  setGuideOpen(false);
  setPaletteOpen(false);
  setShortcutsOpen(false);
  setScoreboardOpen(false);  // ✅ যোগ করুন
  setShareOpen(false);       // ✅ যোগ করুন
}
```

---

### BUG-009 · `SqaContext.tsx` — `visiblePublicTabs` state sync সমস্যা
**ফাইল:** [`src/context/SqaContext.tsx`](../src/context/SqaContext.tsx)  

**সমস্যা:** `siteSettings.visible_tabs` Supabase থেকে লোড হওয়ার আগে default সেটিং দিয়ে কাজ শুরু হয়। এই সময়ে tab visibility সঠিক থাকে না।

---

## 🟡 MINOR (উন্নতির সুযোগ)

### BUG-010 · `server.ts` — DELETE `/api/sandbox/items/:id` এ `X-Response-Time-Ms` header নেই
**ফাইল:** [`server.ts`](../server.ts)  
**লাইন:** 432-434  

```typescript
if (req.method === 'DELETE') {
  sandboxItems.splice(index, 1);
  return res.status(204).send();  // ❌ X-Response-Time-Ms header missing
}
```

**সমাধান:** DELETE method-এও response time header যোগ করুন (GET, PUT, PATCH-এ আছে):
```typescript
if (req.method === 'DELETE') {
  sandboxItems.splice(index, 1);
  res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
  return res.status(204).send();
}
```

---

### BUG-011 · `formatters.ts` — `calculateOrderAmounts` এ নেগেটিভ quantity গ্রহণ করা হয়
**ফাইল:** [`src/lib/formatters.ts`](../src/lib/formatters.ts)  
**লাইন:** 55-62  

```typescript
export function calculateOrderAmounts(price: number, quantity: number, coupon: string) {
  const safePrice = Number.isFinite(Number(price)) ? Number(price) : 0;
  const safeQty = Number.isFinite(Number(quantity)) ? Number(quantity) : 0;  // ❌ negative check নেই
  const subtotal = safePrice * safeQty;
  // ...
}
```

**সমস্যা:** `safeQty` নেগেটিভ হতে পারে, যা নেগেটিভ subtotal তৈরি করবে। এটি intentional bug (REQ-02 test-এর জন্য) কিন্তু function signature-এ এটি documented নয়।  
**সুপারিশ:** JSDoc comment যোগ করুন:
```typescript
/**
 * @note Intentionally does NOT reject negative quantity — this is a teachable bug for REQ-02 testing.
 * The BugsModule toggle `negativeQuantity` controls whether the UI accepts negative input.
 */
```

---

### BUG-012 · `vite.config.ts` — `@` alias root-এ সেট, কিন্তু `src/` নয়
**ফাইল:** [`vite.config.ts`](../vite.config.ts)  
**লাইন:** 59-61  

```typescript
resolve: {
  alias: {
    '@': path.resolve(__dirname, '.'),  // ⚠️ প্রজেক্ট root, src/ নয়
  },
},
```

**সমস্যা:** সাধারণত `@` মানে `src/` হয়। এখানে `@` মানে প্রজেক্ট root, তাই `import '@/src/components/...'` লিখতে হবে।  
কিন্তু কোডবেসে এই alias ব্যবহার হচ্ছে না (সব import relative path দিয়ে), তাই এটি অকার্যকর।

---

### BUG-013 · `supabase-schema.sql` — `sqa_users.status` ফিল্ডে CHECK constraint নেই
**ফাইল:** [`supabase-schema.sql`](../supabase-schema.sql)  
**লাইন:** 14  

```sql
status TEXT NOT NULL DEFAULT 'User',  -- ❌ CHECK constraint নেই
```

**সমস্যা:** `severity`, `priority`, `status` এ bug_reports টেবিলে CHECK constraint আছে, কিন্তু `sqa_users.status`-এ নেই। যেকোনো মান insert করা যাবে।  
**সমাধান:**
```sql
status TEXT NOT NULL DEFAULT 'User' CHECK (status IN ('User', 'QA', 'Admin')),
```

---

### BUG-014 · `guestStorage.ts` — `createInitialGuestData()` প্রতিবার `loadGuestSnapshot()` কল হলে নতুন seed তৈরি করে
**ফাইল:** [`src/lib/guestStorage.ts`](../src/lib/guestStorage.ts)  
**লাইন:** 107  

```typescript
export function loadGuestSnapshot(): GuestSnapshot {
  const seed = createInitialGuestData();  // ⚠️ প্রতিবার নতুন UUID তৈরি হচ্ছে
  return {
    users: readJsonArray(GUEST_KEYS.users, seed.users),
    // ...
  };
}
```

**সমস্যা:** `readJsonArray` যদি sessionStorage-এ ডেটা না পায়, তখন `seed` ব্যবহার হয়। কিন্তু প্রতিবার `loadGuestSnapshot()` কল হলে নতুন UUID সহ নতুন seed তৈরি হয় (যদিও sessionStorage empty হলেই ব্যবহার হয়, তাই practical সমস্যা কম)।

---

## 🟢 INFORMATIONAL (জানার জন্য)

### INFO-001 · `sqlEngine.ts` — ৫৭ KB ইন-ব্রাউজার SQL ইঞ্জিন
**ফাইল:** [`src/lib/sqlEngine.ts`](../src/lib/sqlEngine.ts)  

এটি একটি custom ইন-ব্রাউজার SQL parser/executor। এই সাইজের ফাইল bundle-এ performance impact করতে পারে। ভবিষ্যতে lazy loading বিবেচনা করুন।

---

### INFO-002 · `App.tsx` — ১৬১৭ লাইনের বিশাল কম্পোনেন্ট
**ফাইল:** [`src/App.tsx`](../src/App.tsx)  

`DashboardShell` কম্পোনেন্টটি অনেক বড়। ভবিষ্যতে refactor করলে:
- `HeaderBar` → আলাদা কম্পোনেন্ট
- `KPIRibbon` → আলাদা কম্পোনেন্ট
- `BugCustomizerBar` → আলাদা কম্পোনেন্ট

---

### INFO-003 · `SqaContext.tsx` — ১১২২ লাইনের বিশাল Context
**ফাইল:** [`src/context/SqaContext.tsx`](../src/context/SqaContext.tsx)  

Context অনেক বড়। ভবিষ্যতে split করুন:
- `AuthContext` — auth, user
- `DatabaseContext` — users, orders, bugs
- `UIContext` — theme, language, tabs
- `SettingsContext` — siteSettings, componentStyles

---

### INFO-004 · PWA Icons সাইজ ছোট
**ফাইল:** [`public/`](../public/)  

PWA আইকনগুলো মাত্র ১–৫ KB (1KB, 1KB, 5KB)। এগুলো actual image নয়, placeholder হতে পারে। Production-এ real icons ব্যবহার করুন।

---

## 📊 সমস্যার সারসংক্ষেপ

| সেভেরিটি | সংখ্যা |
|----------|-------|
| 🔴 Critical | 4 |
| 🟠 Major | 5 |
| 🟡 Minor | 4 |
| 🟢 Informational | 4 |
| **মোট** | **17** |
