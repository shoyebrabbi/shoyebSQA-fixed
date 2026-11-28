import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

// Baseline HTTP Security Headers (iframe-compatible for preview environments)
app.use((_req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  next();
});

// --- In-memory Express Practice Sandbox Dataset ---
interface SandboxItem {
  id: string;
  name: string;
  email: string;
  role: 'User' | 'QA' | 'Admin';
  status: 'Active' | 'Pending' | 'Blocked';
  score: number;
  createdAt: string;
}

const initialSandboxItems = (): SandboxItem[] => [
  {
    id: 'SBX-1001',
    name: 'Nadia Islam',
    email: 'nadia.qa@example.test',
    role: 'QA',
    status: 'Active',
    score: 94,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'SBX-1002',
    name: 'Rafiq Ahmed',
    email: 'rafiq.dev@example.test',
    role: 'User',
    status: 'Pending',
    score: 78,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'SBX-1003',
    name: 'Tasnim Chowdhury',
    email: 'tasnim.admin@example.test',
    role: 'Admin',
    status: 'Active',
    score: 99,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

let sandboxItems: SandboxItem[] = initialSandboxItems();
const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;
const IDEMPOTENCY_MAX_ENTRIES = 500;
const idempotencyCache = new Map<string, { status: number; body: unknown; payloadHash: string; createdAt: number }>();
const rateLimitWindow = new Map<string, { count: number; resetAt: number }>();
const aiRateLimitWindow = new Map<string, { count: number; resetAt: number }>();

function pruneCaches(now: number) {
  for (const [key, entry] of idempotencyCache.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      idempotencyCache.delete(key);
    }
  }
  while (idempotencyCache.size >= IDEMPOTENCY_MAX_ENTRIES) {
    const oldestKey = idempotencyCache.keys().next().value;
    if (!oldestKey) break;
    idempotencyCache.delete(oldestKey);
  }
  for (const [key, entry] of rateLimitWindow.entries()) {
    if (now > entry.resetAt) rateLimitWindow.delete(key);
  }
  for (const [key, entry] of aiRateLimitWindow.entries()) {
    if (now > entry.resetAt) aiRateLimitWindow.delete(key);
  }
}

async function applySandboxGuards(req: Request, res: Response, requestId: string): Promise<boolean> {
  res.setHeader('X-Request-Id', requestId);

  const delayMs = Math.min(4000, Math.max(0, Number(req.query.delayMs) || 0));
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  const now = Date.now();
  pruneCaches(now);

  if (req.query.enforceRateLimit === 'true') {
    const clientKey = req.ip || 'sandbox';
    const record = rateLimitWindow.get(clientKey);
    if (!record || now > record.resetAt) {
      rateLimitWindow.set(clientKey, { count: 1, resetAt: now + 15000 });
      res.setHeader('X-RateLimit-Remaining', '4');
    } else if (record.count >= 5) {
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(Math.ceil((record.resetAt - now) / 1000)));
      res.status(429).json({
        error: 'Too Many Requests',
        code: 'RATE_LIMITED',
        message: 'Rate limit exceeded (max 5 requests per 15 seconds in sandbox mode).',
        requestId,
      });
      return false;
    } else {
      record.count += 1;
      res.setHeader('X-RateLimit-Remaining', String(5 - record.count));
    }
  }

  const simulateStatus = Number(req.query.simulateStatus);
  if ([400, 401, 403, 404, 429, 500].includes(simulateStatus)) {
    const messages: Record<number, { error: string; message: string }> = {
      400: { error: 'Bad Request', message: 'Simulated HTTP 400 validation failure from Express API.' },
      401: { error: 'Unauthorized', message: 'Missing or invalid Bearer token.' },
      403: { error: 'Forbidden', message: 'Authenticated role lacks permission for this resource.' },
      404: { error: 'Not Found', message: 'Requested sandbox resource does not exist.' },
      429: { error: 'Too Many Requests', message: 'Simulated HTTP 429 rate-limit threshold reached.' },
      500: { error: 'Internal Server Error', message: 'Simulated HTTP 500 upstream failure.' },
    };
    res.status(simulateStatus).json({ ...messages[simulateStatus], requestId });
    return false;
  }

  if (req.query.requireAuth === 'true') {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length < 6) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Provide Authorization: Bearer <token> (minimum 6 characters) when requireAuth=true.',
        requestId,
      });
      return false;
    }
  }

  return true;
}

