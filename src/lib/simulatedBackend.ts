/**
 * Simulated backend for the static (GitHub Pages) preview.
 *
 * The deployed preview has no live Express server, so /api/* returns the
 * hosting 404 HTML page. Every module that talks to the API must go through
 * `fetchWithSimulation()` here: it tries the real backend first and, when
 * the response is not JSON (or the request fails), answers from this
 * built-in simulated backend instead — with realistic fake data and a
 * clear "Simulated" flag. Raw JSON-parse errors (e.g. "Unexpected token
 * '<'") are never surfaced to the user; see `friendlyApiError()`.
 *
 * The simulated logic mirrors server.ts: same sandbox seed items, same
 * validation rules (400s), same auth guard (401), same rate limit
 * (429 after 5/15s), same idempotency store (replay 201 / conflict 422),
 * same upload validation and same offline AI fallback generators.
 */

export interface SimResult {
  status: number;
  ok: boolean;
  data: unknown;
  headers: Record<string, string>;
  simulated: boolean;
}

export interface SandboxItem {
  id: string;
  name: string;
  email: string;
  role: 'User' | 'QA' | 'Admin';
  status: 'Active' | 'Pending' | 'Blocked';
  score: number;
  createdAt: string;
}

const STORAGE_KEY = 'sqa-sim-sandbox-items-v1';

/** Full app base URL (origin + sub-path, e.g. https://…/shoyebSQA-fixed). */
export function getAppBaseUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:3000';
  const { origin, hostname, pathname } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'http://localhost:3000';
  const basePath = pathname.endsWith('/')
    ? pathname.replace(/\/+$/, '')
    : pathname.replace(/\/[^/]*$/, '');
  return `${origin}${basePath}`;
}

/** Mask a publishable/secret key: first chars + … + last 4. Never render full. */
export function maskApiKey(key: string): string {
  const k = String(key || '');
  if (k.length <= 8) return k ? `${k.slice(0, 2)}…${k.slice(-2)}` : '••••';
  return `${k.slice(0, 14)}…${k.slice(-4)}`;
}

/** Friendly message for any API failure — never a raw JSON-parse error. */
export function friendlyApiError(error: unknown, fallback: string): string {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  if (/Unexpected token|is not valid JSON|JSON\.parse|Unexpected end of JSON/i.test(msg)) {
    return fallback;
  }
  if (/Failed to fetch|NetworkError|Load failed|Network request failed|timed out/i.test(msg)) {
    return fallback;
  }
  if (msg.trim()) return msg;
  return fallback;
}

// --- Simulated state (single in-memory store shared by all modules) ---

const seedItems = (): SandboxItem[] => [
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

let sandboxItems: SandboxItem[] = (() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SandboxItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fall through to seed
  }
  return seedItems();
})();

function persistItems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sandboxItems));
  } catch {
    // Ignore storage failures
  }
}

const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;
const idempotencyCache = new Map<
  string,
  { status: number; body: unknown; payloadHash: string; createdAt: number }
>();
let rateLimitRecord: { count: number; resetAt: number } | null = null;

function makeRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function json(status: number, data: unknown, extraHeaders: Record<string, string> = {}): SimResult {
  return {
    status,
    ok: status >= 200 && status < 300,
    data,
    headers: { 'content-type': 'application/json', ...extraHeaders },
    simulated: true,
  };
}

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Answer one API call from the simulated backend. Returns null when the
 * path is not one the simulator knows (caller then reports a friendly
 * "unavailable" message instead of a raw error).
 */
