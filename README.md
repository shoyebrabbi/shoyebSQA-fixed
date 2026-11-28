# 🎯 SQA এ টু জেড লাইভ টেস্টিং হাব — SQA A to Z Live Testing Hub

> **Enterprise Software Quality Assurance (SQA) Interactive Testing Sandbox & Learning Platform**  
> **Author:** Md Shoyeb Rabbi · **Version:** 1.1.0 · **License:** Apache-2.0

---

## 🌟 Overview / ওভারভিউ

**SQA A to Z Live Testing Hub** হলো একটি পূর্ণাঙ্গ, রিয়েল-টাইম সফটওয়্যার কোয়ালিটি অ্যাসুরেন্স (SQA) টেস্টিং স্যান্ডবক্স। এখানে ফ্রন্টএন্ড ভ্যালিডেশন, ব্যাকএন্ড REST API, ডাটাবেজ ইন্টিগ্রিটি, পারফরম্যান্স, সিকিউরিটি এবং AI-চালিত টেস্ট অটোমেশনের যাবতীয় বিষয় হাতে-কলমে প্র্যাকটিস করা যায়।

---

## 🚀 Key Modules / ১২টি প্রধান মডিউল

| # | মডিউল নাম | ইংরেজি নাম | ক্যাটাগরি | বিবরণ |
|---|---|---|---|---|
| **01** | নিবন্ধন ও যাচাই | Registration & Validation | Core QA | BVA, Equivalence Partitioning ও ফিল্ড ভ্যালিডেশন |
| **02** | অর্ডার ও নিয়ম | Orders & Business Rules | Core QA | কুপন ছাড়, ট্যাক্স ও জটিল ব্যবসায়িক হিসাব যাচাই |
| **03** | UI/UX নিরীক্ষা | Visual UI Audit | Core QA | রেসপনসিভনেস, কালার কনট্রাস্ট ও এক্সেসিবিলিটি অডিট |
| **04** | টেস্ট স্যুট ও RTM | Test Suite & RTM | Core QA | ট্রেসেবিলিটি ম্যাট্রিক্স ও রিগ্রেশন সাইন-অফ রিপোর্ট |
| **05** | REST API স্যান্ডবক্স | Live REST API Sandbox | API & DB | সম্পূর্ণ CRUD, হেডার্স, রেট লিমিট ও লেটেন্সি টেস্ট |
| **06** | ডেটাবেস যাচাই | Database Verification | API & DB | ব্রাউজার-লেভেল SQL ইঞ্জিন ও রিলেশনাল কুয়েরি যাচাই |
| **07** | নিরাপত্তা ও পারফরম্যান্স | Security & Performance | API & DB | HTTP হেডার্স অডিট, SQLi গার্ড ও Web Vitals স্পার্কলাইন |
| **08** | বাগ ও টেস্ট কেস | Bug Tracker & Kanban | API & DB | ফুল লাইফসাইকেল ডিফেক্ট ট্র্যাকিং ও এভিডেন্স লগ |
| **09** | অটোমেশন রানার | Automated Test Runner | Advanced | ৮-ধাপের স্বয়ংক্রিয় ব্রাউজার এসারশন ও রিয়েল-টাইম লগ |
| **10** | ফাইল ও রেস-কন্ডিশন | Edge Cases & Concurrency | Advanced | পাথ ট্রাভার্সাল গার্ড, ফাইল আপলোড ও পেজিনেশন টেস্ট |
| **11** | AI QA কো-পাইলট | AI QA Copilot (BYOK) | Advanced | টেস্ট কেস, বাগ ড্রাফট ও Playwright স্ক্রিপ্ট জেনারেটর |
| **12** | অ্যাডমিন কন্ট্রোল | Admin CMS & Customizer | Admin | লাইভ থিম, ব্র্যান্ডিং, বাটন ওভাররাইড ও ইনলাইন CMS |

---

## 🔑 AI QA Copilot — Bring Your Own Key (BYOK)

- **নিরাপদ ও প্রাইভেট:** ব্যবহারকারী সরাসরি UI থেকেই তার নিজস্ব Google Gemini API Key ইনপুট ও সংরক্ষণ করতে পারেন।
- **জিরো ডাটাবেজ স্টোরেজ:** API Key কোনো সার্ভার বা ডাটাবেজে জমা থাকে না; এটি কেবল ব্যবহারকারীর ব্রাউজারের `localStorage`-এ এনক্যাপসুলেটেড থাকে।
- **অফলাইন স্যান্ডবক্স ফলব্যাক:** কোনো API Key না থাকলে বা ইন্টারনেট সংযোগ না থাকলেও ইন-বিল্ট ইন্টেলিজেন্ট ইঞ্জিন দিয়ে কার্যকরী টেস্ট কেস ও স্ক্রিপ্ট তৈরি হয়।

---

## 🛠️ Tech Stack / প্রযুক্তি

- **Frontend:** React 19, TypeScript, TailwindCSS v4, Motion (Framer Motion), Lucide Icons
- **Backend:** Node.js, Express.js 4, tsx
- **Build & Bundler:** Vite 8, Vite-Plugin-PWA (Workbox Service Worker)
- **Database / Auth:** PostgreSQL, Supabase JS SDK, In-browser SQL Engine
- **AI Integration:** Google GenAI SDK (`gemini-2.0-flash`)

---

## 💻 How to Run Locally / লোকাল রান নির্দেশিকা

### ১. Prerequisites
- Node.js 18+ অথবা Bun
- Git

### ২. Clone & Install
```bash
# ডিপেনডেন্সি ইনস্টল করুন
npm install --legacy-peer-deps
```

### ৩. Environment Variables (ঐচ্ছিক)
প্রজেক্ট রুটে একটি `.env.local` ফাইল তৈরি করতে পারেন (নমুনার জন্য `.env.example` দেখুন):
```env
PORT=3000
VITE_SUPABASE_URL=https://kmwjbvbraveiticesexm.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable__rWwIO8-QwBLF8_uOOVLPA_N2MacjAb
VITE_ADMIN_EMAIL= abc@gmail.com
GEMINI_API_KEY=your_gemini_api_key_optional
```

### ৪. Start Development Server
```bash
npm run dev
```
ব্রাউজারে ওপেন করুন: `http://localhost:3000`

### ৫. Production Build
```bash
# প্রোডাকশন বান্ডল তৈরি করুন
npm run build

# প্রোডাকশন সার্ভার চালু করুন
npm run start
```

---

## 🔒 Security & Git Deployment Notice

- `.env`, `.env.local`, `node_modules/` এবং `dist/` ইত্যাদি সংবেদনশীল ও জেনারেটেড ফাইলসমূহ `.gitignore`-এ অন্তর্ভুক্ত করা আছে।
- গিটহাবে পুশ করার আগে নিশ্চিত করুন যে কোনো ব্যক্তিগত সিক্রেট কি সোর্সকোডে হার্ডকোড করা নেই।

---

## 📄 License
Copyright © 2026 **Md Shoyeb Rabbi**. Released under the Apache-2.0 License.
