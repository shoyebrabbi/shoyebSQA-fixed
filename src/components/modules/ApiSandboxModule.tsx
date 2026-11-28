import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Copy, History, KeyRound, Play, RotateCcw, ShieldCheck, Terminal, XCircle } from 'lucide-react';
import { SUPABASE_KEY, SUPABASE_URL } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard, createLocalId } from '../../lib/formatters';
import { fetchWithSimulation, friendlyApiError, maskApiKey } from '../../lib/simulatedBackend';
import { saveGuestField } from '../../lib/guestStorage';
import { supabase } from '../../lib/supabaseClient';
import { ApiFuzzRunner } from '../sqa/ApiFuzzRunner';

type ApiTarget = 'express' | 'supabase';
type ExpressMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface HistoryEntry {
  id: string;
  target: ApiTarget;
  method: string;
  endpoint: string;
  status: number | null;
  latencyMs: number;
  at: string;
}

interface AssertionCheck {
  labelBn: string;
  labelEn: string;
  expected: string;
  actual: string;
  passed: boolean;
}

function getByDotPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object' || !path.trim()) return undefined;
  return path
    .trim()
    .split('.')
    .reduce<unknown>((acc, key) => {
      if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
        return (acc as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
}

function base64UrlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function createSampleJwt(): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: 'qa-engineer-101',
      name: 'Nadia Rahman',
      role: 'QA',
      scope: 'sandbox:read sandbox:write',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  return `${header}.${payload}.sqa_demo_signature_verified`;
}

interface DecodedJwt {
  valid: boolean;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  hasSignature?: boolean;
  expired?: boolean | null;
  expDateText?: string;
  error?: string;
}

function decodeJwtToken(token: string): DecodedJwt | null {
  const trimmed = token.trim().replace(/^Bearer\s+/i, '');
  if (!trimmed) return null;
  const parts = trimmed.split('.');
  if (parts.length < 2 || parts.length > 3) {
    return { valid: false, error: 'JWT must have 3 dot-separated segments (header.payload.signature).' };
  }
  try {
    const header = JSON.parse(base64UrlDecode(parts[0])) as Record<string, unknown>;
    const payload = JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
    let expired: boolean | null = null;
    let expDateText: string | undefined;
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
      const expMs = payload.exp * 1000;
      expired = Date.now() >= expMs;
      expDateText = new Date(expMs).toLocaleString();
    }
    return {
      valid: true,
      header,
      payload,
      hasSignature: Boolean(parts[2] && parts[2].trim().length > 0),
      expired,
      expDateText,
    };
  } catch {
    return { valid: false, error: 'Invalid Base64Url or JSON segment inside token.' };
  }
}

function methodBadgeClass(method: string): string {
  const m = method.toUpperCase();
  if (m === 'GET') return 'border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300';
  if (m === 'POST') return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
  if (m === 'PUT' || m === 'PATCH') return 'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300';
  if (m === 'DELETE') return 'border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300';
  return 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]';
}

function statusBadgeClass(status: number | null): string {
  if (status === null) return 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]';
  if (status >= 200 && status < 300) return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
  if (status >= 400 && status < 500) return 'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300';
  if (status >= 500) return 'border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300';
  return 'border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300';
}

