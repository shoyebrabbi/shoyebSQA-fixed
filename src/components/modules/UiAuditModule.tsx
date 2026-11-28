import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Bug,
  CheckCircle2,
  Download,
  Eye,
  HelpCircle,
  ImageOff,
  Monitor,
  ScanSearch,
  Smartphone,
  Tablet,
  XCircle,
} from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, themeContrastRatio } from '../../lib/formatters';

interface A11yFinding {
  id: string;
  rule: string;
  severity: 'Critical' | 'Major' | 'Minor';
  messageBn: string;
  messageEn: string;
}

interface DomScanSummary {
  brokenImages: number;
  unlabeledControls: number;
  hasHorizontalOverflow: boolean;
  interactiveCount: number;
  headingsCount: number;
  headingSkips: number;
  positiveTabIndex: number;
  tinyTargets: number;
  hasHeaderLandmark: boolean;
  hasMainLandmark: boolean;
  primaryContrast: number;
  mutedContrast: number;
  selectedPairContrast: number;
  selectedPairPass: boolean;
  scorePct: number;
  findings: A11yFinding[];
  scannedAt: string;
}

function cssColorToHex(value: string, fallback: string): string {
  const v = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  }
  const match = v.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!match) return fallback;
  const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
  return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`;
}

function readVarHex(varName: string, fallback: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(${varName})`;
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return cssColorToHex(resolved, fallback);
}