function getGeminiClient(customKey?: string): GoogleGenAI | null {
  const apiKey = (customKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function generateFallbackTestCases(prompt: string, language: 'bn' | 'en', context: string) {
  const isBn = language === 'bn';
  const shortSubject = prompt.slice(0, 60).trim();
  return {
    summary: isBn
      ? `SQA টেস্টিং স্কোপ: ${shortSubject} — কার্যকরী, নেগেটিভ ও বাউন্ডারি টেস্ট কেস স্যুট।`
      : `SQA Testing Scope: Comprehensive functional, negative, and boundary test cases for ${shortSubject}.`,
    testCases: [
      {
        id: 'TC-POS-01',
        title: isBn ? `সঠিক ডেটা প্রদান করে ${shortSubject} সফল কার্যকারিতা যাচাই` : `Verify successful flow with valid data for ${shortSubject}`,
        type: 'Positive',
        priority: 'High',
        precondition: isBn ? 'ব্যবহারকারী স্যান্ডবক্স পরিবেশে সক্রিয় এবং প্রয়োজনীয় তথ্য প্রস্তুত।' : 'User is active in sandbox environment and test inputs are valid.',
        steps: isBn ? '১. ফর্মে সব আবশ্যক ঘর সঠিক মানে পূরণ করুন।\n২. সাবমিট বাটনে ক্লিক করুন।' : '1. Fill all required fields with valid standard data.\n2. Click Submit button.',
        expectedResult: isBn ? 'সিস্টেম সফল স্ট্যাটাস কোড (HTTP 200/201) প্রদান করবে এবং ডেটা সঠিকভাবে সংরক্ষিত হবে।' : 'System returns success HTTP status (200/201) and records data correctly.',
      },
      {
        id: 'TC-POS-02',
        title: isBn ? `ব্যবসায়িক নিয়ম ও নির্ভুল ক্যালকুলেশন যাচাই` : `Validate business logic and calculations with standard parameters`,
        type: 'Positive',
        priority: 'Medium',
        precondition: isBn ? 'সঠিক টেস্ট ডেটা ও কনফিগারেশন লোড করা আছে।' : 'Correct test data and configurations are loaded.',
        steps: isBn ? '১. প্রয়োজনীয় ব্যবসায়িক প্যারামিটার ইনপুট দিন।\n২. অ্যাকশন সম্পন্ন করুন।' : '1. Enter valid business parameters.\n2. Complete calculation or transaction.',
        expectedResult: isBn ? 'হিসাব সঠিক হবে এবং কোনো লুকায়িত ত্রুটি পরিলক্ষিত হবে না।' : 'Calculations match business rules precisely with zero discrepancy.',
      },
      {
        id: 'TC-NEG-01',
        title: isBn ? `ফাঁকা বা অবৈধ ডেটা সাবমিট প্রতিরোধ যাচাই` : `Verify rejection when submitting with empty or invalid payload`,
        type: 'Negative',
        priority: 'High',
        precondition: isBn ? 'ইনপুট ফর্ম বা API এন্ডপয়েন্ট প্রস্তুত।' : 'Input form or API endpoint is ready.',
        steps: isBn ? '১. আবশ্যক ফিল্ড ফাঁকা রাখুন অথবা ভুল ফরম্যাটের মান দিন।\n২. সাবমিট বাটনে ক্লিক করুন।' : '1. Leave required fields blank or supply invalid formats.\n2. Click Submit.',
        expectedResult: isBn ? 'সিস্টেম ফর্ম সাবমিট আটকে দেবে এবং অর্থপূর্ণ ত্রুটি বার্তা (HTTP 400) প্রদর্শন করবে।' : 'System blocks submission and displays descriptive validation error (HTTP 400).',
      },
      {
        id: 'TC-NEG-02',
        title: isBn ? `অননুমোদিত ইনপুট ও বিশেষ ক্যারেক্টার স্যানিটাইজেশন যাচাই` : `Verify security sanitization against malicious / unauthorized input`,
        type: 'Negative',
        priority: 'High',
        precondition: isBn ? 'সিস্টেম ভ্যালিডেশন লেয়ার সক্রিয়।' : 'System validation layer is active.',
        steps: isBn ? '১. ইনপুট ফিল্ডে বিশেষ স্ক্রিপ্ট বা অস্বাভাবিক ক্যারেক্টার প্রবেশ করান।\n২. রিকোয়েস্ট পাঠান।' : '1. Enter special scripting/malicious characters in payload.\n2. Send request.',
        expectedResult: isBn ? 'সিস্টেম ইনপুট স্যানিটাইজ করবে এবং স্ক্রিপ্ট এক্সিকিউট হওয়া প্রতিহত করবে।' : 'System sanitizes inputs and blocks unsafe payload execution safely.',
      },
      {
        id: 'TC-BVA-01',
        title: isBn ? `ইনপুটের সর্বনিম্ন বৈধ সীমামান (Lower Boundary) যাচাই` : `Verify minimum valid boundary limit for input parameters`,
        type: 'Boundary',
        priority: 'Medium',
        precondition: isBn ? 'ফিল্ডের ন্যূনতম সীমা নির্ধারিত আছে।' : 'Minimum field threshold is defined.',
        steps: isBn ? '১. ফিল্ডের অনুমোদিত সর্বনিম্ন বৈধ মান ইনপুট দিন।\n২. পরবর্তীতে সীমার চেয়ে ১ কম মান দিয়ে টেস্ট করুন।' : '1. Enter minimum acceptable boundary value.\n2. Test with (Min - 1) value.',
        expectedResult: isBn ? 'সর্বনিম্ন মান সফলভাবে গৃহীত হবে এবং সীমার নিচের মান তাৎক্ষণিক প্রত্যাখ্যাত হবে।' : 'Minimum boundary value succeeds; value below threshold is strictly rejected.',
      },
      {
        id: 'TC-BVA-02',
        title: isBn ? `ইনপুটের সর্বোচ্চ বৈধ সীমামান (Upper Boundary) যাচাই` : `Verify maximum valid boundary limit for input parameters`,
        type: 'Boundary',
        priority: 'Medium',
        precondition: isBn ? 'ফিল্ডের সর্বোচ্চ সীমা নির্ধারিত আছে।' : 'Maximum field threshold is defined.',
        steps: isBn ? '১. ফিল্ডের সর্বোচ্চ অনুমোদিত সীমা ইনপুট দিন।\n২. পরবর্তীতে সীমার চেয়ে ১ বেশি মান দিয়ে টেস্ট করুন।' : '1. Enter maximum allowed boundary limit.\n2. Test with (Max + 1) value.',
        expectedResult: isBn ? 'সর্বোচ্চ মান সফলভাবে প্রক্রিয়াজাত হবে এবং ঊর্ধ্বসীমা অতিক্রমকারী মান ব্লক হবে।' : 'Maximum boundary is accepted cleanly; overflow value is prevented.',
      },
    ],
  };
}

function generateFallbackBugReport(prompt: string, language: 'bn' | 'en', context: string) {
  const isBn = language === 'bn';
  const reqMatch = prompt.match(/REQ-\d+/i) || context.match(/REQ-\d+/i);
  const reqId = reqMatch ? reqMatch[0].toUpperCase() : 'REQ-01';
  return {
    module_name: context || 'Core SQA Module',
    requirement_id: reqId,
    bug_title: isBn ? `ত্রুটি: ${prompt.slice(0, 80).trim()}` : `Defect: ${prompt.slice(0, 80).trim()}`,
    severity: /ক্রিটিকাল|critical|crash|bypass|নিরাপত্তা/i.test(prompt) ? 'Critical' : 'Major',
    priority: 'High',
    steps_to_reproduce: isBn
      ? `১. অ্যাপ্লিকেশন মডিউলে প্রবেশ করুন।\n২. নিম্নোক্ত ইনপুট বা দৃশ্যপট প্রদান করুন:\n   "${prompt.trim()}"\n৩. অ্যাকশন বা সাবমিট বাটন চাপুন।`
      : `1. Navigate to the target module under test.\n2. Reproduce with the observed scenario:\n   "${prompt.trim()}"\n3. Trigger submission/action.`,
    expected_result: isBn
      ? 'সিস্টেমের স্পেসিফিকেশন ও ব্যবসায়িক নিয়ম অনুযায়ী ভ্যালিডেশন বজায় থাকবে এবং কোনো অনাকাঙ্ক্ষিত আচরণ ঘটবে না।'
      : 'System should adhere to QA specifications without unexpected state failure or bypass.',
    actual_result: isBn
      ? `প্রত্যাশিত নিয়মের ব্যত্যয় ঘটেছে: ${prompt.trim()}`
      : `Observed inconsistent behavior: ${prompt.trim()}`,
  };
}

function generateFallbackAutomationScript(prompt: string, language: 'bn' | 'en', context: string) {
  const isBn = language === 'bn';
  const cleanPrompt = prompt.trim();
  // Live origin first (APP_BASE_URL env), localhost only as fallback.
  const baseUrl = (process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '') || `http://localhost:${PORT}`;
  return `import { test, expect } from '@playwright/test';

/**
 * SQA Automated Test Suite
 * Context: ${context || 'General SQA Testing'}
 * Scenario: ${cleanPrompt}
 * Language Mode: ${isBn ? 'Bengali' : 'English'}
 */

test.describe('SQA Automated Verification Suite', () => {
  test.beforeEach(async ({ page }) => {
    // ${isBn ? 'লোকাল স্যান্ডবক্স পেইজ লোড করা' : 'Navigate to local sandbox test environment'}
    await page.goto('${baseUrl}');
    await page.waitForLoadState('networkidle');
  });

  test('E2E Scenario: ${cleanPrompt.replace(/'/g, "\\'")}', async ({ page }) => {
    // 1. ${isBn ? 'মডিউল বা ফর্মে ফোকাস করা' : 'Focus and inspect input fields'}
    const titleHeader = page.locator('h1, h2').first();
    await expect(titleHeader).toBeVisible();

    // 2. ${isBn ? 'ইনপুট ইন্টারঅ্যাকশন' : 'Perform interaction according to test scenario'}
    const targetInput = page.locator('input[type="text"], input[type="email"], textarea').first();
    if (await targetInput.isVisible()) {
      await targetInput.fill('QA-Auto-Test');
    }

    // 3. ${isBn ? 'অ্যাকশন বাটন ক্লিক এবং রেসপন্স যাচাই' : 'Trigger primary submission button'}
    const submitBtn = page.locator('button[type="submit"], button.sqa-btn-primary').first();
    if (await submitBtn.isVisible()) {
      await submitBtn.click();
    }

    // 4. ${isBn ? 'টোস্ট বা স্ট্যাটাস এসারশন' : 'Assert response / state change'}
    await page.waitForTimeout(500);
    expect(page.url()).toContain('${baseUrl.replace(/^https?:\/\//, '')}');
  });
});

# --- cURL API Verification ---
# ${isBn ? 'টার্মিনাল থেকে সরাসরি API ভেরিফাই করার cURL কমান্ড:' : 'Verify REST API endpoint from CLI:'}
curl -X GET "${baseUrl}/api/sandbox/items" \\
  -H "Accept: application/json" \\
  -H "Content-Type: application/json"
`;
}

// --- Health Check ---
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'sqa-live-testing-hub',
    timestamp: new Date().toISOString(),
  });
});

