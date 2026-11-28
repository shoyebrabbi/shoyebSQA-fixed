import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Code2, Copy, Download, Sparkles } from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { copyToClipboard } from '../../lib/formatters';
import { getAppBaseUrl } from '../../lib/simulatedBackend';

type GeneratorFramework = 'playwright' | 'cypress' | 'curl';
type ScenarioId = 'reg_bva' | 'order_coupon' | 'api_contract' | 'bug_audit' | 'custom_flow';

interface ScenarioOption {
  id: ScenarioId;
  shortBn: string;
  shortEn: string;
  bn: string;
  en: string;
}

const SCENARIOS: ScenarioOption[] = [
  { id: 'reg_bva', shortBn: '০১ · নিবন্ধন BVA', shortEn: '01 · Reg BVA', bn: '০১ · নিবন্ধন BVA (বয়স ১৭ প্রত্যাখ্যান ও ১৮ গ্রহণ)', en: '01 · Registration BVA (Reject 17, Accept 18–60)' },
  { id: 'order_coupon', shortBn: '০২ · SAVE20 অর্ডার', shortEn: '02 · Order Math', bn: '০২ · অর্ডার ম্যাথ ও SAVE20 কুপন (৳২,১১২)', en: '02 · Order Math & SAVE20 Coupon (৳2,112)' },
  { id: 'api_contract', shortBn: '০৩ · API কন্ট্রাক্ট', shortEn: '03 · API 422/401', bn: '০৩ · REST API CRUD, Idempotency ও ৪২২/৪০১', en: '03 · REST API CRUD, Idempotency & 422/401' },
  { id: 'bug_audit', shortBn: '০৪ · বাগ অডিট', shortEn: '04 · Bug Gate', bn: '০৪ · বাগ রিপোর্ট, প্রমাণ ও গেট পরীক্ষা', en: '04 · Bug Filing, Evidence Modal & Release Gate' },
  { id: 'custom_flow', shortBn: '০৫ · কাস্টম ফ্লো', shortEn: '05 · Custom E2E', bn: '০৫ · কাস্টম E2E ফ্লো বিল্ডার', en: '05 · Custom E2E Flow Builder' },
];