export const UiAuditModule: React.FC = () => {
  const { language, bugToggles, logBugShortcut, showToast, cmsText } = useSqa();
  const bn = language === 'bn';
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [visionMode, setVisionMode] = useState<'normal' | 'protanopia' | 'grayscale'>('normal');
  const [showHint, setShowHint] = useState(false);

  // Interactive Contrast & Accessibility Checker state
  const [fgColor, setFgColor] = useState('#172033');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [domScan, setDomScan] = useState<DomScanSummary | null>(null);
  // Real load state of the product preview image — the "valid source"
  // claim below is driven by this, never assumed. BASE_URL keeps the
  // path correct on sub-path hosting (e.g. GitHub Pages project sites),
  // where an absolute "/icon.svg" 404s.
  const [previewImgOk, setPreviewImgOk] = useState(true);
  const previewImgSrc = `${import.meta.env.BASE_URL}icon.svg`;

  const buggyUi = bugToggles.uiOverlapAndBrokenImage;
  const ratio = useMemo(() => themeContrastRatio(fgColor, bgColor), [fgColor, bgColor]);
  const passesAA = ratio >= 4.5;
  const passesAAA = ratio >= 7.0;

  const runLiveDomScan = async () => {
    const findings: A11yFinding[] = [];

    // Wait for in-flight images to settle, then probe real load state.
    // A still-loading image must not be reported as "0 broken images":
    // images that never finish loading (or decode-fail) count as broken.
    const imgEls = Array.from(document.querySelectorAll('img'));
    await new Promise((r) => window.setTimeout(r, 350));
    await Promise.all(
      imgEls.map((img) =>
        img.complete
          ? Promise.resolve()
          : Promise.race([
              img.decode().then(() => undefined).catch(() => undefined),
              new Promise((r) => window.setTimeout(r, 800)),
            ])
      )
    );
    const brokenImgEls = imgEls.filter(
      (img) => !img.alt.trim() || !img.complete || img.naturalWidth === 0 || !img.getAttribute('src')
    );
    const brokenImages = brokenImgEls.length;
    if (brokenImages > 0) {
      findings.push({
        id: 'WCAG-1.1.1',
        rule: 'WCAG 1.1.1 Non-text Content',
        severity: 'Major',
        messageBn: `${bnNumber(brokenImages, language)}টি ছবিতে alt টেক্সট অনুপস্থিত অথবা উৎস ভাঙা।`,
        messageEn: `${brokenImages} image(s) missing alt text or failing to load.`,
      });
    }

    const controls = Array.from(document.querySelectorAll('input, select, textarea'));
    const unlabeledEls = controls.filter((el) => {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      if (el.getAttribute('type') === 'hidden' || el.classList.contains('sr-only')) return false;
      const hasAria = Boolean(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'));
      const hasIdLabel = el.id ? Boolean(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) : false;
      const inLabel = Boolean(el.closest('label'));
      return !hasAria && !hasIdLabel && !inLabel;
    });
    const unlabeledControls = unlabeledEls.length;
    if (unlabeledControls > 0) {
      findings.push({
        id: 'WCAG-1.3.1',
        rule: 'WCAG 1.3.1 Info & Relationships',
        severity: 'Major',
        messageBn: `${bnNumber(unlabeledControls, language)}টি ফর্ম ইনপুটে <label> বা aria-label নেই।`,
        messageEn: `${unlabeledControls} visible form control(s) lack a label or aria-label.`,
      });
    }

    const headingEls = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    let headingSkips = 0;
    let prevLevel = 0;
    headingEls.forEach((h) => {
      const level = Number(h.tagName.slice(1));
      if (prevLevel > 0 && level - prevLevel > 1) headingSkips += 1;
      prevLevel = level;
    });
    if (headingSkips > 0) {
      findings.push({
        id: 'WCAG-2.4.6',
        rule: 'WCAG 2.4.6 Heading Hierarchy',
        severity: 'Minor',
        messageBn: `হেডিং স্তরে ${bnNumber(headingSkips, language)}টি জাম্প (যেমন h1 → h3) শনাক্ত হয়েছে।`,
        messageEn: `${headingSkips} skipped heading level(s) detected in DOM hierarchy.`,
      });
    }

    const positiveTabIndex = Array.from(document.querySelectorAll('[tabindex]')).filter((el) => {
      const val = Number(el.getAttribute('tabindex'));
      return Number.isFinite(val) && val > 0;
    }).length;
    if (positiveTabIndex > 0) {
      findings.push({
        id: 'WCAG-2.4.3',
        rule: 'WCAG 2.4.3 Focus Order',
        severity: 'Minor',
        messageBn: `${bnNumber(positiveTabIndex, language)}টি এলিমেন্টে tabindex > 0 ব্যবহার হয়েছে।`,
        messageEn: `${positiveTabIndex} element(s) use positive tabindex (> 0), breaking natural focus order.`,
      });
    }

    const interactiveEls = Array.from(document.querySelectorAll('button, a[href], input, select'));
    const tinyTargets = Array.from(document.querySelectorAll('button, a[href]')).filter((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      return rect.width < 22 || rect.height < 22;
    }).length;
    if (tinyTargets > 0) {
      findings.push({
        id: 'WCAG-2.5.8',
        rule: 'WCAG 2.5.8 Target Size (Minimum)',
        severity: 'Minor',
        messageBn: `${bnNumber(tinyTargets, language)}টি বাটন/লিঙ্কের আকার ২২px-এর নিচে (টাচ টার্গেট ঝুঁকি)।`,
        messageEn: `${tinyTargets} interactive control(s) render smaller than 22×22px.`,
      });
    }

    const hasHeaderLandmark = Boolean(document.querySelector('header'));
    const hasMainLandmark = Boolean(document.querySelector('main'));
    if (!hasHeaderLandmark || !hasMainLandmark) {
      findings.push({
        id: 'WCAG-2.4.1',
        rule: 'WCAG 2.4.1 Landmarks',
        severity: 'Major',
        messageBn: 'প্রয়োজনীয় <header> অথবা <main> ল্যান্ডমার্ক অনুপস্থিত।',
        messageEn: 'Required <header> or <main> semantic landmark missing.',
      });
    }

    const hasHorizontalOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    if (hasHorizontalOverflow) {
      findings.push({
        id: 'WCAG-1.4.10',
        rule: 'WCAG 1.4.10 Reflow',
        severity: 'Major',
        messageBn: 'বর্তমান ভিউপোর্টে অনুভূমিক স্ক্রল ওভারফ্লো (> 0px) শনাক্ত হয়েছে।',
        messageEn: 'Horizontal viewport overflow detected (> 0px scrollWidth excess).',
      });
    }

    const surfaceHex = readVarHex('--bg-surface', '#ffffff');
    const primaryTextHex = readVarHex('--text-primary', '#172033');
    const mutedTextHex = readVarHex('--text-muted', '#475569');
    const primaryContrast = themeContrastRatio(primaryTextHex, surfaceHex);
    const mutedContrast = themeContrastRatio(mutedTextHex, surfaceHex);

    if (primaryContrast < 4.5 || mutedContrast < 3.0) {
      findings.push({
        id: 'WCAG-1.4.3',
        rule: 'WCAG 1.4.3 Theme Contrast',
        severity: 'Major',
        messageBn: `সক্রিয় থিমের টেক্সট কনট্রাস্ট কম (Primary: ${primaryContrast.toFixed(2)}:1, Muted: ${mutedContrast.toFixed(2)}:1)।`,
        messageEn: `Active theme contrast below AA target (Primary: ${primaryContrast.toFixed(2)}:1, Muted: ${mutedContrast.toFixed(2)}:1).`,
      });
    }

    // 9th scored check: the selected pair from the Interactive Contrast Checker.
    // Previously the headline score ignored this pair, so a failing 2.56:1 pair
    // could still show "WCAG Score 100%".
    if (!passesAA) {
      findings.push({
        id: 'WCAG-1.4.3',
        rule: 'WCAG 1.4.3 Selected Pair Contrast',
        severity: 'Major',
        messageBn: `নির্বাচিত রঙের জোড়ার কনট্রাস্ট কম (${ratio.toFixed(2)}:1, প্রয়োজন ≥ ৪.৫:১)।`,
        messageEn: `Selected colour pair contrast below AA target (${ratio.toFixed(2)}:1, required ≥ 4.5:1).`,
      });
    }

    if (buggyUi) {
      findings.push({
        id: 'UI-BUG-04',
        rule: 'Sandbox Defect Toggle',
        severity: 'Major',
        messageBn: 'সক্রিয় UI ওভারল্যাপ ও ভাঙা ছবি বাগ টগল শনাক্ত হয়েছে।',
        messageEn: 'Active UI overlap & broken image sandbox defect detected.',
      });
    }

    const checksPassed =
      (brokenImages === 0 ? 1 : 0) +
      (unlabeledControls === 0 ? 1 : 0) +
      (!hasHorizontalOverflow ? 1 : 0) +
      (hasHeaderLandmark && hasMainLandmark ? 1 : 0) +
      (headingSkips === 0 ? 1 : 0) +
      (positiveTabIndex === 0 ? 1 : 0) +
      (primaryContrast >= 4.5 ? 1 : 0) +
      (passesAA ? 1 : 0) +
      (!buggyUi ? 1 : 0);
    const scorePct = Math.round((checksPassed / 9) * 100);

    const summary: DomScanSummary = {
      brokenImages,
      unlabeledControls,
      hasHorizontalOverflow,
      interactiveCount: interactiveEls.length,
      headingsCount: headingEls.length,
      headingSkips,
      positiveTabIndex,
      tinyTargets,
      hasHeaderLandmark,
      hasMainLandmark,
      primaryContrast,
      mutedContrast,
      selectedPairContrast: ratio,
      selectedPairPass: passesAA,
      scorePct,
      findings,
      scannedAt: new Date().toLocaleTimeString(),
    };
    setDomScan(summary);
    showToast(
      findings.length === 0
        ? bn
          ? `লাইভ WCAG 2.1 AA স্ক্যান ১০০% পাস করেছে।`
          : `Live WCAG 2.1 AA DOM scan passed (100%).`
        : bn
        ? `WCAG স্ক্যানে ${bnNumber(findings.length, language)}টি সতর্কতা পাওয়া গেছে (স্কোর ${bnNumber(scorePct, language)}%)।`
        : `WCAG scan flagged ${findings.length} finding(s) (Score ${scorePct}%).`,
      findings.length === 0 ? 'success' : 'info'
    );
  };

  const exportA11yJson = () => {
    if (!domScan) {
      showToast(bn ? 'আগে DOM স্ক্যান চালান।' : 'Run a live DOM scan first.', 'info');
      return;
    }
    const blob = new Blob([JSON.stringify(domScan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wcag-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'WCAG অডিট JSON ডাউনলোড হয়েছে।' : 'WCAG audit report exported.');
  };

  const liveChecks = useMemo(
    () => [
      {
        id: 'alt',
        bn: 'ছবিতে Alt টেক্সট ও বৈধ উৎস আছে',
        en: 'Preview image has valid source & alt text',
        // Claim matches reality: true only when the preview image
        // actually loaded (tracked via onLoad/onError), not assumed.
        pass: !buggyUi && previewImgOk,
      },
      {
        id: 'overlap',
        bn: 'ইন্টার‌্যাকটিভ বোতাম ওভারল্যাপ মুক্ত',
        en: 'Interactive buttons are free of overlap',
        pass: !buggyUi,
      },
      {
        id: 'contrast',
        bn: `নির্বাচিত রঙের কনট্রাস্ট ≥ ৪.৫:১ (${ratio.toFixed(2)}:1)`,
        en: `Selected pair contrast ≥ 4.5:1 (${ratio.toFixed(2)}:1)`,
        pass: passesAA,
      },
    ],
    [buggyUi, ratio, passesAA, previewImgOk]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-ui-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText(
              'cms-ui-kicker',
              'ব্যবহারযোগ্যতা · WCAG 2.1 AA · প্রবেশগম্যতা',
              'Usability · WCAG 2.1 AA · Accessibility'
            )}
          </p>
          <h2 data-cms-key="cms-ui-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-ui-title', 'দৃশ্যমান UI ও প্রবেশগম্যতা নিরীক্ষা', 'Visual UI & Accessibility Audit')}
          </h2>
          <p data-cms-key="cms-ui-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-ui-desc',
              'নমুনা ত্রুটি শনাক্ত করুন, ভিউপোর্ট বদলান এবং রিয়েল DOM-এ WCAG 2.1 AA হেডিং, ল্যান্ডমার্ক, টাচ টার্গেট ও থিম কনট্রাস্ট স্ক্যান করুন।',
              'Identify sample defects, switch viewports, and scan live DOM headings, landmarks, focus order & theme WCAG AA contrast.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'বাগ হান্ট ইঙ্গিত' : 'Bug Hunt Hint'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              logBugShortcut({
                requirementId: 'REQ-04',
                module: 'UI/UX',
                title: bn
                  ? 'ছোট পর্দায় responsive layout উপাদান পরস্পরের ওপর আসে'
                  : 'Responsive layout elements overlap at narrow widths',
                severity: 'Major',
                steps: bn
                  ? 'ছোট viewport-এ পৃষ্ঠা খুলে header ও content card পরীক্ষা করুন।'
                  : 'Open the page at a narrow viewport and inspect the header and content cards.',
                expected: bn
                  ? 'কোনো overlap বা clipping ছাড়াই control ও card বিন্যাস বদলাবে।'
                  : 'Controls and cards reflow without overlap or clipping.',
                actual: bn
                  ? 'কিছু UI উপাদান overlap বা clip হয়।'
                  : 'Some UI elements overlap or are clipped.',
              })
            }
            data-button-cms-key="btn-log-bug-ui"
            className="sqa-subtle inline-flex min-h-9 h-auto py-1.5 items-center gap-1.5 rounded-lg px-3 text-left text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            <Bug className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{bn ? 'UI ওভারল্যাপ বাগ রিপোর্ট করুন' : 'Log UI Overlap Bug'}</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showHint && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="sqa-surface rounded-xl border border-[var(--accent)]/40 p-4 text-xs leading-relaxed"
          >
            <p className="font-bold text-[var(--accent)]">
              {bn ? 'QA অনুশীলন নির্দেশিকা (REQ-04):' : 'QA Practice Hint (REQ-04):'}
            </p>
            <p className="mt-1 text-[var(--text-muted)]">
              {bn
                ? 'উপরে "মোবাইল" ভিউপোর্টে গেলে লাল "ওভারল্যাপ" বাটনটি কার্ডের ওপরে উঠে যাচ্ছে এবং ছবির বক্সটি ভাঙা অবস্থায় আছে। নিচে "DOM স্ক্যান করুন" চাপলে হেডিং ক্রম, ল্যান্ডমার্ক, টাচ টার্গেট ও থিমের আসল WCAG কনট্রাস্ট যাচাই হবে।'
                : 'Switch to Mobile viewport to inspect overlapping buttons and broken images. Click "Scan DOM" to audit live headings, landmarks, touch target sizes, and computed theme WCAG contrast ratios.'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden SVG Color Matrix for Protanopia Color Vision Simulation */}
      <svg className="sr-only" aria-hidden="true">
        <defs>
          <filter id="sqa-protanopia-filter">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      <div className="sqa-subtle space-y-3 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>{bn ? 'ভিউপোর্ট রেজোলিউশন:' : 'Viewport Ruler:'}</span>
            <strong className="font-mono text-[var(--accent)]">
              {viewport === 'desktop'
                ? bn ? 'ডেস্কটপ (1280px)' : 'Desktop (1280px)'
                : viewport === 'tablet'
                ? bn ? 'ট্যাবলেট (768px)' : 'Tablet (768px)'
                : bn ? 'মোবাইল (375px)' : 'Mobile (375px)'}
            </strong>
          </div>
          <div className="flex w-full flex-wrap gap-1 rounded-xl bg-[var(--bg-surface)] p-1 sm:w-auto">
            {(
              [
                { key: 'desktop', icon: Monitor, cms: 'btn-viewport-desktop', bn: 'ডেস্কটপ 1280', en: 'Desktop 1280' },
                { key: 'tablet', icon: Tablet, cms: undefined, bn: 'ট্যাবলেট 768', en: 'Tablet 768' },
                { key: 'mobile', icon: Smartphone, cms: 'btn-viewport-mobile', bn: 'মোবাইল 375', en: 'Mobile 375' },
              ] as const
            ).map((vp) => {
              const Icon = vp.icon;
              const active = viewport === vp.key;
              return (
                <button
                  key={vp.key}
                  type="button"
                  onClick={() => setViewport(vp.key)}
                  data-button-cms-key={vp.cms}
                  className={`relative inline-flex h-8 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                    active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ui-viewport-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="sqa-btn-primary absolute inset-0 rounded-lg"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{bn ? vp.bn : vp.en}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <span className="font-medium text-[var(--text-muted)]">
            {bn ? 'কালার-ভিশন ও কনট্রাস্ট সিমুলেটর:' : 'Color Vision Simulator:'}
          </span>
          <div className="flex flex-wrap gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
            {(
              [
                { key: 'normal', bn: 'স্বাভাবিক (Normal)', en: 'Normal Vision' },
                { key: 'protanopia', bn: 'প্রোটানোপিয়া (Red-Blind)', en: 'Protanopia (Red-Blind)' },
                { key: 'grayscale', bn: 'গ্রেস্কেল (Achromatopsia)', en: 'Grayscale' },
              ] as const
            ).map((mode) => {
              const active = visionMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => setVisionMode(mode.key)}
                  className={`relative rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ui-vision-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="sqa-btn-primary absolute inset-0 rounded-lg"
                    />
                  )}
                  <span className="relative z-10">{bn ? mode.bn : mode.en}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Preview Card */}
      <div
        className={`sqa-surface mx-auto overflow-x-clip rounded-2xl p-3.5 sm:p-5 transition-all duration-300 ${
          viewport === 'mobile'
            ? 'max-w-[375px] border-2 border-[var(--border-subtle)] shadow-lg'
            : viewport === 'tablet'
            ? 'max-w-[768px] border-2 border-[var(--border-subtle)] shadow-md'
            : 'w-full'
        } ${
          visionMode === 'protanopia'
            ? 'vision-protanopia'
            : visionMode === 'grayscale'
            ? 'vision-grayscale'
            : ''
        }`}
      >
        {viewport !== 'desktop' && (
          <div className="mb-2.5 flex justify-center">
            <span className="h-1.5 w-14 rounded-full bg-[var(--border-subtle)]" aria-hidden="true" />
          </div>
        )}
        <div className="mb-3 flex items-center justify-between border-b border-dashed border-[var(--border-subtle)] pb-2 font-mono text-[10px] text-[var(--text-muted)]">
          <span>
            {viewport === 'desktop' ? '1280px Frame' : viewport === 'tablet' ? '768px Tablet Frame' : '375px Mobile Frame'}
          </span>
          <span>
            {visionMode === 'normal'
              ? 'RGB Full'
              : visionMode === 'protanopia'
              ? 'Filter: Protanopia'
              : 'Filter: Grayscale'}
          </span>
        </div>

        <div className="audit-overlap-container sqa-subtle flex min-h-20 flex-wrap items-center justify-between gap-3 rounded-xl p-4">
          <span className="text-sm text-[var(--text-muted)]">
            {bn
              ? 'এই নমুনা কার্ডে দুটি বোতামের অবস্থান পরীক্ষা করুন।'
              : 'Inspect the placement of the two buttons in this sample card.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={`rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white ${
                buggyUi ? 'audit-overlap-buggy-btn' : ''
              }`}
            >
              {bn ? 'ওভারল্যাপ' : 'Overlap'}
            </button>
            <button type="button" className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold">
              {bn ? 'বিস্তারিত' : 'Details'}
            </button>
          </div>
        </div>

        <div
          className={`mt-5 grid gap-4 ${
            viewport === 'mobile' ? 'grid-cols-1' : '@md:grid-cols-[repeat(2,minmax(0,1fr))]'
          }`}
        >
          {buggyUi ? (
            <div className="broken-image-pattern flex h-44 min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
              <ImageOff className="h-8 w-8" aria-hidden="true" />
              <span>
                {bn ? 'ভাঙা ছবি স্থানধারক (Broken image)' : 'Broken image placeholder'}
                <br />
                {bn ? 'পণ্যের পূর্বরূপ অনুপস্থিত' : 'Product preview is unavailable'}
              </span>
            </div>
          ) : (
            <div className="sqa-subtle flex h-44 min-w-0 flex-col items-center justify-center gap-2 rounded-xl p-4 text-center">
              {previewImgOk ? (
                <img
                  src={previewImgSrc}
                  alt={bn ? 'পণ্যের পূর্বরূপ' : 'Product preview'}
                  onLoad={() => setPreviewImgOk(true)}
                  onError={() => setPreviewImgOk(false)}
                  className="h-16 w-16 rounded-xl"
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-[var(--accent-soft)] font-mono text-2xl font-extrabold text-[var(--accent)]" aria-hidden="true">
                  QA
                </span>
              )}
              <span
                className={`text-xs font-semibold ${
                  previewImgOk
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {previewImgOk
                  ? bn
                    ? 'ছবি ও ফ্লো সঠিকভাবে প্রদর্শিত হচ্ছে'
                    : 'Image & layout fixed and aligned'
                  : bn
                  ? 'ছবির উৎস লোড হয়নি — ফলব্যাক দেখানো হচ্ছে'
                  : 'Image source failed to load — showing fallback'}
              </span>
            </div>
          )}

          {/* Live Accessibility Audit & WCAG Contrast Tester */}
          <div className="sqa-subtle min-w-0 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-sm font-bold">
                  {bn ? 'লাইভ WCAG 2.1 AA ডিপ স্ক্যানার' : 'Live WCAG 2.1 AA Deep Scanner'}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {domScan && (
                  <button
                    type="button"
                    onClick={exportA11yJson}
                    className="sqa-surface inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold"
                  >
                    <Download className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                    <span>JSON</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={runLiveDomScan}
                  className="sqa-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold"
                >
                  <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'DOM স্ক্যান করুন' : 'Scan DOM'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              {liveChecks.map((chk) => (
                <div key={chk.id} className="flex items-center gap-2">
                  {chk.pass ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                  )}
                  <span className={chk.pass ? '' : 'text-rose-700 dark:text-rose-300 font-medium'}>
                    {bn ? chk.bn : chk.en}
                  </span>
                </div>
              ))}
            </div>

            {domScan && (
              <div className="space-y-2.5">
                <div className="sqa-surface rounded-lg p-3 text-[11px] font-mono tabular-nums space-y-1.5">
                  <div className="flex justify-between font-bold text-[var(--accent)]">
                    <span>{bn ? 'WCAG 2.1 AA অডিট স্কোর' : 'WCAG 2.1 AA Score'} ({domScan.scannedAt})</span>
                    <span>{bnNumber(domScan.scorePct, language)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <motion.div
                      style={{ transformOrigin: 'left' }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(0, Math.min(1, domScan.scorePct / 100)) }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full w-full rounded-full ${
                        domScan.scorePct >= 88
                          ? 'bg-emerald-500'
                          : domScan.scorePct >= 60
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                    />
                  </div>
                  <div className="border-t border-[var(--border-subtle)] pt-1.5" />
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'ল্যান্ডমার্ক (header/main)' : 'Landmarks (header/main)'}:</span>
                    <span className={domScan.hasHeaderLandmark && domScan.hasMainLandmark ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                      {domScan.hasHeaderLandmark && domScan.hasMainLandmark ? 'Valid' : 'Missing'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'হেডিং সংখ্যা ও স্কিপ' : 'Headings / Skips'}:</span>
                    <span className={domScan.headingSkips === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-300'}>
                      {bnNumber(domScan.headingsCount, language)} / {bnNumber(domScan.headingSkips, language)} skip
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'ইন্টার‌্যাকটিভ / <২২px টার্গেট' : 'Controls / <22px target'}:</span>
                    <span>
                      {bnNumber(domScan.interactiveCount, language)} /{' '}
                      <strong className={domScan.tinyTargets === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-300'}>
                        {bnNumber(domScan.tinyTargets, language)}
                      </strong>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'লেবেলহীন ফিল্ড / tabindex>0' : 'Unlabeled / tabindex>0'}:</span>
                    <span className={domScan.unlabeledControls === 0 && domScan.positiveTabIndex === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                      {bnNumber(domScan.unlabeledControls, language)} / {bnNumber(domScan.positiveTabIndex, language)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'থিম কনট্রাস্ট (Primary/Muted)' : 'Theme Contrast (Pri/Muted)'}:</span>
                    <span className={domScan.primaryContrast >= 4.5 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                      {domScan.primaryContrast.toFixed(1)}:1 / {domScan.mutedContrast.toFixed(1)}:1
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'নির্বাচিত রঙের জোড়া (≥ ৪.৫:১)' : 'Selected Pair (≥ 4.5:1)'}:</span>
                    <span className={domScan.selectedPairPass ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                      {domScan.selectedPairContrast.toFixed(2)}:1 {domScan.selectedPairPass ? '· Pass' : '· Fail'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">{bn ? 'অনুভূমিক ওভারফ্লো' : 'Horizontal overflow'}:</span>
                    <span className={!domScan.hasHorizontalOverflow ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                      {domScan.hasHorizontalOverflow ? 'Overflow' : 'None (0px)'}
                    </span>
                  </div>
                </div>

                {domScan.findings.length > 0 && (
                  <div className="space-y-1.5">
                    {domScan.findings.map((f) => (
                      <div key={f.id} className="sqa-surface flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[11px]">
                        <div className="min-w-0 flex-1">
                          <span className="mr-1.5 font-mono font-bold text-rose-600 dark:text-rose-300">{f.id}</span>
                          <span>{bn ? f.messageBn : f.messageEn}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            logBugShortcut({
                              requirementId: 'REQ-04',
                              module: `Accessibility (${f.id})`,
                              title: `${f.rule}: ${f.messageEn}`,
                              severity: f.severity,
                              steps: 'Open Visual UI Audit and run Live WCAG 2.1 AA DOM Scan.',
                              expected: 'DOM complies with WCAG 2.1 AA criteria with zero warnings.',
                              actual: f.messageEn,
                            })
                          }
                          className="sqa-subtle inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-rose-600 dark:text-rose-300"
                        >
                          <Bug className="h-3 w-3" aria-hidden="true" />
                          <span>{bn ? 'বাগ' : 'Log'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {bn ? 'ইন্টার‌্যাকটিভ কনট্রাস্ট পরীক্ষক' : 'Interactive Contrast Checker'}
                </p>
                <span
                  className={`font-mono text-[11px] font-bold tabular-nums ${
                    passesAAA
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : passesAA
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {ratio.toFixed(2)}:1 · {passesAAA ? 'WCAG AAA Pass' : passesAA ? 'WCAG AA Pass' : 'Fail (<4.5:1)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <label className="flex items-center gap-1.5">
                  <span>{bn ? 'টেক্সট' : 'Text'}</span>
                  <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-7 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setFgColor(bgColor);
                    setBgColor(fgColor);
                  }}
                  title={bn ? 'টেক্সট ও ব্যাকগ্রাউন্ড রঙ অদলবদল করুন' : 'Swap text and background colors'}
                  aria-label={bn ? 'রঙ অদলবদল করুন' : 'Swap colors'}
                  className="sqa-surface inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                  <span>{bn ? 'সোয়াপ' : 'Swap'}</span>
                </button>
                <label className="flex items-center gap-1.5">
                  <span>{bn ? 'ব্যাকগ্রাউন্ড' : 'Bg'}</span>
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-7 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0.5" />
                </label>
                <span
                  className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 font-semibold"
                  style={{ color: fgColor, backgroundColor: bgColor }}
                >
                  {bn ? 'নমুনা টেক্সট Aa' : 'Sample Aa'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'aaa', fg: '#0f172a', bg: '#ffffff', bn: 'AAA পাস', en: 'AAA Pass' },
                    { id: 'aa', fg: '#0e7490', bg: '#f8fafc', bn: 'AA পাস', en: 'AA Pass' },
                    { id: 'fail', fg: '#94a3b8', bg: '#ffffff', bn: 'কম কনট্রাস্ট (Fail)', en: 'Low Fail' },
                  ] as const
                ).map((preset) => {
                  const isCurrent =
                    fgColor.toLowerCase() === preset.fg && bgColor.toLowerCase() === preset.bg;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setFgColor(preset.fg);
                        setBgColor(preset.bg);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span
                        className="inline-flex h-3 w-3 items-center justify-center rounded-xs border border-black/15 text-[8px] font-bold"
                        style={{ backgroundColor: preset.bg, color: preset.fg }}
                        aria-hidden="true"
                      >
                        A
                      </span>
                      <span>{bn ? preset.bn : preset.en}</span>
                    </button>
                  );
                })}
              </div>
              <div className="space-y-1">
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <motion.div
                    style={{ transformOrigin: 'left' }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.min(1, ratio / 21) }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full w-full rounded-full ${
                      passesAAA ? 'bg-emerald-500' : passesAA ? 'bg-sky-500' : 'bg-rose-500'
                    }`}
                  />
                </div>
                <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  <span>1:1</span>
                  <span className={passesAA ? 'font-bold text-sky-600 dark:text-sky-400' : ''}>AA 4.5:1</span>
                  <span className={passesAAA ? 'font-bold text-emerald-600 dark:text-emerald-400' : ''}>AAA 7.0:1</span>
                  <span>21:1</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 text-xs text-violet-900 dark:text-violet-200">
        <strong>
          {buggyUi
            ? bn
              ? 'ইচ্ছাকৃত UI ত্রুটি (সক্রিয়): '
              : 'Intentional UI defects (Active): '
            : bn
            ? 'UI বাগ ফিক্স মোড: '
            : 'UI Bug-fix mode: '}
        </strong>
        {buggyUi
          ? bn
            ? 'নমুনা বোতামটি অন্য উপাদানের ওপর পড়ে এবং ছবির উৎস অনুপস্থিত।'
            : 'The sample button overlaps another element, and the image source is missing.'
          : bn
          ? 'ওভারল্যাপ এবং ভাঙা ছবি ঠিক করা হয়েছে।'
          : 'Button alignment and image asset fallback are now resolved.'}
      </div>
    </div>
  );
};
