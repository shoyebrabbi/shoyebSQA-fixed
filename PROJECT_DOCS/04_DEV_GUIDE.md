# 🏃 ডেভেলপমেন্ট গাইড — কীভাবে প্রজেক্ট চালাবেন

---

## ✅ প্রজেক্ট শুরু করার ধাপ

### ১. Prerequisites (আগে থেকে ইনস্টল থাকতে হবে)
- Node.js 18+ অথবা Bun
- Supabase অ্যাকাউন্ট (বিদ্যমান আছে)
- Google AI Studio API Key (Gemini-এর জন্য)

### ২. Dependencies ইনস্টল করুন
```bash
# Bun দিয়ে (recommended — bun.lock আছে)
bun install

# অথবা npm দিয়ে
npm install
```

### ৩. Environment Variables সেট করুন
`.env.local` ফাইল তৈরি করুন:
```env
VITE_SUPABASE_URL=https://kmwjbvbraveiticesexm.supabase.co
VITE_SUPABASE_ANON_KEY=আপনার_anon_key
VITE_ADMIN_EMAIL=md.shoyeb.rabbi@gmail.com
GEMINI_API_KEY=আপনার_gemini_api_key
```

### ৪. Supabase DB Setup
Supabase Dashboard → SQL Editor-এ এই ফাইল রান করুন:
```
supabase-schema.sql
```

### ৫. Development Mode চালু করুন
```bash
bun run dev
# অথবা
npm run dev
```
সার্ভার চলবে: `http://localhost:3000`

### ৬. Production Build
```bash
# Frontend build
npm run build

# Production server চালু
npm run start  # (BUG-001 ফিক্সের পর)
```

---

## 🌐 Supabase কনফিগারেশন

| সেটিং | মান |
|-------|-----|
| Project URL | `https://kmwjbvbraveiticesexm.supabase.co` |
| Auth Provider | Email/Password |
| RLS | সক্রিয় (সব টেবিলে) |
| Admin Email | `md.shoyeb.rabbi@gmail.com` |

### Database টেবিল:
- `sqa_users` — টেস্ট ব্যবহারকারী
- `sqa_orders` — টেস্ট অর্ডার
- `sqa_bug_reports` — বাগ রিপোর্ট
- `sqa_site_settings` — সাইট সেটিংস (singleton, id=1)
- `sqa_component_style_settings` — UI কাস্টমাইজেশন (singleton, id=1)

---

## 🔧 Express API Endpoints

| Method | Endpoint | বিবরণ |
|--------|----------|-------|
| GET | `/api/health` | Health check |
| GET | `/api/security/headers-audit` | Security header audit |
| GET | `/api/sandbox/items` | সব items পাওয়া |
| POST | `/api/sandbox/items` | নতুন item তৈরি |
| GET | `/api/sandbox/items/:id` | নির্দিষ্ট item |
| PUT | `/api/sandbox/items/:id` | পুরো item আপডেট |
| PATCH | `/api/sandbox/items/:id` | আংশিক আপডেট |
| DELETE | `/api/sandbox/items/:id` | item মুছে ফেলা |
| POST | `/api/sandbox/reset` | sandbox রিসেট |
| POST | `/api/sandbox/validate-upload` | ফাইল আপলোড যাচাই |
| POST | `/api/ai/sqa-assist` | AI Copilot (Gemini) |

### API Sandbox Query Parameters:
- `?delayMs=1000` — Simulated latency (max 4000ms)
- `?simulateStatus=404` — Simulate HTTP status (400,401,403,404,429,500)
- `?enforceRateLimit=true` — Rate limit চালু (5 req/15s)
- `?requireAuth=true` — Bearer token দরকার
- `?search=abc` — নাম/email/id দিয়ে খোঁজা
- `?status=Active` — Status filter

---

## 🎨 থিম সিস্টেম

| থিম নাম | Key | মোড |
|---------|-----|-----|
| অরোরা ডার্ক | aurora | Dark |
| মিডনাইট ভায়োলেট | midnight-violet | Dark |
| ক্লিন লাইট | arctic-light | Light |

CSS Custom Properties ব্যবহার করা হয়েছে:
- `--bg-canvas`, `--bg-surface`, `--bg-subtle`
- `--text-primary`, `--text-muted`
- `--accent`, `--accent-2`, `--accent-on`, `--accent-soft`
- `--border-subtle`, `--focus-ring`

---

## 📱 PWA ফিচার

- Service Worker: Workbox দিয়ে
- Offline support: Static assets cache হয়
- Install prompt: Mobile-এ installable
- API routes cache হয় না (`navigateFallbackDenylist: [/^\/api\//]`)

---

## 🌍 Localization (i18n)

দুটি ভাষা সাপোর্ট:
- **বাংলা (bn)** — ডিফল্ট
- **English (en)**

ভাষা পরিবর্তন হলে localStorage-এ persist হয়।  
বাংলা সংখ্যার জন্য `bnNumber()` ফাংশন ব্যবহার করুন।

---

## 🔑 Keyboard Shortcuts

| শর্টকাট | কাজ |
|---------|-----|
| `Ctrl/Cmd + K` | Command Palette খোলে |
| `?` | Shortcuts modal খোলে |
| `Escape` | সব modal বন্ধ করে |
| `←` `→` ভিতরে tab | Tab navigation |