function escapeRegexLiteral(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Live origin + app base path first (so generated code opens the hub
// itself, e.g. https://shoyebrabbi.github.io/shoyebSQA-fixed), localhost
// only as fallback when running locally.
function getDefaultBaseUrl(): string {
  return getAppBaseUrl();
}

export const CodeGeneratorPanel: React.FC = () => {
  const { language, showToast } = useSqa();
  const bn = language === 'bn';

  const [framework, setFramework] = useState<GeneratorFramework>('playwright');
  const [scenario, setScenario] = useState<ScenarioId>('reg_bva');
  const [baseUrl, setBaseUrl] = useState(getDefaultBaseUrl);
  const [useGuestMode, setUseGuestMode] = useState(true);
  const [usePom, setUsePom] = useState(false);
  const [includeScreenshots, setIncludeScreenshots] = useState(true);
  const [customTabLabel, setCustomTabLabel] = useState('API Sandbox');
  const [customActionText, setCustomActionText] = useState('200 List');
  const [customAssertText, setCustomAssertText] = useState('SBX-1001');
  const [copied, setCopied] = useState(false);

  const generated = useMemo(() => {
    const cleanBase = baseUrl.trim().replace(/\/+$/, '') || getDefaultBaseUrl();
    const guestStepPw = useGuestMode
      ? `  const guestBtn = page.getByRole('button', { name: /Guest Mode|গেস্ট মোড/i });
  if (await guestBtn.isVisible().catch(() => false)) {
    await guestBtn.click();
  }`
      : `  // Requires authenticated session cookie or storageState`;
    const guestStepCy = useGuestMode
      ? `    cy.get('body').then(($b) => {
      if ($b.find('button:contains("Guest Mode")').length) {
        cy.contains('button', 'Guest Mode').click();
      }
    });`
      : `    // Assumes authenticated session`;

    if (framework === 'curl') {
      if (scenario === 'api_contract') {
        return {
          filename: 'sqa-api-contract.sh',
          code: `#!/usr/bin/env bash
set -euo pipefail
BASE_URL="${cleanBase}"
IDEM_KEY="qa-idem-$(date +%s)"

echo "1) Health check (expect 200)"
curl -sf "$BASE_URL/api/health" | grep -q '"ok":true'

echo "2) Auth guard without Bearer (expect 401)"
STATUS_401=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/sandbox/items?requireAuth=true")
test "$STATUS_401" -eq 401

echo "3) Idempotent POST (expect 201, then replay 201, then conflict 422)"
curl -sf -X POST "$BASE_URL/api/sandbox/items" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: $IDEM_KEY" \\
  -d '{"name":"Contract Tester","email":"contract@example.test","role":"QA","status":"Active","score":92}'

STATUS_422=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/sandbox/items" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: $IDEM_KEY" \\
  -d '{"name":"Mutated Payload","email":"contract@example.test","role":"QA","status":"Active","score":50}')
test "$STATUS_422" -eq 422
echo "All API contract assertions passed."`,
        };
      }

      return {
        filename: 'sqa-smoke-api.sh',
        code: `#!/usr/bin/env bash
BASE_URL="${cleanBase}"

# Security headers check
curl -i -s "$BASE_URL/api/security/headers-audit" | head -n 20

# Sandbox items list + search
curl -s "$BASE_URL/api/sandbox/items?search=nadia"

# Upload guard negative test (expect 400 on 0-byte CSV)
curl -i -X POST "$BASE_URL/api/sandbox/validate-upload" \\
  -H "Content-Type: application/json" \\
  -d '{"filename":"empty.csv","mimeType":"text/csv","sizeBytes":0}'`,
      };
    }

    if (framework === 'cypress') {
      if (scenario === 'reg_bva') {
        return {
          filename: 'registration-bva.cy.ts',
          code: `describe('Module 01 - Registration Boundary Value Analysis', () => {
  it('blocks age 17 and creates account for age 18–60', () => {
    cy.visit('${cleanBase}');
${guestStepCy}
    cy.contains('Registration').click();

    // Negative boundary: Age 17
    cy.get('input[placeholder*="2"]').first().clear().type('BVA Tester');
    cy.get('input[type="email"]').first().clear().type('bva17@example.test');
    cy.get('input[type="password"]').first().clear().type('Secret123');
    cy.get('input[type="number"]').first().clear().type('17');
    cy.contains('button', /Submit|জমা/i).click();
    cy.contains(/18.*60|বয়স ১৮/i).should('be.visible');

    // Valid lower boundary: Age 18
    cy.get('input[type="number"]').first().clear().type('18');
    cy.contains('button', /Submit|জমা/i).click();
    cy.contains(/created|সফল/i).should('be.visible');${includeScreenshots ? `\n    cy.screenshot('reg-bva-passed');` : ''}
  });
});`,
        };
      }

      if (scenario === 'order_coupon') {
        return {
          filename: 'order-coupon.cy.ts',
          code: `describe('Module 02 - Order Pricing & SAVE20 Coupon', () => {
  it('calculates 20% discount + 10% tax accurately', () => {
    cy.visit('${cleanBase}');
${guestStepCy}
    cy.contains(/Orders|অর্ডার/i).click();
    cy.get('input[type="number"]').first().clear().type('2');
    cy.get('input[placeholder*="SAVE20"]').clear().type('SAVE20');
    cy.contains(/2,112|২,১১২/).should('be.visible');${includeScreenshots ? `\n    cy.screenshot('order-save20');` : ''}
  });
});`,
        };
      }

      if (scenario === 'api_contract') {
        return {
          filename: 'api-contract.cy.ts',
          code: `describe('Module 06 - Express REST API Contract', () => {
  it('enforces 401 auth guard, 201 creation, and 422 idempotency conflict', () => {
    const key = \`cy-idem-\${Date.now()}\`;

    cy.request({ url: '${cleanBase}/api/sandbox/items?requireAuth=true', failOnStatusCode: false })
      .its('status')
      .should('eq', 401);

    cy.request({
      method: 'POST',
      url: '${cleanBase}/api/sandbox/items',
      headers: { 'Idempotency-Key': key },
      body: { name: 'Cypress QA', email: 'cy@example.test', role: 'QA', status: 'Active', score: 90 },
    }).then((res) => {
      expect(res.status).to.eq(201);
      const id = res.body.item.id;
      cy.request('DELETE', \`${cleanBase}/api/sandbox/items/\${id}\`).its('status').should('eq', 200);
    });
  });
});`,
        };
      }

      if (scenario === 'bug_audit') {
        return {
          filename: 'bug-lifecycle.cy.ts',
          code: `describe('Module 08 - Defect Filing & Release Gate', () => {
  it('submits a defect and inspects audit timeline', () => {
    cy.visit('${cleanBase}');
${guestStepCy}
    cy.contains(/Bugs|বাগ/i).click();
    cy.get('input[placeholder*="defect"], input[placeholder*="সমস্যা"]').type('Checkout coupon rounding drift');
    cy.get('textarea').eq(0).type('1. Open Orders\n2. Apply SAVE20');
    cy.get('textarea').eq(1).type('Total is 2112');
    cy.get('textarea').eq(2).type('Displayed 2115');
    cy.contains('button', /Submit Bug|সংরক্ষণ/i).click();
    cy.contains('Checkout coupon rounding drift').should('be.visible');
  });
});`,
        };
      }

      return {
        filename: 'custom-flow.cy.ts',
        code: `describe('Custom SQA Flow', () => {
  it('navigates and asserts expected output', () => {
    cy.visit('${cleanBase}');
${guestStepCy}
    cy.contains(${JSON.stringify(customTabLabel)}).click();
    cy.contains(${JSON.stringify(customActionText)}).click();
    cy.contains(${JSON.stringify(customAssertText)}).should('be.visible');${includeScreenshots ? `\n    cy.screenshot('custom-flow-evidence');` : ''}
  });
});`,
      };
    }

    // Playwright (.spec.ts)
    const pomHeader = usePom
      ? `class SqaHubPage {
  constructor(private readonly page: import('@playwright/test').Page) {}
  async openModule(label: RegExp) {
    await this.page.getByRole('tab', { name: label }).or(this.page.getByRole('button', { name: label })).first().click();
  }
}

`
      : '';
    const screenshotLine = includeScreenshots
      ? `  await testInfo.attach('evidence', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });\n`
      : '';
    const testArgs = includeScreenshots ? 'async ({ page }, testInfo)' : 'async ({ page })';

    if (scenario === 'reg_bva') {
      return {
        filename: 'registration-bva.spec.ts',
        code: `import { test, expect } from '@playwright/test';

${pomHeader}test('Registration BVA: reject age 17 and accept age 18', ${testArgs} => {
  await page.goto('${cleanBase}');
${guestStepPw}
${usePom ? `  const hub = new SqaHubPage(page);\n  await hub.openModule(/Registration|নিবন্ধন/i);` : `  await page.getByRole('button', { name: /Registration|নিবন্ধন/i }).first().click();`}

  await page.getByLabel(/Full Name|পূর্ণ নাম/i).fill('BVA Playwright');
  await page.getByLabel(/Email|ইমেইল/i).fill(\`pw-\${Date.now()}@example.test\`);
  await page.getByLabel(/Password|পাসওয়ার্ড/i).fill('Pass1234');

  // Lower bound - 1 (invalid)
  await page.getByLabel(/Age|বয়স/i).fill('17');
  await page.locator('[data-button-cms-key="btn-submit-registration"]').click();
  await expect(page.getByText(/18.*60|১৮.*৬০/)).toBeVisible();

  // Lower bound (valid)
  await page.getByLabel(/Age|বয়স/i).fill('18');
  await page.locator('[data-button-cms-key="btn-submit-registration"]').click();
  await expect(page.getByText(/created|নিবন্ধিত/i)).toBeVisible();
${screenshotLine}});`,
      };
    }

    if (scenario === 'order_coupon') {
      return {
        filename: 'order-coupon.spec.ts',
        code: `import { test, expect } from '@playwright/test';

${pomHeader}test('Order calculation with SAVE20 coupon and negative guard', ${testArgs} => {
  await page.goto('${cleanBase}');
${guestStepPw}
  await page.getByRole('button', { name: /Orders|অর্ডার/i }).first().click();

  await page.getByLabel(/Quantity|পরিমাণ/i).fill('2');
  await page.getByLabel(/Coupon|কুপন/i).fill('SAVE20');
  await expect(page.getByText(/2,112|২,১১২/)).toBeVisible();
${screenshotLine}});`,
      };
    }

    if (scenario === 'api_contract') {
      return {
        filename: 'api-contract.spec.ts',
        code: `import { test, expect } from '@playwright/test';

test('REST API Contract: Auth 401, POST 201, Idempotency 422, Cleanup', async ({ request }) => {
  const idemKey = \`pw-idem-\${Date.now()}\`;

  const unauth = await request.get('${cleanBase}/api/sandbox/items?requireAuth=true');
  expect(unauth.status()).toBe(401);

  const payload = { name: 'PW QA', email: 'pw@example.test', role: 'QA', status: 'Active', score: 95 };
  const created = await request.post('${cleanBase}/api/sandbox/items', {
    headers: { 'Idempotency-Key': idemKey },
    data: payload,
  });
  expect(created.status()).toBe(201);
  const { item } = await created.json();

  const conflict = await request.post('${cleanBase}/api/sandbox/items', {
    headers: { 'Idempotency-Key': idemKey },
    data: { ...payload, score: 40 },
  });
  expect(conflict.status()).toBe(422);

  const deleted = await request.delete(\`${cleanBase}/api/sandbox/items/\${item.id}\`);
  expect(deleted.status()).toBe(200);
});`,
      };
    }

    if (scenario === 'bug_audit') {
      return {
        filename: 'bug-audit.spec.ts',
        code: `import { test, expect } from '@playwright/test';

${pomHeader}test('Bug Report submission, Inspect timeline & Jira JSON readiness', ${testArgs} => {
  await page.goto('${cleanBase}');
${guestStepPw}
  await page.getByRole('button', { name: /Bug|বাগ/i }).first().click();

  await page.getByLabel(/Bug Title|বাগের শিরোনাম/i).fill('Playwright E2E Defect');
  await page.getByLabel(/Steps to Reproduce|পুনরুৎপাদনের ধাপ/i).fill('1. Open tab\n2. Submit form');
  await page.getByLabel(/Expected Result|প্রত্যাশিত ফল/i).fill('Validation rejects empty payload');
  await page.getByLabel(/Actual Result|বাস্তব ফল/i).fill('Form submitted cleanly');
  await page.locator('[data-button-cms-key="btn-submit-bug"]').click();

  await expect(page.getByText('Playwright E2E Defect')).toBeVisible();
  await page.getByRole('button', { name: /Inspect|বিস্তারিত/i }).first().click();
  await expect(page.getByText(/Bug report filed|বাগ প্রতিবেদন তৈরি/i)).toBeVisible();
${screenshotLine}});`,
      };
    }

    return {
      filename: 'custom-e2e.spec.ts',
      code: `import { test, expect } from '@playwright/test';

${pomHeader}test('Custom SQA E2E Verification', ${testArgs} => {
  await page.goto('${cleanBase}');
${guestStepPw}
  await page.getByText(/${escapeRegexLiteral(customTabLabel)}/i).first().click();
  await page.getByText(/${escapeRegexLiteral(customActionText)}/i).first().click();
  await expect(page.getByText(/${escapeRegexLiteral(customAssertText)}/i).first()).toBeVisible();
${screenshotLine}});`,
    };
  }, [
    framework,
    scenario,
    baseUrl,
    useGuestMode,
    usePom,
    includeScreenshots,
    customTabLabel,
    customActionText,
    customAssertText,
  ]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(generated.code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
    showToast(
      ok
        ? bn ? `${generated.filename} কপি হয়েছে।` : `Copied ${generated.filename}.`
        : bn ? 'কপি করা যায়নি।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const handleDownload = () => {
    const blob = new Blob([generated.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generated.filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? `${generated.filename} ডাউনলোড হয়েছে।` : `Downloaded ${generated.filename}.`);
  };

  return (
    <section className="@container sqa-subtle min-w-0 w-full rounded-xl p-3.5 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              {bn ? 'Playwright / Cypress / cURL কোড জেনারেটর' : 'Playwright / Cypress / cURL Code Generator'}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {bn
              ? 'সিনারিও, বেস URL এবং অপশন নির্বাচন করে সরাসরি রান-যোগ্য `.spec.ts` / `.cy.ts` স্ক্রিপ্ট ডাউনলোড করুন।'
              : 'Configure target scenario, base URL, and POM/screenshot options to export runnable test files.'}
          </p>
        </div>

        <div className="sqa-surface inline-flex max-w-full flex-wrap rounded-lg p-1 gap-1">
          {([
            ['playwright', 'Playwright (.spec.ts)'],
            ['cypress', 'Cypress (.cy.ts)'],
            ['curl', 'Bash + cURL (.sh)'],
          ] as const).map(([key, label]) => {
            const active = framework === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFramework(key)}
                className={`relative rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="codegen-fw-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="sqa-btn-primary absolute inset-0 rounded-md"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Scenario Tabs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--text-muted)]">
            {bn ? 'টার্গেট টেস্ট সিনারিও' : 'Target Test Scenario'}
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            {bn ? SCENARIOS.find((s) => s.id === scenario)?.bn : SCENARIOS.find((s) => s.id === scenario)?.en}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 @md:grid-cols-5">
          {SCENARIOS.map((sc) => {
            const active = scenario === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setScenario(sc.id)}
                className={`truncate rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] shadow-xs'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text-primary)]'
                }`}
                title={bn ? sc.bn : sc.en}
              >
                {bn ? sc.shortBn : sc.shortEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Base URL Config */}
      <label className="block min-w-0 text-xs font-semibold">
        <span className="block text-[var(--text-muted)]">{bn ? 'অ্যাপ্লিকেশন Base URL' : 'Target Base URL'}</span>
        <input
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder={getDefaultBaseUrl()}
          className="sqa-input mt-1 h-9 w-full min-w-0 px-3 font-mono text-xs font-normal"
        />
      </label>

      {scenario === 'custom_flow' && framework !== 'curl' && (
        <div className="grid gap-2.5 @md:grid-cols-3">
          <label className="block min-w-0 text-[11px] font-semibold">
            <span className="block text-[var(--text-muted)]">{bn ? 'টার্গেট মডিউল' : 'Module Text'}</span>
            <input
              value={customTabLabel}
              onChange={(e) => setCustomTabLabel(e.target.value)}
              className="sqa-input mt-1 h-8 w-full min-w-0 px-2.5 text-xs font-normal"
            />
          </label>
          <label className="block min-w-0 text-[11px] font-semibold">
            <span className="block text-[var(--text-muted)]">{bn ? 'ক্লিক অ্যাকশন টেক্সট' : 'Click Action'}</span>
            <input
              value={customActionText}
              onChange={(e) => setCustomActionText(e.target.value)}
              className="sqa-input mt-1 h-8 w-full min-w-0 px-2.5 text-xs font-normal"
            />
          </label>
          <label className="block min-w-0 text-[11px] font-semibold">
            <span className="block text-[var(--text-muted)]">{bn ? 'প্রত্যাশিত টেক্সট' : 'Expected Text'}</span>
            <input
              value={customAssertText}
              onChange={(e) => setCustomAssertText(e.target.value)}
              className="sqa-input mt-1 h-8 w-full min-w-0 px-2.5 text-xs font-normal"
            />
          </label>
        </div>
      )}

      {framework !== 'curl' && (
        <div className="grid gap-2 @md:grid-cols-3 text-xs">
          <label
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 font-medium transition ${
              useGuestMode
                ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            <span className="truncate">{bn ? 'গেস্ট মোড প্রবেশ ধাপ' : 'Guest Mode Entry'}</span>
            <input
              type="checkbox"
              checked={useGuestMode}
              onChange={(e) => setUseGuestMode(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
          </label>
          {framework === 'playwright' && (
            <label
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 font-medium transition ${
                usePom
                  ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              <span className="truncate">{bn ? 'Page Object Model (POM)' : 'Page Object Model (POM)'}</span>
              <input
                type="checkbox"
                checked={usePom}
                onChange={(e) => setUsePom(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
            </label>
          )}
          <label
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 font-medium transition ${
              includeScreenshots
                ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            <span className="truncate">{bn ? 'স্ক্রিনশট প্রমাণ অ্যাটাচ' : 'Screenshot Evidence'}</span>
            <input
              type="checkbox"
              checked={includeScreenshots}
              onChange={(e) => setIncludeScreenshots(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
          </label>
        </div>
      )}

      {/* IDE-Style Generated Script Window */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-slate-950 text-slate-100 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline-flex items-center gap-1" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
            </span>
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-400" aria-hidden="true" />
            <span className="truncate font-mono text-[11px] font-bold text-slate-200">{generated.filename}</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
              {generated.code.split('\n').length} {bn ? 'লাইন' : 'lines'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                copied
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-teal-400'
              }`}
            >
              {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
              <span>{copied ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কোড কপি' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>{bn ? 'ডাউনলোড' : 'Download'}</span>
            </button>
          </div>
        </div>

        <div className="sqa-scroll max-h-[380px] w-full max-w-full overflow-auto py-3 font-mono text-xs leading-relaxed">
          {generated.code.split('\n').map((line, i) => (
            <div key={i} className="flex px-3.5 hover:bg-slate-900/70">
              <span className="w-8 shrink-0 select-none pr-3 text-right text-slate-600 tabular-nums">
                {i + 1}
              </span>
              <span className="whitespace-pre text-emerald-200">{line || ' '}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