export const ApiSandboxModule: React.FC = () => {
  const {
    language,
    isGuestMode,
    users,
    setUsers,
    orders,
    setOrders,
    refreshDatabase,
    showToast,
    markChallengeActivity,
    setLastApiTrace,
    cmsText,
  } = useSqa();

  const bn = language === 'bn';
  const [target, setTarget] = useState<ApiTarget>('express');

  // Express Practice Sandbox State
  const [expressMethod, setExpressMethod] = useState<ExpressMethod>('GET');
  const [itemId, setItemId] = useState('');
  const [querySearch, setQuerySearch] = useState('');
  const [simulateStatus, setSimulateStatus] = useState('none');
  const [delayMs, setDelayMs] = useState('0');
  const [requireAuth, setRequireAuth] = useState(false);
  const [enforceRateLimit, setEnforceRateLimit] = useState(false);
  const [customHeadersText, setCustomHeadersText] = useState(
    '{\n  "Authorization": "Bearer sqa-demo-token-123",\n  "Idempotency-Key": ""\n}'
  );
  const [requestBodyText, setRequestBodyText] = useState(
    '{\n  "name": "Farhana Akter",\n  "email": "farhana.qa@example.test",\n  "role": "QA",\n  "status": "Active",\n  "score": 92\n}'
  );

  // Supabase REST State
  const [supaMethod, setSupaMethod] = useState('GET');
  const [supaResource, setSupaResource] = useState<'sqa_users' | 'sqa_orders'>('sqa_users');
  const [supaRecordId, setSupaRecordId] = useState('');

  // Response & History State
  const [running, setRunning] = useState(false);
  const [simulated, setSimulated] = useState(false);
  const [statusText, setStatusText] = useState('—');
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [responseHeaders, setResponseHeaders] = useState<Record<string, string>>({});
  const [responseBody, setResponseBody] = useState<unknown>(null);
  const [schemaResult, setSchemaResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  // Postman-style API Assertions Config
  const [expectedStatusAssert, setExpectedStatusAssert] = useState('200');
  const [maxLatencyAssert, setMaxLatencyAssert] = useState('500');
  const [jsonPathAssert, setJsonPathAssert] = useState('items');

  // Offline JWT Decoder state
  const [jwtInput, setJwtInput] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [copiedJwt, setCopiedJwt] = useState(false);
  const [activePreset, setActivePreset] = useState<'list200' | 'create201' | 'auth401' | 'rate429' | null>(null);

  const applyPreset = (preset: 'list200' | 'create201' | 'auth401' | 'rate429') => {
    setTarget('express');
    setActivePreset(preset);
    if (preset === 'list200') {
      setExpressMethod('GET');
      setItemId('');
      setQuerySearch('');
      setSimulateStatus('none');
      setDelayMs('0');
      setRequireAuth(false);
      setEnforceRateLimit(false);
      setExpectedStatusAssert('200');
      setJsonPathAssert('items');
    } else if (preset === 'create201') {
      setExpressMethod('POST');
      setItemId('');
      setQuerySearch('');
      setSimulateStatus('none');
      setRequireAuth(false);
      setEnforceRateLimit(false);
      setExpectedStatusAssert('201');
      setJsonPathAssert('item.id');
    } else if (preset === 'auth401') {
      setExpressMethod('GET');
      setItemId('');
      setSimulateStatus('none');
      setRequireAuth(true);
      setEnforceRateLimit(false);
      setCustomHeadersText('{\n  "Authorization": ""\n}');
      setExpectedStatusAssert('401');
      setJsonPathAssert('error');
    } else {
      setExpressMethod('GET');
      setItemId('');
      setSimulateStatus('none');
      setRequireAuth(false);
      setEnforceRateLimit(true);
      setExpectedStatusAssert('429');
      setJsonPathAssert('code');
    }
    showToast(bn ? 'API প্রিসেট কনফিগার করা হয়েছে।' : 'API preset loaded.', 'info');
  };

  const assertionChecks = useMemo<AssertionCheck[]>(() => {
    if (statusCode === null && latencyMs === null) return [];
    const expectedCode = Number(expectedStatusAssert);
    const maxLat = Number(maxLatencyAssert) || 500;
    const checks: AssertionCheck[] = [
      {
        labelBn: 'HTTP স্টেটাস কোড মিল',
        labelEn: 'HTTP Status Code Match',
        expected: `HTTP ${expectedCode}`,
        actual: statusCode !== null ? `HTTP ${statusCode}` : 'N/A',
        passed: statusCode === expectedCode,
      },
      {
        labelBn: `রেসপন্স লেটেন্সি <= ${maxLat} ms`,
        labelEn: `Response Latency <= ${maxLat} ms`,
        expected: `<= ${maxLat} ms`,
        actual: latencyMs !== null ? `${Math.round(latencyMs)} ms` : 'N/A',
        passed: latencyMs !== null && latencyMs <= maxLat,
      },
    ];
    if (jsonPathAssert.trim()) {
      const val = getByDotPath(responseBody, jsonPathAssert);
      const exists = val !== undefined && val !== null;
      checks.push({
        labelBn: `JSON পাথ "${jsonPathAssert.trim()}" উপস্থিত`,
        labelEn: `JSON path "${jsonPathAssert.trim()}" exists`,
        expected: 'Defined (non-null)',
        actual: exists ? (Array.isArray(val) ? `Array(${val.length})` : typeof val) : 'undefined',
        passed: exists,
      });
    }
    return checks;
  }, [statusCode, latencyMs, expectedStatusAssert, maxLatencyAssert, jsonPathAssert, responseBody]);

  const pushHistory = (entry: Omit<HistoryEntry, 'id' | 'at'>) => {
    setHistory((prev) => [
      { ...entry, id: createLocalId(), at: new Date().toLocaleTimeString() },
      ...prev.slice(0, 7),
    ]);
  };

  // Live auto-generated cURL preview
  const liveCurlPreview = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    if (target === 'express') {
      const trimmedId = itemId.trim();
      const basePath =
        trimmedId && ['GET', 'PUT', 'PATCH', 'DELETE'].includes(expressMethod)
          ? `/api/sandbox/items/${encodeURIComponent(trimmedId)}`
          : '/api/sandbox/items';
      const qs = new URLSearchParams();
      if (querySearch.trim()) qs.set('search', querySearch.trim());
      if (simulateStatus !== 'none') qs.set('simulateStatus', simulateStatus);
      if (Number(delayMs) > 0) qs.set('delayMs', delayMs);
      if (requireAuth) qs.set('requireAuth', 'true');
      if (enforceRateLimit) qs.set('enforceRateLimit', 'true');
      const fullUrl = `${origin}${qs.toString() ? `${basePath}?${qs.toString()}` : basePath}`;

      const parts = [`curl -i -X ${expressMethod} "${fullUrl}"`];
      try {
        const hdrs = JSON.parse(customHeadersText || '{}');
        Object.entries(hdrs).forEach(([k, v]) => {
          if (String(v ?? '').trim()) parts.push(`  -H "${k}: ${String(v).replace(/"/g, '\\"')}"`);
        });
      } catch {
        // Ignore invalid draft JSON in live preview
      }
      if (['POST', 'PUT', 'PATCH'].includes(expressMethod)) {
        parts.push('  -H "Content-Type: application/json"');
        parts.push(`  -d '${requestBodyText.replace(/\s+/g, ' ').trim()}'`);
      }
      return parts.join(' \\\n');
    }

    const method = ['BAD_REQUEST', 'UNAUTHORIZED'].includes(supaMethod) ? 'GET' : supaMethod;
    const key = supaResource === 'sqa_users' ? 'id' : 'order_id';
    let url = `${SUPABASE_URL}/rest/v1/${supaResource}`;
    if (method === 'GET') {
      url +=
        supaResource === 'sqa_users'
          ? '?select=id,full_name,email,age,status&limit=100'
          : '?select=order_id,user_id,product_name,quantity,total_price,order_status&limit=100';
    } else if (method === 'DELETE') {
      url += `?${key}=eq.${encodeURIComponent(supaRecordId.trim() || '<ID>')}`;
    }

    const parts = [
      `curl -i -X ${method} "${url}"`,
      `  -H "apikey: ${maskApiKey(SUPABASE_KEY)}"`,
      `  -H "Authorization: Bearer <TOKEN>"`,
    ];
    if (method === 'POST') {
      const sampleBody =
        supaResource === 'sqa_users'
          ? {
              full_name: 'API Test User',
              email: 'api-demo@example.test',
              age: 25,
              status: 'Active',
            }
          : {
              user_id: supaRecordId.trim() || '<USER_ID>',
              product_name: 'API Test Product',
              quantity: 1,
              total_price: 100,
              order_status: 'Pending',
            };
      parts.push('  -H "Content-Type: application/json"');
      parts.push('  -H "Prefer: return=representation"');
      parts.push(`  -d '${JSON.stringify(sampleBody)}'`);
    } else if (method === 'DELETE') {
      parts.push('  -H "Prefer: return=minimal"');
    }
    return parts.join(' \\\n');
  }, [
    target,
    itemId,
    expressMethod,
    querySearch,
    simulateStatus,
    delayMs,
    requireAuth,
    enforceRateLimit,
    customHeadersText,
    requestBodyText,
    supaMethod,
    supaResource,
    supaRecordId,
  ]);

  const decodedJwt = useMemo(() => decodeJwtToken(jwtInput), [jwtInput]);

  const detectedResponseId = useMemo(() => {
    if (!responseBody || typeof responseBody !== 'object') return '';
    if (target === 'express') {
      const single = (responseBody as { item?: { id?: unknown } }).item?.id;
      if (typeof single === 'string' && single.trim()) return single.trim();
      const first = (responseBody as { items?: Array<{ id?: unknown }> }).items?.[0]?.id;
      return typeof first === 'string' && first.trim() ? first.trim() : '';
    }
    if (Array.isArray(responseBody) && responseBody[0] && typeof responseBody[0] === 'object') {
      const rec = responseBody[0] as { id?: unknown; order_id?: unknown };
      const raw = supaResource === 'sqa_users' ? rec.id : rec.order_id;
      return typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '';
    }
    return '';
  }, [responseBody, target, supaResource]);

  const copyResponseJson = async () => {
    if (responseBody === null) return;
    const text = typeof responseBody === 'string' ? responseBody : JSON.stringify(responseBody, null, 2);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    }
    showToast(
      ok
        ? bn ? 'রেসপন্স JSON কপি হয়েছে।' : 'Response JSON copied.'
        : bn ? 'কপি ব্যর্থ হয়েছে।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const copyCurl = async () => {
    const ok = await copyToClipboard(liveCurlPreview);
    if (ok) {
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1800);
    }
    showToast(
      ok
        ? bn ? 'cURL কমান্ড কপি হয়েছে।' : 'cURL command copied.'
        : bn ? 'কপি করা যায়নি।' : 'Could not copy to clipboard.',
      ok ? 'success' : 'error'
    );
  };

  const runExpressRequest = async () => {
    setRunning(true);
    setSchemaResult(null);
    const started = performance.now();
    try {
      let parsedHeaders: Record<string, string> = {};
      if (customHeadersText.trim()) {
        try {
          const obj = JSON.parse(customHeadersText);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
            for (const [k, v] of Object.entries(obj)) {
              if (String(v ?? '').trim()) parsedHeaders[k] = String(v);
            }
          }
        } catch {
          throw new Error(bn ? 'Custom Headers বৈধ JSON নয়।' : 'Custom Headers is not valid JSON.');
        }
      }

      const trimmedId = itemId.trim();
      const basePath =
        trimmedId && ['GET', 'PUT', 'PATCH', 'DELETE'].includes(expressMethod)
          ? `/api/sandbox/items/${encodeURIComponent(trimmedId)}`
          : '/api/sandbox/items';

      const qs = new URLSearchParams();
      if (querySearch.trim()) qs.set('search', querySearch.trim());
      if (simulateStatus !== 'none') qs.set('simulateStatus', simulateStatus);
      if (Number(delayMs) > 0) qs.set('delayMs', delayMs);
      if (requireAuth) qs.set('requireAuth', 'true');
      if (enforceRateLimit) qs.set('enforceRateLimit', 'true');

      const url = qs.toString() ? `${basePath}?${qs.toString()}` : basePath;
      const init: RequestInit = {
        method: expressMethod,
        headers: { ...parsedHeaders },
      };

      if (['POST', 'PUT', 'PATCH'].includes(expressMethod)) {
        try {
          JSON.parse(requestBodyText);
        } catch {
          throw new Error(bn ? 'Request Body বৈধ JSON নয়।' : 'Request Body is not valid JSON.');
        }
        init.headers = { ...init.headers, 'Content-Type': 'application/json' };
        init.body = requestBodyText;
      }

      // Static preview has no live Express server: fall back to the
      // built-in simulated backend and label it clearly in the UI.
      const result = await fetchWithSimulation(url, init);
      const elapsed = performance.now() - started;
      const parsed: unknown = result.data;
      const statusTextMap: Record<number, string> = {
        200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request',
        401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
        405: 'Method Not Allowed', 422: 'Unprocessable Entity',
        429: 'Too Many Requests', 500: 'Internal Server Error',
      };
      const hdrs: Record<string, string> = { ...result.headers };

      setSimulated(result.simulated);
      setStatusCode(result.status);
      setStatusText(`${result.status} ${statusTextMap[result.status] ?? ''}`.trim());
      setLatencyMs(elapsed);
      setResponseHeaders(hdrs);
      setResponseBody(parsed);
      pushHistory({
        target: 'express',
        method: expressMethod,
        endpoint: url,
        status: result.status,
        latencyMs: Math.round(elapsed),
      });
      setLastApiTrace({
        target: 'express',
        method: expressMethod,
        endpoint: url,
        status: result.status,
        latencyMs: Math.round(elapsed),
        requestId: hdrs['x-request-id'],
        requestBody: ['POST', 'PUT', 'PATCH'].includes(expressMethod) ? requestBodyText.slice(0, 600) : undefined,
        responsePreview: (typeof parsed === 'string' ? parsed : JSON.stringify(parsed ?? null, null, 2)).slice(0, 1200),
        capturedAt: new Date().toISOString(),
      });
      markChallengeActivity('testedApiSandbox');

      if (!result.ok) {
        showToast(
          bn
            ? `API প্রতিক্রিয়া: HTTP ${bnNumber(result.status, language)}${result.simulated ? ' (Simulated)' : ''}`
            : `API response: HTTP ${result.status}${result.simulated ? ' (Simulated)' : ''}`,
          'error'
        );
      } else {
        showToast(
          bn
            ? `API অনুরোধ সফল: HTTP ${bnNumber(result.status, language)}${result.simulated ? ' (Simulated)' : ''}`
            : `API request succeeded: HTTP ${result.status}${result.simulated ? ' (Simulated)' : ''}`
        );
      }
    } catch (error) {
      const msg = friendlyApiError(
        error,
        bn ? 'API সার্ভারে পৌঁছানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Could not reach the API server. Please try again.'
      );
      setStatusCode(null);
      setStatusText(bn ? 'অনুরোধ ত্রুটি' : 'Request Error');
      setLatencyMs(performance.now() - started);
      setResponseBody({ error: msg });
      showToast(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  const resetExpressSandbox = async () => {
    try {
      const result = await fetchWithSimulation('/api/sandbox/reset', { method: 'POST' });
      if (!result.ok) {
        throw new Error(`HTTP ${result.status}`);
      }
      setSimulated(result.simulated);
      showToast(
        bn
          ? `Express স্যান্ডবক্স ডেটা রিসেট হয়েছে।${result.simulated ? ' (Simulated)' : ''}`
          : `Express sandbox dataset reset.${result.simulated ? ' (Simulated)' : ''}`
      );
      await runExpressRequest();
    } catch (error) {
      const msg = friendlyApiError(
        error,
        bn ? 'রিসেট করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Reset failed. Please try again.'
      );
      showToast(bn ? `রিসেট ব্যর্থ হয়েছে: ${msg}` : `Reset failed: ${msg}`, 'error');
    }
  };

  const runSupabaseRequest = async () => {
    setSchemaResult(null);
    const started = performance.now();

    if (supaMethod === 'BAD_REQUEST') {
      setStatusCode(400);
      setStatusText('400 Bad Request (Simulated)');
      setLatencyMs(0);
      setResponseHeaders({});
      setResponseBody({ code: 'PGRST100', message: 'Invalid query parameter (local simulation).' });
      pushHistory({ target: 'supabase', method: 'GET', endpoint: `/rest/v1/${supaResource}?bad`, status: 400, latencyMs: 0 });
      setLastApiTrace({
        target: 'supabase',
        method: 'GET',
        endpoint: `/rest/v1/${supaResource}?bad`,
        status: 400,
        latencyMs: 0,
        responsePreview: JSON.stringify({ code: 'PGRST100', message: 'Invalid query parameter (local simulation).' }, null, 2),
        capturedAt: new Date().toISOString(),
      });
      return;
    }
    if (supaMethod === 'UNAUTHORIZED') {
      setStatusCode(401);
      setStatusText('401 Unauthorized (Simulated)');
      setLatencyMs(0);
      setResponseHeaders({});
      setResponseBody({ code: '401', message: 'Authentication required (local simulation).' });
      pushHistory({ target: 'supabase', method: 'GET', endpoint: `/rest/v1/${supaResource}`, status: 401, latencyMs: 0 });
      setLastApiTrace({
        target: 'supabase',
        method: 'GET',
        endpoint: `/rest/v1/${supaResource}`,
        status: 401,
        latencyMs: 0,
        responsePreview: JSON.stringify({ code: '401', message: 'Authentication required (local simulation).' }, null, 2),
        capturedAt: new Date().toISOString(),
      });
      return;
    }

    if (isGuestMode) {
      try {
        let code = 200;
        let body: unknown = supaResource === 'sqa_users' ? users : orders;
        if (supaMethod === 'POST' && supaResource === 'sqa_users') {
          const rec = {
            id: createLocalId(),
            full_name: 'API Demo Tester',
            email: `api-${Date.now()}@example.test`,
            age: 25,
            status: 'QA',
            created_at: new Date().toISOString(),
          };
          const next = [rec, ...users];
          saveGuestField('users', next);
          setUsers(next);
          body = [rec];
          code = 201;
        } else if (supaMethod === 'POST') {
          const uid = supaRecordId.trim() || users[0]?.id;
          if (!users.some((u) => String(u.id) === String(uid))) {
            throw new Error(bn ? 'অর্ডারের জন্য guest user ID দিন।' : 'Provide a valid guest user ID.');
          }
          const rec = {
            order_id: createLocalId(),
            user_id: uid,
            product_name: 'API Demo Product',
            quantity: 1,
            total_price: 100,
            order_status: 'Pending',
            ordered_at: new Date().toISOString(),
          };
          const next = [rec, ...orders];
          saveGuestField('orders', next);
          setOrders(next);
          body = [rec];
          code = 201;
        } else if (supaMethod === 'DELETE') {
          const rid = supaRecordId.trim();
          if (!rid) {
            showToast(bn ? 'DELETE-এর জন্য রেকর্ড আইডি আবশ্যক।' : 'Record ID required for DELETE.', 'error');
            return;
          }
          if (supaResource === 'sqa_users') {
            const next = users.filter((u) => String(u.id) !== rid);
            saveGuestField('users', next);
            setUsers(next);
          } else {
            const next = orders.filter((o) => String(o.order_id) !== rid);
            saveGuestField('orders', next);
            setOrders(next);
          }
          body = null;
          code = 204;
        }

        const elapsed = performance.now() - started;
        setStatusCode(code);
        setStatusText(`${code} Guest Demo`);
        setLatencyMs(elapsed);
        setResponseHeaders({});
        setResponseBody(body);
        pushHistory({ target: 'supabase', method: supaMethod, endpoint: `/guest/${supaResource}`, status: code, latencyMs: Math.round(elapsed) });
        setLastApiTrace({
          target: 'supabase',
          method: supaMethod,
          endpoint: `/guest/${supaResource}`,
          status: code,
          latencyMs: Math.round(elapsed),
          responsePreview: JSON.stringify(body ?? null, null, 2).slice(0, 1200),
          capturedAt: new Date().toISOString(),
        });
        markChallengeActivity('testedApiSandbox');
        showToast(bn ? `Guest API সফল: HTTP ${bnNumber(code, language)}` : `Guest API succeeded: HTTP ${code}`);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Guest API error';
        setStatusCode(400);
        setStatusText('Guest Error');
        setResponseBody({ message: msg });
        showToast(msg, 'error');
      }
      return;
    }

    setRunning(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const headers: Record<string, string> = {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${sessionData.session?.access_token || SUPABASE_KEY}`,
      };
      let url = `${SUPABASE_URL}/rest/v1/${supaResource}`;
      const init: RequestInit = { method: supaMethod, headers };

      if (supaMethod === 'GET') {
        url +=
          supaResource === 'sqa_users'
            ? '?select=id,full_name,email,age,status&limit=100'
            : '?select=order_id,user_id,product_name,quantity,total_price,order_status&limit=100';
      } else if (supaMethod === 'POST') {
        headers['Content-Type'] = 'application/json';
        headers.Prefer = 'return=representation';
        init.body = JSON.stringify(
          supaResource === 'sqa_users'
            ? {
                full_name: 'API Test User',
                email: `api-${Date.now()}@example.test`,
                password: `AUTH_MANAGED_${Date.now()}`,
                age: 25,
                status: 'Active',
              }
            : {
                user_id: supaRecordId.trim(),
                product_name: 'API Test Product',
                quantity: 1,
                total_price: 100,
                order_status: 'Pending',
              }
        );
      } else if (supaMethod === 'DELETE') {
        const rid = supaRecordId.trim();
        if (!rid) {
          showToast(bn ? 'DELETE-এর জন্য রেকর্ড আইডি আবশ্যক।' : 'Record ID required for DELETE.', 'error');
          setRunning(false);
          return;
        }
        const key = supaResource === 'sqa_users' ? 'id' : 'order_id';
        url += `?${key}=eq.${encodeURIComponent(rid)}`;
        headers.Prefer = 'return=minimal';
      }

      const res = await fetch(url, init);
      const elapsed = performance.now() - started;
      const raw = res.status === 204 ? '' : await res.text();
      let parsed: unknown = raw || null;
      try {
        parsed = raw ? JSON.parse(raw) : null;
      } catch {
        // plain text
      }
      setStatusCode(res.status);
      setStatusText(`${res.status} ${res.statusText}`);
      setLatencyMs(elapsed);
      setResponseHeaders({});
      setResponseBody(parsed);
      pushHistory({
        target: 'supabase',
        method: supaMethod,
        endpoint: `/rest/v1/${supaResource}`,
        status: res.status,
        latencyMs: Math.round(elapsed),
      });
      setLastApiTrace({
        target: 'supabase',
        method: supaMethod,
        endpoint: `/rest/v1/${supaResource}`,
        status: res.status,
        latencyMs: Math.round(elapsed),
        requestBody: typeof init.body === 'string' ? init.body.slice(0, 600) : undefined,
        responsePreview: (typeof parsed === 'string' ? parsed : JSON.stringify(parsed ?? raw, null, 2)).slice(0, 1200),
        capturedAt: new Date().toISOString(),
      });
      markChallengeActivity('testedApiSandbox');
      if (res.ok) {
        showToast(bn ? `API অনুরোধ সফল: HTTP ${bnNumber(res.status, language)}` : `API succeeded: HTTP ${res.status}`);
        await refreshDatabase();
      } else {
        showToast(`HTTP ${res.status}`, 'error');
      }
    } catch (error) {
      const msg = friendlyApiError(error, 'Network error');
      setStatusCode(null);
      setStatusText('Network Error');
      setLatencyMs(performance.now() - started);
      setResponseBody({ message: msg });
      showToast(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  const validateSchema = () => {
    if (statusCode !== 200 || responseBody === null) {
      setSchemaResult({
        ok: false,
        msg: bn
          ? 'প্রথমে সফল GET (HTTP 200) অনুরোধ চালান।'
          : 'Run a successful GET (HTTP 200) request first.',
      });
      return;
    }

    const items =
      target === 'express' &&
      responseBody &&
      typeof responseBody === 'object' &&
      'items' in responseBody &&
      Array.isArray((responseBody as { items: unknown[] }).items)
        ? (responseBody as { items: Record<string, unknown>[] }).items
        : Array.isArray(responseBody)
        ? (responseBody as Record<string, unknown>[])
        : [responseBody as Record<string, unknown>];

    if (items.length === 0) {
      setSchemaResult({
        ok: false,
        msg: bn ? 'কোনো রেকর্ড নেই—স্কিমা যাচাই করা যাচ্ছে না।' : 'No records returned to validate.',
      });
      return;
    }

    const requiredFields =
      target === 'express'
        ? ['id', 'name', 'email', 'role', 'status']
        : supaResource === 'sqa_users'
        ? ['id', 'full_name', 'email', 'age', 'status']
        : ['order_id', 'user_id', 'product_name', 'quantity', 'total_price', 'order_status'];

    const errors: string[] = [];
    items.forEach((row, idx) => {
      if (!row || typeof row !== 'object') {
        errors.push(`Row ${idx + 1}: expected object`);
        return;
      }
      requiredFields.forEach((field) => {
        if (row[field] === undefined || row[field] === null) {
          errors.push(`Row ${idx + 1}: missing "${field}"`);
        }
      });
    });

    if (errors.length > 0) {
      setSchemaResult({ ok: false, msg: errors.slice(0, 3).join(' · ') });
    } else {
      setSchemaResult({
        ok: true,
        msg: bn
          ? `${bnNumber(items.length, language)}টি রেকর্ডের JSON Schema যাচাই সফল হয়েছে।`
          : `JSON schema validated for ${items.length} record(s).`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-api-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText(
              'cms-api-kicker',
              'HTTP · REST · প্র্যাকটিস স্যান্ডবক্স ও Supabase',
              'HTTP · REST · Practice Sandbox & Supabase'
            )}
          </p>
          <h2 data-cms-key="cms-api-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-api-title', 'লাইভ REST API পরীক্ষণ স্যান্ডবক্স', 'Live REST API Testing Sandbox')}
          </h2>
          <p data-cms-key="cms-api-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-api-desc',
              'কাস্টম JSON বডি, হেডার ও আসল HTTP স্টেটাসসহ Express API অথবা Supabase REST API পরীক্ষা করুন।',
              'Test the Express API with custom JSON bodies, headers, and real HTTP statuses, or query Supabase REST.'
            )}
          </p>
        </div>

        <div className="sqa-subtle flex w-full max-w-full flex-wrap gap-1 rounded-xl p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setTarget('express')}
            className={`relative flex-1 sm:flex-initial rounded-lg px-3.5 py-2 text-center text-xs font-semibold transition-colors ${
              target === 'express' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {target === 'express' && (
              <motion.span
                layoutId="api-target-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="sqa-btn-primary absolute inset-0 rounded-lg"
              />
            )}
            <span className="relative z-10">Express Practice API</span>
          </button>
          <button
            type="button"
            onClick={() => setTarget('supabase')}
            className={`relative flex-1 sm:flex-initial rounded-lg px-3.5 py-2 text-center text-xs font-semibold transition-colors ${
              target === 'supabase' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {target === 'supabase' && (
              <motion.span
                layoutId="api-target-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="sqa-btn-primary absolute inset-0 rounded-lg"
              />
            )}
            <span className="relative z-10">Supabase REST API</span>
          </button>
        </div>
      </div>

      <div className="grid items-start gap-6 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Left Request Builder */}
        <div className="@container sqa-subtle min-w-0 w-full space-y-4 rounded-xl p-3.5 sm:p-5">
          {target === 'express' ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3">
                <span className="mr-1 text-[11px] font-bold text-[var(--text-muted)]">
                  {bn ? 'দ্রুত প্রিসেট:' : 'Presets:'}
                </span>
                {(
                  [
                    { key: 'list200', method: 'GET', code: 200, label: 'List' },
                    { key: 'create201', method: 'POST', code: 201, label: 'Create' },
                    { key: 'auth401', method: 'GET', code: 401, label: 'Auth Fail' },
                    { key: 'rate429', method: 'GET', code: 429, label: 'Rate Limit' },
                  ] as const
                ).map((preset) => {
                  const isActive = activePreset === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => applyPreset(preset.key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] ring-1 ring-[var(--accent)]/30'
                          : 'sqa-surface hover:border-[var(--accent)]'
                      }`}
                    >
                      <span className={`rounded border px-1 font-mono text-[9px] font-bold ${methodBadgeClass(preset.method)}`}>
                        {preset.method}
                      </span>
                      <span className={`rounded border px-1 font-mono text-[9px] font-bold ${statusBadgeClass(preset.code)}`}>
                        {preset.code}
                      </span>
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 @md:grid-cols-2">
                <div className="min-w-0 text-xs font-semibold">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block truncate">{bn ? 'HTTP পদ্ধতি' : 'HTTP Method'}</span>
                    <span className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${methodBadgeClass(expressMethod)}`}>
                      {expressMethod}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label={bn ? 'HTTP পদ্ধতি' : 'HTTP Method'}
                    className="mt-1.5 grid grid-cols-5 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
                  >
                    {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as ExpressMethod[]).map((m) => {
                      const active = expressMethod === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setExpressMethod(m)}
                          className={`rounded-lg py-1.5 text-center font-mono text-[11px] font-bold transition ${
                            active
                              ? `${methodBadgeClass(m)} shadow-xs`
                              : 'border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block min-w-0 text-xs font-semibold">
                  <span className="block truncate">{bn ? 'সিমুলেটেড HTTP স্টেটাস' : 'Simulate HTTP Status'}</span>
                  <select
                    value={simulateStatus}
                    onChange={(e) => setSimulateStatus(e.target.value)}
                    className="sqa-input mt-1.5 h-10 w-full min-w-0 px-3 font-mono text-xs"
                  >
                    <option value="none">{bn ? 'স্বাভাবিক (আসল লজিক)' : 'Normal (Real Logic)'}</option>
                    <option value="400">400 Bad Request</option>
                    <option value="401">401 Unauthorized</option>
                    <option value="403">403 Forbidden</option>
                    <option value="404">404 Not Found</option>
                    <option value="429">429 Too Many Requests</option>
                    <option value="500">500 Internal Server Error</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 @md:grid-cols-2">
                <label className="block min-w-0 text-xs font-semibold">
                  <span className="block truncate" title="GET / PUT / PATCH / DELETE">
                    {bn ? 'আইটেম আইডি (ID)' : 'Item ID (GET/PUT/PATCH)'}
                  </span>
                  <input
                    value={itemId}
                    onChange={(e) => setItemId(e.target.value)}
                    placeholder="SBX-1001"
                    className="sqa-input mt-1.5 h-10 w-full min-w-0 px-3 font-mono text-xs font-normal"
                  />
                </label>
                <label className="block min-w-0 text-xs font-semibold">
                  <span className="block truncate">{bn ? 'সার্চ কুয়েরি (?search=)' : 'Search Query (?search=)'}</span>
                  <input
                    value={querySearch}
                    onChange={(e) => setQuerySearch(e.target.value)}
                    placeholder="nadia"
                    className="sqa-input mt-1.5 h-10 w-full min-w-0 px-3 text-xs font-normal"
                  />
                </label>
              </div>

              <div className="grid gap-3 @md:grid-cols-[minmax(120px,0.45fr)_minmax(0,1fr)] items-end">
                <label className="block min-w-0 text-xs font-semibold">
                  <span className="block truncate">{bn ? 'নেটওয়ার্ক বিলম্ব (ms)' : 'Delay (ms)'}</span>
                  <input
                    type="number"
                    min={0}
                    max={4000}
                    step={100}
                    value={delayMs}
                    onChange={(e) => setDelayMs(e.target.value)}
                    className="sqa-input mt-1.5 h-10 w-full min-w-0 px-3 font-mono text-xs font-normal"
                  />
                </label>
                <div className="sqa-surface flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={requireAuth}
                      onChange={(e) => setRequireAuth(e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span className="whitespace-nowrap">{bn ? 'Bearer Auth চেক' : 'Require Bearer'}</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={enforceRateLimit}
                      onChange={(e) => setEnforceRateLimit(e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span className="whitespace-nowrap">Rate Limit (5/15s)</span>
                  </label>
                </div>
              </div>

              <label className="block min-w-0 text-xs font-semibold">
                <span className="block">Custom Headers (JSON)</span>
                <textarea
                  rows={3}
                  value={customHeadersText}
                  onChange={(e) => setCustomHeadersText(e.target.value)}
                  className="sqa-input mt-1.5 w-full min-w-0 p-2.5 font-mono text-xs font-normal"
                />
              </label>

              {['POST', 'PUT', 'PATCH'].includes(expressMethod) && (
                <label className="block min-w-0 text-xs font-semibold">
                  <span className="block">Request Body (JSON)</span>
                  <textarea
                    rows={5}
                    value={requestBodyText}
                    onChange={(e) => setRequestBodyText(e.target.value)}
                    className="sqa-input mt-1.5 w-full min-w-0 p-2.5 font-mono text-xs font-normal"
                  />
                </label>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={running}
                  onClick={runExpressRequest}
                  data-button-cms-key="btn-run-api"
                  className="sqa-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                >
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{running ? (bn ? 'চলছে…' : 'Sending…') : bn ? 'অনুরোধ পাঠান' : 'Send Request'}</span>
                </button>
                <button
                  type="button"
                  onClick={resetExpressSandbox}
                  className="sqa-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{bn ? 'রিসেট' : 'Reset'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="block min-w-0 text-xs font-semibold">
                <span className="block">{bn ? 'HTTP পদ্ধতি' : 'HTTP Method'}</span>
                <select
                  value={supaMethod}
                  onChange={(e) => setSupaMethod(e.target.value)}
                  className="sqa-input mt-1.5 w-full min-w-0 px-3 py-2.5 text-sm"
                >
                  <option value="GET">{bn ? 'তথ্য পড়ুন (GET · ২০০)' : 'Read data (GET · 200)'}</option>
                  <option value="POST">{bn ? 'তথ্য তৈরি করুন (POST · ২০১)' : 'Create data (POST · 201)'}</option>
                  <option value="DELETE">{bn ? 'তথ্য মুছুন (DELETE · ২০৪)' : 'Delete data (DELETE · 204)'}</option>
                  <option value="BAD_REQUEST">{bn ? 'ভুল অনুরোধ অনুকরণ (৪০০)' : 'Simulate Bad Request (400)'}</option>
                  <option value="UNAUTHORIZED">{bn ? 'অননুমোদিত অনুরোধ অনুকরণ (৪০১)' : 'Simulate Unauthorized (401)'}</option>
                </select>
              </label>

              <label className="block min-w-0 text-xs font-semibold">
                <span className="block">{bn ? 'সম্পদ (Resource)' : 'Resource'}</span>
                <select
                  value={supaResource}
                  onChange={(e) => setSupaResource(e.target.value as 'sqa_users' | 'sqa_orders')}
                  className="sqa-input mt-1.5 w-full min-w-0 px-3 py-2.5 text-sm"
                >
                  <option value="sqa_users">{bn ? 'ব্যবহারকারী (sqa_users)' : 'Users (sqa_users)'}</option>
                  <option value="sqa_orders">{bn ? 'অর্ডার (sqa_orders)' : 'Orders (sqa_orders)'}</option>
                </select>
              </label>

              <label className="block min-w-0 text-xs font-semibold">
                <span className="block">{bn ? 'রেকর্ড আইডি (DELETE / POST Order-এর জন্য)' : 'Record ID (DELETE / POST Order)'}</span>
                <input
                  value={supaRecordId}
                  onChange={(e) => setSupaRecordId(e.target.value)}
                  placeholder={bn ? 'সঠিক রেকর্ড আইডি দিন' : 'Enter record ID'}
                  className="sqa-input mt-1.5 w-full min-w-0 px-3 py-2.5 font-mono text-xs"
                />
              </label>

              <button
                type="button"
                disabled={running}
                onClick={runSupabaseRequest}
                data-button-cms-key="btn-run-api"
                className="sqa-btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-60"
              >
                {bn ? 'Supabase API অনুরোধ চালান' : 'Run Supabase API Request'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={validateSchema}
            data-button-cms-key="btn-validate-api-schema"
            className="sqa-surface inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <ShieldCheck className="sqa-ui-icon h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{bn ? 'JSON Schema যাচাই করুন' : 'Validate JSON Schema'}</span>
          </button>

          {schemaResult && (
            <p
              aria-live="polite"
              className={`break-words text-xs font-semibold ${
                schemaResult.ok
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {schemaResult.msg}
            </p>
          )}
        </div>

        {/* Right Sticky Response Inspector + Live cURL + History */}
        <div className="min-w-0 w-full space-y-4 @xl:sticky @xl:top-20">
          <div className="sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                {bn ? 'কাঁচা প্রতিক্রিয়া (Raw Response)' : 'Raw Response'}
                {simulated && (
                  <span
                    title={bn ? 'লাইভ ব্যাকএন্ড নেই — অন্তর্নির্মিত সিমুলেটেড ব্যাকএন্ড থেকে উত্তর' : 'No live backend — answered by the built-in simulated backend'}
                    className="inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300"
                  >
                    Simulated
                  </span>
                )}
              </h3>
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {detectedResponseId && (
                  <button
                    type="button"
                    onClick={() => {
                      if (target === 'express') {
                        setItemId(detectedResponseId);
                      } else {
                        setSupaRecordId(detectedResponseId);
                      }
                      showToast(
                        bn
                          ? `রেসপন্স আইডি (${detectedResponseId}) ইনপুটে বসানো হয়েছে।`
                          : `Chained ID (${detectedResponseId}) applied to request.`,
                        'info'
                      );
                    }}
                    className="sqa-surface inline-flex max-w-full items-center gap-1 rounded-md px-2 py-1 font-sans text-[11px] font-semibold text-[var(--accent)] hover:border-[var(--accent)] whitespace-nowrap shrink-0"
                  >
                    <span className="truncate">{bn ? `ID ব্যবহার: ${detectedResponseId}` : `Use ID: ${detectedResponseId}`}</span>
                  </button>
                )}
                <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusBadgeClass(statusCode)}`}>
                  {statusText}
                </span>
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {latencyMs !== null ? `${bnNumber(Math.round(latencyMs), language)} ms` : '—'}
                  </strong>
                </span>
                {responseBody !== null && (
                  <button
                    type="button"
                    onClick={copyResponseJson}
                    className="sqa-surface inline-flex items-center gap-1 rounded-md px-2 py-1 font-sans text-[11px] font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                        <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>{bn ? 'JSON কপি' : 'Copy JSON'}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {Object.keys(responseHeaders).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-b border-[var(--border-subtle)] pb-2.5 font-mono text-[11px] text-[var(--text-muted)]">
                {Object.entries(responseHeaders).map(([k, v]) => (
                  <span key={k} className="break-all">
                    {k}: <strong className="text-[var(--text-primary)]">{v}</strong>
                  </span>
                ))}
              </div>
            )}

            <pre
              aria-live="polite"
              className="sqa-surface sqa-scroll mt-3 max-h-[280px] sm:max-h-[340px] min-h-48 sm:min-h-56 w-full max-w-full overflow-auto rounded-lg p-3 sm:p-4 font-mono text-xs leading-relaxed"
            >
              {responseBody !== null
                ? typeof responseBody === 'string'
                  ? responseBody
                  : JSON.stringify(responseBody, null, 2)
                : bn
                ? 'অনুরোধের ফল এখানে দেখা যাবে।'
                : 'The request result will appear here.'}
            </pre>
          </div>

          {/* Live API Test Assertions Engine */}
          <div className="@container sqa-subtle min-w-0 w-full rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">
                {bn ? 'অটোমেটেড API অ্যাসারশন (Test Assertions)' : 'Automated API Assertions'}
              </span>
              {assertionChecks.length > 0 && (
                <span className="font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                  {assertionChecks.filter((c) => c.passed).length}/{assertionChecks.length} {bn ? 'পাস' : 'passed'}
                </span>
              )}
            </div>

            <div className="grid gap-2.5 @md:grid-cols-3">
              <label className="block min-w-0 text-[11px] font-semibold">
                <span className="block truncate text-[var(--text-muted)]">{bn ? 'প্রত্যাশিত স্টেটাস' : 'Expected Status'}</span>
                <select
                  value={expectedStatusAssert}
                  onChange={(e) => setExpectedStatusAssert(e.target.value)}
                  className="sqa-input mt-1 h-9 w-full min-w-0 px-2.5 font-mono text-xs"
                >
                  <option value="200">200 OK</option>
                  <option value="201">201 Created</option>
                  <option value="204">204 No Content</option>
                  <option value="400">400 Bad Request</option>
                  <option value="401">401 Unauthorized</option>
                  <option value="404">404 Not Found</option>
                  <option value="429">429 Rate Limited</option>
                  <option value="500">500 Server Error</option>
                </select>
              </label>
              <label className="block min-w-0 text-[11px] font-semibold">
                <span className="block truncate text-[var(--text-muted)]">{bn ? 'সর্বোচ্চ লেটেন্সি (ms)' : 'Max Latency (ms)'}</span>
                <input
                  type="number"
                  min={50}
                  max={10000}
                  step={50}
                  value={maxLatencyAssert}
                  onChange={(e) => setMaxLatencyAssert(e.target.value)}
                  className="sqa-input mt-1 h-9 w-full min-w-0 px-2.5 font-mono text-xs"
                />
              </label>
              <label className="block min-w-0 text-[11px] font-semibold">
                <span className="block truncate text-[var(--text-muted)]">{bn ? 'JSON পাথ যাচাই' : 'Assert JSON Key'}</span>
                <input
                  value={jsonPathAssert}
                  onChange={(e) => setJsonPathAssert(e.target.value)}
                  placeholder="items or item.id"
                  className="sqa-input mt-1 h-9 w-full min-w-0 px-2.5 font-mono text-xs"
                />
              </label>
            </div>

            {assertionChecks.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                {bn ? 'অনুরোধ পাঠানোর পর স্বয়ংক্রিয়ভাবে প্রতিটি অ্যাসারশন যাচাই হবে।' : 'Send a request to evaluate all assertion rules automatically.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {assertionChecks.map((chk, idx) => (
                  <div
                    key={idx}
                    className="sqa-surface flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {chk.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                      )}
                      <span className="min-w-0 truncate font-medium">{bn ? chk.labelBn : chk.labelEn}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {chk.expected} vs {chk.actual}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Generated cURL Preview */}
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-[11px]">
              <span className="inline-flex items-center gap-2 font-mono font-semibold text-slate-200">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                </span>
                <Terminal className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                <span>{bn ? 'লাইভ cURL টার্মিনাল' : 'curl-preview.sh'}</span>
              </span>
              <button
                type="button"
                onClick={copyCurl}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-sky-400 hover:text-white"
              >
                {copiedCurl ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>{bn ? 'cURL কপি' : 'Copy cURL'}</span>
                  </>
                )}
              </button>
            </div>
            <pre className="sqa-scroll max-h-48 w-full max-w-full overflow-auto whitespace-pre-wrap break-all p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300">
              {liveCurlPreview}
            </pre>
          </div>

          {/* Offline JWT Token Inspector */}
          <div className="sqa-subtle min-w-0 w-full space-y-3 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{bn ? 'অফলাইন JWT টোকেন ডিকোডার' : 'Offline JWT Decoder'}</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJwtInput(createSampleJwt())}
                  className="sqa-surface rounded-md px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:border-[var(--accent)] whitespace-nowrap shrink-0"
                >
                  {bn ? 'নমুনা JWT বসান' : 'Load Sample JWT'}
                </button>
                {jwtInput && (
                  <button
                    type="button"
                    onClick={() => setJwtInput('')}
                    className="text-[11px] font-semibold text-[var(--text-muted)] hover:underline whitespace-nowrap shrink-0"
                  >
                    {bn ? 'পরিষ্কার' : 'Clear'}
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={2}
              aria-label={bn ? 'JWT টোকেন ইনপুট' : 'JWT token input'}
              value={jwtInput}
              onChange={(e) => setJwtInput(e.target.value)}
              placeholder={bn ? 'এখানে Bearer বা eyJ... JWT টোকেন পেস্ট করুন' : 'Paste a Bearer or eyJ... JWT token to decode locally'}
              className="sqa-input w-full min-w-0 p-2.5 font-mono text-[11px] font-normal break-all"
            />

            {decodedJwt && (
              decodedJwt.valid ? (
                <div className="space-y-2 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <span className={decodedJwt.expired ? 'font-semibold text-rose-600 dark:text-rose-300' : 'font-semibold text-emerald-700 dark:text-emerald-300'}>
                      {decodedJwt.expired === null
                        ? bn ? 'exp ক্লেইম নেই' : 'No exp claim'
                        : decodedJwt.expired
                        ? bn ? 'মেয়াদ উত্তীর্ণ (Expired)' : 'Expired JWT'
                        : bn ? 'সক্রিয় টোকেন (Valid exp)' : 'Active (Not expired)'}
                    </span>
                    {decodedJwt.expDateText && (
                      <span className="text-[var(--text-muted)]">exp: {decodedJwt.expDateText}</span>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                      <div className="border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-slate-300">
                        Header
                      </div>
                      <pre className="sqa-scroll overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-sky-300">
                        {JSON.stringify(decodedJwt.header, null, 2)}
                      </pre>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-slate-300">
                        <span>Payload</span>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyToClipboard(JSON.stringify(decodedJwt.payload, null, 2));
                            if (ok) {
                              setCopiedJwt(true);
                              window.setTimeout(() => setCopiedJwt(false), 1800);
                              showToast(bn ? 'JWT পেলোড কপি হয়েছে।' : 'JWT payload copied.');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-sans text-[10px] font-semibold normal-case text-slate-200 hover:border-sky-400"
                        >
                          {copiedJwt ? (
                            <>
                              <Check className="h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
                              <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>{bn ? 'কপি' : 'Copy'}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="sqa-scroll overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                        {JSON.stringify(decodedJwt.payload, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{decodedJwt.error}</p>
              )
            )}
          </div>

          {/* Request History */}
          {history.length > 0 && (
            <div className="sqa-subtle min-w-0 w-full rounded-xl p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <History className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{bn ? 'সাম্প্রতিক অনুরোধ ইতিহাস' : 'Recent Request History'}</span>
              </div>
              <div className="mt-2.5 space-y-1.5">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTarget(item.target);
                      if (item.target === 'express' && ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(item.method)) {
                        setExpressMethod(item.method as ExpressMethod);
                      }
                    }}
                    className="sqa-surface flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left font-mono text-[11px] transition hover:border-[var(--accent)]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${methodBadgeClass(item.method)}`}>
                        {item.method}
                      </span>
                      <span className="truncate">{item.endpoint}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums text-[var(--text-muted)]">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClass(item.status)}`}>
                        {item.status ?? 'ERR'}
                      </span>
                      <span>{item.latencyMs}ms · {item.at}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live 9-Vector API Contract & Negative Fuzzing Suite */}
      <ApiFuzzRunner />
    </div>
  );
};
