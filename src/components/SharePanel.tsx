import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Code2, Copy, Download, Loader2, Moon, Share2, Sun, X } from 'lucide-react';
import { AUTH_REDIRECT_URL, BRAND_TITLE_TEXT_DEFAULTS, THEMES } from '../config/sqaConfig';
import { useSqa } from '../context/SqaContext';
import { copyToClipboard } from '../lib/formatters';
import type { ThemeName } from '../types/sqa';
import { BrandTitle } from './BrandTitle';
import { THEME_SWATCHES } from './ThemeSwatchMenu';

interface SharePanelProps {
  onClose: () => void;
}

export const SharePanel: React.FC<SharePanelProps> = ({ onClose }) => {
  const { language, theme, setTheme, appearance, toggleAppearance, siteSettings, componentStyles, showToast } = useSqa();
  const [qrLoaded, setQrLoaded] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState(false);
  const [statusText, setStatusText] = useState('');
  const bn = language === 'bn';

  const shareUrl = useMemo(() => {
    const isLocal =
      ['localhost', '127.0.0.1', '::1', '[::1]'].includes(window.location.hostname) ||
      window.location.protocol === 'file:';
    const url = new URL(isLocal ? AUTH_REDIRECT_URL : window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('theme', theme);
    url.searchParams.set('lang', language);
    url.searchParams.set('mode', appearance);
    return url.toString();
  }, [theme, language, appearance]);

  const themeLabel = bn ? THEMES[theme].bn : THEMES[theme].en;

  const handleCopy = async () => {
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      const msg = bn ? 'শেয়ার লিংক কপি হয়েছে।' : 'Share link copied.';
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
      setStatusText(msg);
      showToast(msg);
    } else {
      setStatusText(bn ? 'লিংক কপি করা যায়নি।' : 'Could not copy the link.');
    }
  };

  const handleCopyMarkdownBadge = async () => {
    const badgeMd = `[![SQA Live Testing Hub](https://img.shields.io/badge/SQA%20Hub-${encodeURIComponent(theme)}-0ea5e9?style=flat-square)](${shareUrl})`;
    const ok = await copyToClipboard(badgeMd);
    if (ok) {
      setCopiedBadge(true);
      window.setTimeout(() => setCopiedBadge(false), 1800);
      const msg = bn ? 'Markdown ব্যাজ কপি হয়েছে।' : 'Markdown badge copied.';
      setStatusText(msg);
      showToast(msg);
    } else {
      setStatusText(bn ? 'ব্যাজ কপি করা যায়নি।' : 'Could not copy badge.');
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: 'SQA A to Z Live Testing Hub',
        text: bn ? 'আমার নির্বাচিত থিমসহ SQA Testing Hub দেখুন।' : 'Explore the SQA Testing Hub with my selected theme.',
        url: shareUrl,
      });
    } catch {
      // User cancelled share dialog
    }
  };

  const handleDownloadCard = () => {
    const isLight = appearance === 'light';
    const canvasColor = isLight ? '#f4f8fc' : '#07111f';
    const ink = isLight ? '#142235' : '#f1f5f9';
    const muted = isLight ? '#4b5d73' : '#93a7be';
    const accent = isLight ? '#087f8c' : '#34d399';
    const runs = componentStyles.brand_title?.[language] ?? BRAND_TITLE_TEXT_DEFAULTS[language];
    const titleText = runs.map((r) => r.text).join('').replace(/[<>&"']/g, '');
    const subtitle = bn ? 'পরীক্ষা করুন। শিখুন। উন্নত করুন।' : 'Test. Learn. Improve.';

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <rect width="1200" height="630" rx="32" fill="${canvasColor}"/>
      <path d="M80 84h1040v2H80z" fill="${accent}" opacity="0.65"/>
      <text x="90" y="160" fill="${accent}" font-family="Arial,sans-serif" font-size="24" font-weight="700" letter-spacing="4">SQA LIVE TESTING HUB</text>
      <text x="90" y="295" fill="${ink}" font-family="Arial,sans-serif" font-size="68" font-weight="800">${titleText}</text>
      <text x="94" y="365" fill="${muted}" font-family="Arial,sans-serif" font-size="30">${subtitle}</text>
      <text x="94" y="455" fill="${accent}" font-family="Arial,sans-serif" font-size="24">${themeLabel}</text>
      <text x="94" y="545" fill="${muted}" font-family="Arial,sans-serif" font-size="18">${shareUrl.slice(0, 95).replace(/&/g, '&amp;')}</text>
    </svg>`;

    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sqa-testing-hub-share-card.svg';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusText(bn ? 'প্রিভিউ কার্ড ডাউনলোড হয়েছে।' : 'Preview card downloaded.');
  };

  return (
    <motion.section
      id="share-panel"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="share-heading"
      className="sqa-instrument-deck relative grid grid-cols-1 gap-5 rounded-2xl p-4 sm:gap-6 sm:p-6 lg:grid-cols-2"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={bn ? 'বন্ধ করুন' : 'Close'}
        className="sqa-subtle absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg sm:right-4 sm:top-4"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="min-w-0 space-y-4 pr-8 sm:pr-10 lg:pr-0">
        <div>
          <h2 id="share-heading" className="text-base font-bold sm:text-lg">
            {bn ? 'আপনার থিমসহ হাব শেয়ার করুন' : 'Share the hub with your theme'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            {bn
              ? 'লিংকটি খুললে নির্বাচিত থিম ও ভাষা দেখা যাবে। কোনো লগইন টোকেন শেয়ার হবে না।'
              : 'The link opens with your selected theme and language. No sign-in tokens are shared.'}
          </p>
        </div>

        <div className="sqa-subtle relative overflow-hidden rounded-xl border border-[var(--accent)]/35 p-4 sm:p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-[var(--accent)]" aria-hidden="true" />
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--accent)]">
            SQA · LIVE TESTING HUB
          </div>
          <div className="mt-2.5 text-xl font-extrabold sm:text-2xl">
            <BrandTitle
              language={language}
              componentStyles={componentStyles}
              themeOverrides={siteSettings.theme_overrides}
              isDark={appearance === 'dark'}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)] sm:text-sm">
            {bn ? 'পরীক্ষা করুন। শিখুন। উন্নত করুন।' : 'Test. Learn. Improve.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {bn ? 'থিম:' : 'Theme:'} <strong className="text-[var(--accent)]">{themeLabel}</strong>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(THEMES) as ThemeName[]).map((key) => {
                const active = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTheme(key)}
                    title={bn ? THEMES[key].bn : THEMES[key].en}
                    aria-label={bn ? THEMES[key].bn : THEMES[key].en}
                    className={`h-5 w-5 rounded-full border transition ${
                      active ? 'scale-110 border-[var(--text-primary)] ring-2 ring-[var(--accent)]/40' : 'border-white/25 opacity-75 hover:opacity-100'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${THEME_SWATCHES[key].accent}, ${THEME_SWATCHES[key].accent2})`,
                    }}
                  />
                );
              })}
              <div className="sqa-surface ml-1 inline-flex rounded-lg p-0.5">
                {(
                  [
                    { key: 'light', Icon: Sun, label: bn ? 'লাইট' : 'Light' },
                    { key: 'dark', Icon: Moon, label: bn ? 'ডার্ক' : 'Dark' },
                  ] as const
                ).map((m) => {
                  const active = appearance === m.key;
                  const ModeIcon = m.Icon;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        if (!active) toggleAppearance();
                      }}
                      className={`relative inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold transition-colors ${
                        active ? 'text-[var(--btn-primary-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="share-mode-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="sqa-btn-primary absolute inset-0 rounded-md"
                          aria-hidden="true"
                        />
                      )}
                      <ModeIcon className="relative z-10 h-3 w-3" aria-hidden="true" />
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCard}
            data-button-cms-key="btn-download-share-card"
            className="sqa-subtle inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold"
          >
            <Download className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'প্রিভিউ কার্ড ডাউনলোড' : 'Download preview card'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyMarkdownBadge}
            className="sqa-subtle inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold"
          >
            {copiedBadge ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Code2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            )}
            <span>{copiedBadge ? (bn ? 'ব্যাজ কপি হয়েছে' : 'Badge Copied') : bn ? 'Markdown ব্যাজ কপি' : 'Copy README Badge'}</span>
          </button>
        </div>
      </div>

      <div className="min-w-0 flex flex-col gap-3 lg:pr-10">
        <label htmlFor="share-url" className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
          {bn ? 'শেয়ার লিংক' : 'Share link'}
        </label>
        <div className="flex gap-2">
          <input
            id="share-url"
            readOnly
            value={shareUrl}
            className="sqa-input min-w-0 flex-1 px-3 py-2 font-mono text-xs"
          />
          <button
            type="button"
            onClick={handleCopy}
            data-button-cms-key="btn-copy-share-link"
            className="sqa-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedLink ? (bn ? 'কপি হয়েছে' : 'Copied!') : bn ? 'কপি' : 'Copy'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleNativeShare}
          data-button-cms-key="btn-native-share-link"
          className="sqa-subtle inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold"
        >
          <Share2 className="sqa-ui-icon h-3.5 w-3.5" aria-hidden="true" />
          <span>{bn ? 'ডিভাইসের Share মেনু খুলুন' : 'Open device share menu'}</span>
        </button>

        <div className="sqa-subtle mt-1 flex flex-col items-start gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:gap-4">
          {!qrFailed ? (
            <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24">
              {!qrLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 grid place-items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
                </div>
              )}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&format=png&data=${encodeURIComponent(shareUrl)}`}
                alt={bn ? 'পাবলিক শেয়ার লিংকের QR কোড' : 'QR code for the public share link'}
                referrerPolicy="no-referrer"
                onLoad={() => setQrLoaded(true)}
                onError={() => setQrFailed(true)}
                className={`h-full w-full rounded-lg bg-white p-1.5 transition-opacity duration-200 ${
                  qrLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </div>
          ) : (
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-[var(--border-subtle)] p-2 text-center text-[11px] text-[var(--text-muted)] sm:h-24 sm:w-24">
              {bn ? 'অফলাইনে QR অনুপলব্ধ' : 'QR unavailable offline'}
            </div>
          )}
          <p className="min-w-0 text-xs leading-relaxed text-[var(--text-muted)]">
            {bn
              ? 'QR কোডে শুধু শেয়ার লিংক থাকবে। এটি তৈরি করতে একটি পাবলিক QR সার্ভিস ব্যবহৃত হয়।'
              : 'The QR contains only the share link. A public QR service is used to generate it.'}
          </p>
        </div>

        {statusText && (
          <p aria-live="polite" className="text-xs font-medium text-[var(--accent)]">
            {statusText}
          </p>
        )}
      </div>
    </motion.section>
  );
};
