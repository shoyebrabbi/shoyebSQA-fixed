# 📋 SQA A to Z Live Testing Hub — প্রজেক্ট ওভারভিউ

> **লেখক:** Md Shoyeb Rabbi  
> **ডকুমেন্ট তৈরির তারিখ:** 2026-11-16  
> **প্রজেক্টের পাথ:** `shoyebSQA-main/`

---

## 🏗️ প্রজেক্টের সংক্ষিপ্ত বিবরণ

**SQA A to Z Live Testing Hub** হলো একটি পূর্ণাঙ্গ Software Quality Assurance (SQA) প্র্যাকটিস প্ল্যাটফর্ম। এখানে SQA শিক্ষার্থীরা রিয়েল-টাইমে:
- ব্যবহারকারী নিবন্ধন টেস্ট করতে পারে
- অর্ডার ব্যবস্থাপনা যাচাই করতে পারে
- বাগ রিপোর্ট করতে পারে
- REST API টেস্ট করতে পারে
- PostgreSQL/Supabase ডেটাবেস যাচাই করতে পারে
- AI কো-পাইলটের সাহায্য নিতে পারে

---

## 🛠️ টেকনোলজি স্ট্যাক

| লেয়ার | টেকনোলজি | ভার্সন |
|--------|-----------|--------|
| Frontend Framework | React | 19.0.1 |
| Language | TypeScript | 7.0.2 |
| Styling | TailwindCSS v4 | 4.3.3 |
| Animation | Motion (Framer Motion) | 12.x |
| Build Tool | Vite | 8.3.0 |
| Backend Server | Express.js | 4.21.2 |
| Database / Auth | Supabase (PostgreSQL) | 2.119.0 |
| AI Integration | Google GenAI | 2.4.0 |
| PWA Support | vite-plugin-pwa | 2.0.0 |
| Icons | lucide-react | 0.546.0 |
| Runtime | Bun / Node.js (tsx) | — |

---

## 📁 ফোল্ডার স্ট্রাকচার

```
shoyebSQA-main/
├── PROJECT_DOCS/           ← 📚 এই ডকুমেন্টেশন ফোল্ডার
├── public/                 ← স্ট্যাটিক অ্যাসেট (PWA আইকন, SQL মাইগ্রেশন)
│   └── assets/aistudio/    ← AI Studio থেকে জেনারেটেড অ্যাসেট
├── src/
│   ├── App.tsx             ← মূল অ্যাপ শেল (DashboardShell + Root)
│   ├── main.tsx            ← এন্ট্রি পয়েন্ট
│   ├── index.css           ← গ্লোবাল CSS + থিম টোকেন
│   ├── components/         ← UI কম্পোনেন্ট
│   │   ├── modules/        ← ১২টি মডিউল (Registration, Orders, Bugs, ইত্যাদি)
│   │   ├── sqa/            ← SQA-specific কম্পোনেন্ট
│   │   └── ui/             ← Reusable UI primitives
│   ├── config/sqaConfig.ts ← কেন্দ্রীয় কনফিগ, ট্যাব মেটা, টেস্ট কেস
│   ├── context/SqaContext.tsx ← গ্লোবাল স্টেট (1122 লাইন)
│   ├── data/sqaGuideData.ts ← SQA গাইডের কন্টেন্ট
│   ├── hooks/usePWAInstall.ts ← PWA ইনস্টল হুক
│   ├── lib/
│   │   ├── formatters.ts   ← বাংলা নম্বর, মানি ফরম্যাট
│   │   ├── guestStorage.ts ← Guest মোডের sessionStorage ব্যবস্থাপনা
│   │   ├── sqlEngine.ts    ← ইন-ব্রাউজার SQL ইঞ্জিন (57KB!)
│   │   └── supabaseClient.ts ← Supabase ক্লায়েন্ট
│   └── types/sqa.ts        ← TypeScript টাইপ সংজ্ঞা
├── server.ts               ← Express.js ব্যাকএন্ড (AI + API Sandbox)
├── supabase-schema.sql     ← Supabase DB স্কিমা + RLS পলিসি
├── vite.config.ts          ← Vite + PWA কনফিগ
├── tsconfig.json
└── package.json
```

---

## 🔐 অ্যাথেন্টিকেশন সিস্টেম

| মোড | বিবরণ |
|-----|-------|
| **Authenticated User** | Supabase Email Auth দিয়ে লগইন |
| **Admin** | `md.shoyeb.rabbi@gmail.com` — সম্পূর্ণ অ্যাক্সেস |
| **Guest Mode** | লগইন ছাড়া sessionStorage-এ টেস্টিং |

---

## 📌 ১২টি মডিউল

| # | Key | বাংলা নাম | ক্যাটাগরি |
|---|-----|----------|----------|
| 01 | registration | নিবন্ধন ও যাচাই | Core QA |
| 02 | orders | অর্ডার ও নিয়ম | Core QA |
| 03 | ui | UI/UX নিরীক্ষা | Core QA |
| 04 | suite | টেস্ট স্যুট ও RTM | Core QA |
| 05 | api | REST API স্যান্ডবক্স | API/DB |
| 06 | database | ডেটাবেস যাচাই | API/DB |
| 07 | security | নিরাপত্তা ও পারফরম্যান্স | API/DB |
| 08 | bugs | বাগ ও টেস্ট কেস | API/DB |
| 09 | automation | অটোমেশন রানার | Advanced |
| 10 | edge-cases | ফাইল ও রেস-কন্ডিশন | Advanced |
| 11 | ai-copilot | AI QA কো-পাইলট | Advanced |
| 12 | admin | অ্যাডমিন কন্ট্রোল | Admin Only |