// --- HTTP Security Headers Live Audit ---
app.get('/api/security/headers-audit', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const rawHeaders = res.getHeaders();
  const readHdr = (name: string): string | null => {
    const val = rawHeaders[name.toLowerCase()];
    return val !== undefined ? String(val) : null;
  };

  const xContentType = readHdr('x-content-type-options');
  const referrerPolicy = readHdr('referrer-policy');
  const permissionsPolicy = readHdr('permissions-policy');
  const corp = readHdr('cross-origin-resource-policy');
  const cacheControl = readHdr('cache-control');
  const hsts = readHdr('strict-transport-security');
  const csp = readHdr('content-security-policy');
  const xPoweredBy = readHdr('x-powered-by');
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';

  const checks = [
    {
      header: 'X-Content-Type-Options',
      value: xContentType || 'Missing',
      status: xContentType === 'nosniff' ? 'pass' : 'warn',
      noteBn: 'MIME-sniffing আক্রমণ প্রতিরোধ করে (nosniff নির্ধারিত)।',
      noteEn: 'Prevents MIME-type sniffing attacks (nosniff enforced).',
    },
    {
      header: 'Referrer-Policy',
      value: referrerPolicy || 'Missing',
      status: referrerPolicy ? 'pass' : 'warn',
      noteBn: 'ক্রস-অরিজিন অনুরোধে সংবেদনশীল URL রেফারার ফাঁস সীমিত করে।',
      noteEn: 'Limits sensitive URL referrer leakage on cross-origin requests.',
    },
    {
      header: 'Permissions-Policy',
      value: permissionsPolicy || 'Missing',
      status: permissionsPolicy ? 'pass' : 'warn',
      noteBn: 'ক্যামেরা, মাইক্রোফোন ও লোকেশনের মতো ব্রাউজার API সীমাবদ্ধ করে।',
      noteEn: 'Restricts sensitive browser APIs (camera, microphone, geolocation).',
    },
    {
      header: 'Cross-Origin-Resource-Policy',
      value: corp || 'Missing',
      status: corp ? 'pass' : 'warn',
      noteBn: 'অন্য অরিজিন থেকে অননুমোদিত রিসোর্স লোড ব্লক করে।',
      noteEn: 'Protects API responses from unauthorized cross-origin reads.',
    },
    {
      header: 'Cache-Control (API)',
      value: cacheControl || 'Missing',
      status: cacheControl?.includes('no-store') ? 'pass' : 'warn',
      noteBn: 'সংবেদনশীল API রেসপন্স ব্রাউজার বা প্রক্সিতে ক্যাশ হওয়া থামায়।',
      noteEn: 'Prevents caching of sensitive dynamic API payloads.',
    },
    {
      header: 'Strict-Transport-Security',
      value: hsts || (isHttps ? 'Managed by HTTPS proxy' : 'HTTP Local Dev'),
      status: hsts ? 'pass' : isHttps ? 'info' : 'info',
      noteBn: 'প্রোডাকশনে HTTPS বাধ্যতামূলক করে; লোকাল HTTP ডেভে তথ্যমূলক।',
      noteEn: 'Enforces HTTPS in production; informational on local HTTP dev.',
    },
    {
      header: 'Content-Security-Policy',
      value: csp || 'Not enforced on dev middleware',
      status: csp ? 'pass' : 'info',
      noteBn: 'ইনলাইন স্ক্রিপ্ট ও অনুমোদিত ফ্রেম-অরিজিন নিয়ন্ত্রণ করে (Vite dev-এ ঐচ্ছিক)।',
      noteEn: 'Controls script & frame sources (optional during Vite HMR/dev mode).',
    },
    {
      header: 'X-Powered-By Exposure',
      value: app.enabled('x-powered-by') ? xPoweredBy || 'Enabled' : 'Disabled (Hardened)',
      status: app.enabled('x-powered-by') ? 'warn' : 'pass',
      noteBn: 'সার্ভার ফ্রেমওয়ার্ক ফিঙ্গারপ্রিন্ট কমাতে X-Powered-By হেডার নিষ্ক্রিয় করা হয়েছে।',
      noteEn: 'X-Powered-By header is disabled to prevent Express stack fingerprinting.',
    },
  ];

  res.json({
    auditedAt: new Date().toISOString(),
    protocol: isHttps ? 'https' : 'http',
    checks,
  });
});