export async function simulateApiRequest(
  rawUrl: string,
  init: RequestInit = {}
): Promise<SimResult | null> {
  const method = (init.method || 'GET').toUpperCase();
  const url = new URL(rawUrl, window.location.origin);
  const path = url.pathname;
  const query = url.searchParams;
  const requestId = makeRequestId();

  let body: Record<string, unknown> = {};
  if (typeof init.body === 'string' && init.body.trim()) {
    try {
      const parsed: unknown = JSON.parse(init.body);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      return json(400, { error: 'ValidationError', message: 'Request body is not valid JSON.', requestId });
    }
  }

  const headers = new Headers(init.headers || {});
  const delayMs = Math.min(4000, Math.max(0, Number(query.get('delayMs')) || 0));
  if (delayMs > 0) await sleep(delayMs);

  // --- Health probe ---
  if (path === '/api/health' && method === 'GET') {
    return json(200, { ok: true, service: 'sqa-live-testing-hub', timestamp: new Date().toISOString(), simulated: true });
  }

  // --- Security headers audit (simulated hardened headers) ---
  if (path === '/api/security/headers-audit' && method === 'GET') {
    const checks = [
      {
        header: 'X-Content-Type-Options',
        value: 'nosniff',
        status: 'pass',
        noteBn: 'MIME-sniffing আক্রমণ প্রতিরোধ করে (nosniff নির্ধারিত)।',
        noteEn: 'Prevents MIME-type sniffing attacks (nosniff enforced).',
      },
      {
        header: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
        status: 'pass',
        noteBn: 'ক্রস-অরিজিন অনুরোধে সংবেদনশীল URL রেফারার ফাঁস সীমিত করে।',
        noteEn: 'Limits sensitive URL referrer leakage on cross-origin requests.',
      },
      {
        header: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=()',
        status: 'pass',
        noteBn: 'ক্যামেরা, মাইক্রোফোন ও লোকেশনের মতো ব্রাউজার API সীমাবদ্ধ করে।',
        noteEn: 'Restricts sensitive browser APIs (camera, microphone, geolocation).',
      },
      {
        header: 'Cross-Origin-Resource-Policy',
        value: 'same-origin',
        status: 'pass',
        noteBn: 'অন্য অরিজিন থেকে অননুমোদিত রিসোর্স লোড ব্লক করে।',
        noteEn: 'Protects API responses from unauthorized cross-origin reads.',
      },
      {
        header: 'Cache-Control (API)',
        value: 'no-store',
        status: 'pass',
        noteBn: 'সংবেদনশীল API রেসপন্স ব্রাউজার বা প্রক্সিতে ক্যাশ হওয়া থামায়।',
        noteEn: 'Prevents caching of sensitive dynamic API payloads.',
      },
      {
        header: 'Strict-Transport-Security',
        value: 'Managed by hosting (HTTPS)',
        status: 'info',
        noteBn: 'প্রোডাকশনে HTTPS বাধ্যতামূলক করে; স্ট্যাটিক হোস্টিংয়ে তথ্যমূলক।',
        noteEn: 'Enforces HTTPS in production; informational on static hosting.',
      },
      {
        header: 'Content-Security-Policy',
        value: 'Not enforced on static preview',
        status: 'info',
        noteBn: 'ইনলাইন স্ক্রিপ্ট ও অনুমোদিত ফ্রেম-অরিজিন নিয়ন্ত্রণ করে (স্ট্যাটিক প্রিভিউতে ঐচ্ছিক)।',
        noteEn: 'Controls script & frame sources (optional on static preview).',
      },
      {
        header: 'X-Powered-By Exposure',
        value: 'Disabled (Hardened)',
        status: 'pass',
        noteBn: 'সার্ভার ফ্রেমওয়ার্ক ফিঙ্গারপ্রিন্ট কমাতে X-Powered-By হেডার নিষ্ক্রিয় করা হয়েছে।',
        noteEn: 'X-Powered-By header is disabled to prevent Express stack fingerprinting.',
      },
    ];
    return json(200, { auditedAt: new Date().toISOString(), protocol: 'https', checks, simulated: true });
  }

  // --- Upload validation ---
  if (path === '/api/sandbox/validate-upload' && method === 'POST') {
    const filename = body.filename;
    const mimeType = body.mimeType as string | undefined;
    const sizeBytes = Number(body.sizeBytes);
    const maxBytes = Number(body.maxBytes ?? 2 * 1024 * 1024);
    const allowedTypes = Array.isArray(body.allowedTypes)
      ? (body.allowedTypes as string[])
      : ['image/png', 'image/jpeg', 'application/pdf', 'text/csv'];
    const issues: string[] = [];
    if (typeof filename !== 'string' || !filename.trim()) issues.push('Filename is empty.');
    const safeName = String(filename || '')
      .replace(/\.\.[/\\]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);
    if (/\.\.|[/\\]|\x00/.test(String(filename || ''))) {
      issues.push('Path traversal or unsafe characters detected in original filename.');
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      issues.push('File is empty (0 bytes).');
    } else if (sizeBytes > maxBytes) {
      issues.push(`File size (${sizeBytes} bytes) exceeds limit (${maxBytes} bytes).`);
    }
    if (!Array.isArray(allowedTypes) || !allowedTypes.includes(mimeType || '')) {
      issues.push(`MIME type "${mimeType || 'unknown'}" is not in allowed list.`);
    }
    const valid = issues.length === 0;
    return json(valid ? 200 : 400, {
      valid,
      sanitizedFilename: safeName,
      sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : 0,
      mimeType: mimeType || 'unknown',
      issues,
    });
  }

  // --- Sandbox reset ---
  if (path === '/api/sandbox/reset' && method === 'POST') {
    sandboxItems = seedItems();
    persistItems();
    idempotencyCache.clear();
    rateLimitRecord = null;
    return json(200, { reset: true, count: sandboxItems.length });
  }

  // --- Sandbox items collection + single item ---
  const itemMatch = /^\/api\/sandbox\/items(?:\/([^/]+))?$/.exec(path);
  if (itemMatch) {
    // Shared guards (same order as server.ts): rate limit, simulated
    // status, then Bearer auth.
    const now = Date.now();
    if (query.get('enforceRateLimit') === 'true') {
      if (!rateLimitRecord || now > rateLimitRecord.resetAt) {
        rateLimitRecord = { count: 1, resetAt: now + 15000 };
      } else if (rateLimitRecord.count >= 5) {
        return json(
          429,
          {
            error: 'Too Many Requests',
            code: 'RATE_LIMITED',
            message: 'Rate limit exceeded (max 5 requests per 15 seconds in sandbox mode).',
            requestId,
          },
          { 'x-ratelimit-remaining': '0', 'retry-after': String(Math.ceil((rateLimitRecord.resetAt - now) / 1000)) }
        );
      } else {
        rateLimitRecord.count += 1;
      }
    }
    const simulateStatus = Number(query.get('simulateStatus'));
    if ([400, 401, 403, 404, 429, 500].includes(simulateStatus)) {
      const messages: Record<number, { error: string; message: string }> = {
        400: { error: 'Bad Request', message: 'Simulated HTTP 400 validation failure from Express API.' },
        401: { error: 'Unauthorized', message: 'Missing or invalid Bearer token.' },
        403: { error: 'Forbidden', message: 'Authenticated role lacks permission for this resource.' },
        404: { error: 'Not Found', message: 'Requested sandbox resource does not exist.' },
        429: { error: 'Too Many Requests', message: 'Simulated HTTP 429 rate-limit threshold reached.' },
        500: { error: 'Internal Server Error', message: 'Simulated HTTP 500 upstream failure.' },
      };
      return json(simulateStatus, { ...messages[simulateStatus], requestId });
    }
    if (query.get('requireAuth') === 'true') {
      const authHeader = headers.get('authorization') || '';
      if (!authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length < 6) {
        return json(401, {
          error: 'Unauthorized',
          message: 'Provide Authorization: Bearer <token> (minimum 6 characters) when requireAuth=true.',
          requestId,
        });
      }
    }

    const id = itemMatch[1] ? decodeURIComponent(itemMatch[1]) : null;

    if (!id) {
      if (method === 'GET') {
        const search = String(query.get('search') || '').trim().toLowerCase();
        const statusFilter = String(query.get('status') || '').trim();
        const limit = Math.min(100, Math.max(1, Number(query.get('limit')) || 50));
        let results = [...sandboxItems];
        if (search) {
          results = results.filter((item) =>
            [item.id, item.name, item.email, item.role].some((v) => v.toLowerCase().includes(search))
          );
        }
        if (statusFilter) {
          results = results.filter((item) => item.status.toLowerCase() === statusFilter.toLowerCase());
        }
        return json(200, { count: results.length, items: results.slice(0, limit), requestId });
      }
      if (method === 'POST') {
        const idemKey = String(headers.get('idempotency-key') || '').trim();
        const payloadHash = JSON.stringify(body || {});
        if (idemKey && idempotencyCache.has(idemKey)) {
          const cached = idempotencyCache.get(idemKey)!;
          if (Date.now() - cached.createdAt <= IDEMPOTENCY_TTL_MS) {
            if (cached.payloadHash !== payloadHash) {
              return json(422, {
                error: 'Unprocessable Entity',
                code: 'IDEMPOTENCY_CONFLICT',
                message: 'Idempotency-Key was already used with a different request payload.',
                requestId,
              });
            }
            return json(cached.status, cached.body, { 'x-idempotent-replay': 'true' });
          }
          idempotencyCache.delete(idemKey);
        }
        const name = body.name;
        const email = body.email;
        const role = (body.role as string) || 'User';
        const status = (body.status as string) || 'Active';
        const score = Number(body.score ?? 80);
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
        if (!Number.isFinite(score) || score < 0 || score > 100) {
          errors.push('Field "score" must be a number between 0 and 100.');
        }
        if (errors.length > 0) {
          return json(400, { error: 'ValidationError', details: errors, requestId });
        }
        const created: SandboxItem = {
          id: `SBX-${Date.now().toString(36).toUpperCase()}`,
          name: (name as string).trim(),
          email: (email as string).trim().toLowerCase(),
          role: role as SandboxItem['role'],
          status: status as SandboxItem['status'],
          score: Math.round(score),
          createdAt: new Date().toISOString(),
        };
        sandboxItems = [created, ...sandboxItems];
        persistItems();
        const responseBody = { item: created, requestId };
        if (idemKey) {
          idempotencyCache.set(idemKey, { status: 201, body: responseBody, payloadHash, createdAt: Date.now() });
        }
        return json(201, responseBody);
      }
      return json(405, { error: 'Method Not Allowed', allowed: ['GET', 'POST'], requestId });
    }

    // Single-item routes
    const index = sandboxItems.findIndex((item) => item.id === id);
    if (index === -1) {
      return json(404, { error: 'Not Found', message: `Sandbox item "${id}" was not found.`, requestId });
    }
    if (method === 'GET') {
      return json(200, { item: sandboxItems[index], requestId });
    }
    if (method === 'PUT' || method === 'PATCH') {
      const existing = sandboxItems[index];
      const errors: string[] = [];
      if (method === 'PUT' && (typeof body.name !== 'string' || typeof body.email !== 'string')) {
        return json(400, {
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
      if (body.role !== undefined && !['User', 'QA', 'Admin'].includes(String(body.role))) {
        errors.push('Field "role" must be one of User, QA, Admin.');
      }
      if (body.status !== undefined && !['Active', 'Pending', 'Blocked'].includes(String(body.status))) {
        errors.push('Field "status" must be one of Active, Pending, Blocked.');
      }
      if (body.score !== undefined) {
        const s = Number(body.score);
        if (!Number.isFinite(s) || s < 0 || s > 100) errors.push('Field "score" must be a number between 0 and 100.');
      }
      if (errors.length > 0) return json(400, { error: 'ValidationError', details: errors, requestId });
      const updated: SandboxItem = {
        ...existing,
        name: typeof body.name === 'string' ? body.name.trim() : existing.name,
        email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : existing.email,
        role: (body.role as SandboxItem['role']) ?? existing.role,
        status: (body.status as SandboxItem['status']) ?? existing.status,
        score: body.score !== undefined ? Math.round(Number(body.score)) : existing.score,
      };
      sandboxItems[index] = updated;
      persistItems();
      return json(200, { item: updated, requestId });
    }
    if (method === 'DELETE') {
      sandboxItems.splice(index, 1);
      persistItems();
      return { status: 204, ok: true, data: null, headers: { 'content-type': 'application/json' }, simulated: true };
    }
    return json(405, { error: 'Method Not Allowed', allowed: ['GET', 'PUT', 'PATCH', 'DELETE'], requestId });
  }

  // --- AI Copilot (offline intelligent fallback, same as server.ts) ---
  if (path === '/api/ai/sqa-assist' && method === 'POST') {
    const action = String(body.action || '');
    const prompt = String(body.prompt || '').trim();
    const lang = body.language === 'en' ? 'en' : 'bn';
    const context = String(body.context || '');
    if (!prompt) return json(400, { error: 'Prompt text is required.' });
    if (prompt.length > 4000) return json(400, { error: 'Prompt exceeds 4,000 character limit.' });
    if (action === 'test-cases') return json(200, generateFallbackTestCases(prompt, lang, context));
    if (action === 'bug-report') return json(200, generateFallbackBugReport(prompt, lang, context));
    if (action === 'automation-script') return json(200, { script: generateFallbackAutomationScript(prompt, lang, context) });
    return json(400, { error: 'Unsupported action. Use test-cases, bug-report, or automation-script.' });
  }

  return null;
}

// --- Offline AI fallback generators (ported from server.ts) ---

function generateFallbackTestCases(prompt: string, language: 'bn' | 'en', context: string) {
  const isBn = language === 'bn';
  const shortSubject = prompt.slice(0, 60).trim();
  const pos = (id: string, title: string, steps: string, expected: string, priority = 'High') => ({
    id,
    title,
    type: 'Positive',
    priority,
    precondition: isBn
      ? 'ব্যবহারকারী স্যান্ডবক্স পরিবেশে সক্রিয় এবং প্রয়োজনীয় তথ্য প্রস্তুত।'
      : 'User is active in sandbox environment and test inputs are valid.',
    steps,
    expectedResult: expected,
  });
  return {
    summary: isBn
      ? `SQA টেস্টিং স্কোপ: ${shortSubject} — কার্যকরী, নেগেটিভ ও বাউন্ডারি টেস্ট কেস স্যুট।`
      : `SQA Testing Scope: Comprehensive functional, negative, and boundary test cases for ${shortSubject}.`,
    testCases: [
      pos(
        'TC-POS-01',
        isBn ? `সঠিক ডেটা প্রদান করে ${shortSubject} সফল কার্যকারিতা যাচাই` : `Verify successful flow with valid data for ${shortSubject}`,
        isBn ? '১. ফর্মে সব আবশ্যক ঘর সঠিক মানে পূরণ করুন।\n২. সাবমিট বাটনে ক্লিক করুন।' : '1. Fill all required fields with valid standard data.\n2. Click Submit button.',
        isBn ? 'সিস্টেম সফল স্ট্যাটাস কোড (HTTP 200/201) প্রদান করবে এবং ডেটা সঠিকভাবে সংরক্ষিত হবে।' : 'System returns success HTTP status (200/201) and records data correctly.'
      ),
      {
        id: 'TC-POS-02',
        title: isBn ? 'ব্যবসায়িক নিয়ম ও নির্ভুল ক্যালকুলেশন যাচাই' : 'Validate business logic and calculations with standard parameters',
        type: 'Positive',
        priority: 'Medium',
        precondition: isBn ? 'সঠিক টেস্ট ডেটা ও কনফিগারেশন লোড করা আছে।' : 'Correct test data and configurations are loaded.',
        steps: isBn ? '১. প্রয়োজনীয় ব্যবসায়িক প্যারামিটার ইনপুট দিন।\n২. অ্যাকশন সম্পন্ন করুন।' : '1. Enter valid business parameters.\n2. Complete calculation or transaction.',
        expectedResult: isBn ? 'হিসাব সঠিক হবে এবং কোনো লুকায়িত ত্রুটি পরিলক্ষিত হবে না।' : 'Calculations match business rules precisely with zero discrepancy.',
      },
      {
        id: 'TC-NEG-01',
        title: isBn ? 'ফাঁকা বা অবৈধ ডেটা সাবমিট প্রতিরোধ যাচাই' : 'Verify rejection when submitting with empty or invalid payload',
        type: 'Negative',
        priority: 'High',
        precondition: isBn ? 'ইনপুট ফর্ম বা API এন্ডপয়েন্ট প্রস্তুত।' : 'Input form or API endpoint is ready.',
        steps: isBn ? '১. আবশ্যক ফিল্ড ফাঁকা রাখুন অথবা ভুল ফরম্যাটের মান দিন।\n২. সাবমিট বাটনে ক্লিক করুন।' : '1. Leave required fields blank or supply invalid formats.\n2. Click Submit.',
        expectedResult: isBn ? 'সিস্টেম ফর্ম সাবমিট আটকে দেবে এবং অর্থপূর্ণ ত্রুটি বার্তা (HTTP 400) প্রদর্শন করবে।' : 'System blocks submission and displays descriptive validation error (HTTP 400).',
      },
      {
        id: 'TC-NEG-02',
        title: isBn ? 'অননুমোদিত ইনপুট ও বিশেষ ক্যারেক্টার স্যানিটাইজেশন যাচাই' : 'Verify security sanitization against malicious / unauthorized input',
        type: 'Negative',
        priority: 'High',
        precondition: isBn ? 'সিস্টেম ভ্যালিডেশন লেয়ার সক্রিয়।' : 'System validation layer is active.',
        steps: isBn ? '১. ইনপুট ফিল্ডে বিশেষ স্ক্রিপ্ট বা অস্বাভাবিক ক্যারেক্টার প্রবেশ করান।\n২. রিকোয়েস্ট পাঠান।' : '1. Enter special scripting/malicious characters in payload.\n2. Send request.',
        expectedResult: isBn ? 'সিস্টেম ইনপুট স্যানিটাইজ করবে এবং স্ক্রিপ্ট এক্সিকিউট হওয়া প্রতিহত করবে।' : 'System sanitizes inputs and blocks unsafe payload execution safely.',
      },
      {
        id: 'TC-BVA-01',
        title: isBn ? 'ইনপুটের সর্বনিম্ন বৈধ সীমামান (Lower Boundary) যাচাই' : 'Verify minimum valid boundary limit for input parameters',
        type: 'Boundary',
        priority: 'Medium',
        precondition: isBn ? 'ফিল্ডের ন্যূনতম সীমা নির্ধারিত আছে।' : 'Minimum field threshold is defined.',
        steps: isBn ? '১. ফিল্ডের অনুমোদিত সর্বনিম্ন বৈধ মান ইনপুট দিন।\n২. পরবর্তীতে সীমার চেয়ে ১ কম মান দিয়ে টেস্ট করুন।' : '1. Enter minimum acceptable boundary value.\n2. Test with (Min - 1) value.',
        expectedResult: isBn ? 'সর্বনিম্ন মান সফলভাবে গৃহীত হবে এবং সীমার নিচের মান তাৎক্ষণিক প্রত্যাখ্যাত হবে।' : 'Minimum boundary value succeeds; value below threshold is strictly rejected.',
      },
      {
        id: 'TC-BVA-02',
        title: isBn ? 'ইনপুটের সর্বোচ্চ বৈধ সীমামান (Upper Boundary) যাচাই' : 'Verify maximum valid boundary limit for input parameters',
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
    actual_result: isBn ? `প্রত্যাশিত নিয়মের ব্যত্যয় ঘটেছে: ${prompt.trim()}` : `Observed inconsistent behavior: ${prompt.trim()}`,
  };
}

function generateFallbackAutomationScript(prompt: string, language: 'bn' | 'en', context: string) {
  const isBn = language === 'bn';
  const cleanPrompt = prompt.trim();
  const baseUrl = getAppBaseUrl();
  return `import { test, expect } from '@playwright/test';

/**
 * SQA Automated Test Suite
 * Context: ${context || 'General SQA Testing'}
 * Scenario: ${cleanPrompt}
 * Language Mode: ${isBn ? 'Bengali' : 'English'}
 * NOTE: Generated by the built-in offline fallback engine (no live AI key).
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

// --- Public fetch wrapper ---

export interface FetchSimResult extends SimResult {
  /** True when the answer came from the simulated backend. */
  simulated: boolean;
}

/**
 * Try the real backend first; fall back to the simulated backend when the
 * response is not JSON (static hosting returns an HTML 404 page), the
 * request times out, or the network fails. Throws a friendly Error only
 * when neither the real nor the simulated backend can answer.
 */
export async function fetchWithSimulation(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<FetchSimResult> {
  const isApiPath = /^\/api\//.test(url) || url.includes('/api/');
  let realAttempted = false;
  if (isApiPath) {
    try {
      realAttempted = true;
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data: unknown = res.status === 204 ? null : await res.json();
          const headers: Record<string, string> = {};
          ['x-request-id', 'x-ratelimit-remaining', 'retry-after', 'x-idempotent-replay', 'content-type'].forEach(
            (h) => {
              const v = res.headers.get(h);
              if (v) headers[h] = v;
            }
          );
          return { status: res.status, ok: res.ok, data, headers, simulated: false };
        }
        // Non-JSON (e.g. hosting 404 HTML) → fall through to simulation.
      } finally {
        window.clearTimeout(timer);
      }
    } catch {
      // Network failure / timeout → fall through to simulation.
    }
  }
  void realAttempted;
  const simulated = await simulateApiRequest(url, init);
  if (simulated) return simulated;
  throw new Error(
    'The practice API is unavailable in this static preview. Please check your connection and try again.'
  );
}