// --- Express Practice REST API Sandbox ---
app.all('/api/sandbox/items', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const proceed = await applySandboxGuards(req, res, requestId);
  if (!proceed) return;

  if (req.method === 'GET') {
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || '').trim();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    let results = [...sandboxItems];
    if (search) {
      results = results.filter((item) =>
        [item.id, item.name, item.email, item.role].some((v) => v.toLowerCase().includes(search))
      );
    }
    if (statusFilter) {
      results = results.filter((item) => item.status.toLowerCase() === statusFilter.toLowerCase());
    }
    res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
    return res.status(200).json({
      count: results.length,
      items: results.slice(0, limit),
      requestId,
    });
  }

  if (req.method === 'POST') {
    const idempotencyKey = String(req.headers['idempotency-key'] || '').trim();
    const payloadHash = JSON.stringify(req.body || {});
    if (idempotencyKey && idempotencyCache.has(idempotencyKey)) {
      const cached = idempotencyCache.get(idempotencyKey)!;
      if (Date.now() - cached.createdAt <= IDEMPOTENCY_TTL_MS) {
        if (cached.payloadHash !== payloadHash) {
          return res.status(422).json({
            error: 'Unprocessable Entity',
            code: 'IDEMPOTENCY_CONFLICT',
            message: 'Idempotency-Key was already used with a different request payload.',
            requestId,
          });
        }
        res.setHeader('X-Idempotent-Replay', 'true');
        return res.status(cached.status).json(cached.body);
      }
      idempotencyCache.delete(idempotencyKey);
    }

    const { name, email, role = 'User', status = 'Active', score = 80 } = req.body || {};
    const errors: string[] = [];
    if (typeof name !== 'string' || name.trim().length < 2) {
      errors.push('Field "name" is required (minimum 2 characters).');
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('Field "email" must be a valid email address.');
    }
    if (!['User', 'QA', 'Admin'].includes(role)) {
      errors.push('Field "role" must be one of User, QA, Admin.');
    }
    if (!['Active', 'Pending', 'Blocked'].includes(status)) {
      errors.push('Field "status" must be one of Active, Pending, Blocked.');
    }
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
      errors.push('Field "score" must be a number between 0 and 100.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ error: 'ValidationError', details: errors, requestId });
    }

    const created: SandboxItem = {
      id: `SBX-${Date.now().toString(36).toUpperCase()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      status,
      score: Math.round(numericScore),
      createdAt: new Date().toISOString(),
    };
    sandboxItems = [created, ...sandboxItems];
    const responseBody = { item: created, requestId };
    if (idempotencyKey) {
      idempotencyCache.set(idempotencyKey, {
        status: 201,
        body: responseBody,
        payloadHash,
        createdAt: Date.now(),
      });
    }
    res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
    return res.status(201).json(responseBody);
  }

  return res.status(405).json({ error: 'Method Not Allowed', allowed: ['GET', 'POST'], requestId });
});

app.all('/api/sandbox/items/:id', async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const proceed = await applySandboxGuards(req, res, requestId);
  if (!proceed) return;

  const { id } = req.params;
  const index = sandboxItems.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Not Found', message: `Sandbox item "${id}" was not found.`, requestId });
  }

  if (req.method === 'GET') {
    res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
    return res.status(200).json({ item: sandboxItems[index], requestId });
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const existing = sandboxItems[index];
    const body = req.body || {};
    const errors: string[] = [];

    if (req.method === 'PUT' && (typeof body.name !== 'string' || typeof body.email !== 'string')) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'PUT requires full payload with "name" and "email". Use PATCH for partial updates.',
        requestId,
      });
    }

    if (body.name !== undefined && (typeof body.name !== 'string' || body.name.trim().length < 2)) {
      errors.push('Field "name" must be at least 2 characters.');
    }
    if (body.email !== undefined && (typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))) {
      errors.push('Field "email" must be a valid email address.');
    }
    if (body.role !== undefined && !['User', 'QA', 'Admin'].includes(body.role)) {
      errors.push('Field "role" must be one of User, QA, Admin.');
    }
    if (body.status !== undefined && !['Active', 'Pending', 'Blocked'].includes(body.status)) {
      errors.push('Field "status" must be one of Active, Pending, Blocked.');
    }
    if (body.score !== undefined) {
      const numericScore = Number(body.score);
      if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
        errors.push('Field "score" must be a number between 0 and 100.');
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ error: 'ValidationError', details: errors, requestId });
    }

    const updated: SandboxItem = {
      ...existing,
      name: typeof body.name === 'string' ? body.name.trim() : existing.name,
      email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : existing.email,
      role: body.role ?? existing.role,
      status: body.status ?? existing.status,
      score: body.score !== undefined ? Math.round(Number(body.score)) : existing.score,
    };
    sandboxItems[index] = updated;
    res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
    return res.status(200).json({ item: updated, requestId });
  }

  if (req.method === 'DELETE') {
    sandboxItems.splice(index, 1);
    res.setHeader('X-Response-Time-Ms', String(Date.now() - startedAt));
    return res.status(204).send();
  }

  return res.status(405).json({ error: 'Method Not Allowed', allowed: ['GET', 'PUT', 'PATCH', 'DELETE'], requestId });
});

app.post('/api/sandbox/reset', (_req: Request, res: Response) => {
  sandboxItems = initialSandboxItems();
  idempotencyCache.clear();
  rateLimitWindow.clear();
  res.json({ reset: true, count: sandboxItems.length });
});

// --- Server-Side File Upload Validation Sandbox ---
app.post('/api/sandbox/validate-upload', (req: Request, res: Response) => {
  const { filename, mimeType, sizeBytes, maxBytes = 2 * 1024 * 1024, allowedTypes = ['image/png', 'image/jpeg', 'application/pdf', 'text/csv'] } = req.body || {};
  const issues: string[] = [];

  if (typeof filename !== 'string' || !filename.trim()) {
    issues.push('Filename is empty.');
  }
  const safeName = String(filename || '')
    .replace(/\.\.[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);

  if (/\.\.|[/\\]|\x00/.test(String(filename || ''))) {
    issues.push('Path traversal or unsafe characters detected in original filename.');
  }
  if (!Number.isFinite(Number(sizeBytes)) || Number(sizeBytes) <= 0) {
    issues.push('File is empty (0 bytes).');
  } else if (Number(sizeBytes) > Number(maxBytes)) {
    issues.push(`File size (${sizeBytes} bytes) exceeds limit (${maxBytes} bytes).`);
  }
  if (!Array.isArray(allowedTypes) || !allowedTypes.includes(mimeType)) {
    issues.push(`MIME type "${mimeType || 'unknown'}" is not in allowed list.`);
  }

  const valid = issues.length === 0;
  return res.status(valid ? 200 : 400).json({
    valid,
    sanitizedFilename: safeName,
    sizeBytes: Number(sizeBytes) || 0,
    mimeType: mimeType || 'unknown',
    issues,
  });
});

// --- Server-Side Gemini AI SQA Copilot ---
app.post('/api/ai/sqa-assist', async (req: Request, res: Response) => {
  try {
    const now = Date.now();
    pruneCaches(now);
    const clientKey = req.ip || 'ai-client';
    const rl = aiRateLimitWindow.get(clientKey);
    if (!rl || now > rl.resetAt) {
      aiRateLimitWindow.set(clientKey, { count: 1, resetAt: now + 60000 });
    } else if (rl.count >= 15) {
      res.setHeader('Retry-After', String(Math.ceil((rl.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'AI rate limit exceeded (max 15 requests/minute). Please wait.' });
    } else {
      rl.count += 1;
    }

    const { action, prompt, language = 'bn', context = '', customApiKey } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt text is required.' });
    }
    if (prompt.trim().length > 4000) {
      return res.status(400).json({ error: 'Prompt exceeds 4,000 character limit.' });
    }

    const headerApiKey = typeof req.headers['x-gemini-api-key'] === 'string' ? req.headers['x-gemini-api-key'] : '';
    const effectiveKey = (headerApiKey || (typeof customApiKey === 'string' ? customApiKey : '')).trim();
    const ai = getGeminiClient(effectiveKey);
    const langName = language === 'bn' ? 'Bengali (বাংলা)' : 'English';

    if (action === 'test-cases') {
      if (ai) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: `Generate 6 comprehensive SQA test cases (2 Positive, 2 Negative, 2 Boundary Value) in ${langName} for this feature/scenario:\n\n${prompt.trim()}\n\nContext: ${context}`,
            config: {
              systemInstruction: `You are a Principal SQA Engineer. Produce concise, realistic, actionable test cases written in ${langName}.`,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING, description: 'Brief 1-sentence QA scope summary.' },
                  testCases: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        title: { type: Type.STRING },
                        type: { type: Type.STRING, description: 'Positive, Negative, or Boundary' },
                        priority: { type: Type.STRING, description: 'High, Medium, or Low' },
                        precondition: { type: Type.STRING },
                        steps: { type: Type.STRING },
                        expectedResult: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          });
          const rawText = (response.text ?? '{}').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
          const parsed = JSON.parse(rawText);
          return res.json(parsed);
        } catch (genErr) {
          console.warn('Gemini live call failed, serving intelligent QA fallback:', genErr instanceof Error ? genErr.message : genErr);
        }
      }
      return res.json(generateFallbackTestCases(prompt, language as 'bn' | 'en', context));
    }

    if (action === 'bug-report') {
      if (ai) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: `Convert these raw tester observations into a structured SQA Bug Report in ${langName}:\n\n${prompt.trim()}\n\nModule context: ${context}`,
            config: {
              systemInstruction: `You are a Lead QA Engineer. Format defect reports clearly in ${langName} with accurate severity and priority.`,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  module_name: { type: Type.STRING },
                  requirement_id: { type: Type.STRING, description: 'One of REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, or empty string' },
                  bug_title: { type: Type.STRING },
                  severity: { type: Type.STRING, description: 'Critical, Major, Minor, or Trivial' },
                  priority: { type: Type.STRING, description: 'High, Medium, or Low' },
                  steps_to_reproduce: { type: Type.STRING },
                  expected_result: { type: Type.STRING },
                  actual_result: { type: Type.STRING },
                },
              },
            },
          });
          const rawText = (response.text ?? '{}').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
          const parsed = JSON.parse(rawText);
          return res.json(parsed);
        } catch (genErr) {
          console.warn('Gemini live call failed, serving intelligent QA fallback:', genErr instanceof Error ? genErr.message : genErr);
        }
      }
      return res.json(generateFallbackBugReport(prompt, language as 'bn' | 'en', context));
    }

    if (action === 'automation-script') {
      if (ai) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: `Write a clean, production-ready Playwright (@playwright/test) test script and a cURL API verification command for the following scenario. Include concise comments in ${langName}.\n\nScenario:\n${prompt.trim()}\n\nContext: ${context}`,
            config: {
              systemInstruction: 'You are an SDET / Test Automation Architect. Return clean runnable code without unnecessary prose.',
            },
          });
          return res.json({ script: (response.text ?? '').trim() });
        } catch (genErr) {
          console.warn('Gemini live call failed, serving intelligent QA fallback:', genErr instanceof Error ? genErr.message : genErr);
        }
      }
      return res.json({ script: generateFallbackAutomationScript(prompt, language as 'bn' | 'en', context) });
    }

    return res.status(400).json({ error: 'Unsupported action. Use test-cases, bug-report, or automation-script.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'AI request failed.';
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SQA Live Testing Hub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
