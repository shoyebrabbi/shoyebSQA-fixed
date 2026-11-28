import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ArrowUpDown, CheckCircle2, Clock, FileWarning, RefreshCw, UploadCloud, XCircle } from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { bnNumber } from '../../lib/formatters';
import { fetchWithSimulation, friendlyApiError } from '../../lib/simulatedBackend';

interface UploadValidationResult {
  valid: boolean;
  sanitizedFilename: string;
  sizeBytes: number;
  mimeType: string;
  issues: string[];
}

interface RaceLogEntry {
  call: number;
  status: number;
  replay: string;
  itemId: string;
  startOffsetMs: number;
  durationMs: number;
}

interface TableRow {
  id: string;
  title: string;
  category: string;
  latencyMs: number;
  status: 'Pass' | 'Flaky' | 'Fail';
}

const EDGE_TABLE_ROWS: TableRow[] = [
  { id: 'EDGE-01', title: 'Empty search filter returns full dataset', category: 'Pagination', latencyMs: 28, status: 'Pass' },
  { id: 'EDGE-02', title: 'Sort stability with identical timestamps', category: 'Sorting', latencyMs: 41, status: 'Pass' },
  { id: 'EDGE-03', title: 'Page boundary overflow (page 999 clamp)', category: 'Pagination', latencyMs: 19, status: 'Pass' },
  { id: 'EDGE-04', title: 'Unicode & Bengali diacritic search query', category: 'i18n', latencyMs: 52, status: 'Pass' },
  { id: 'EDGE-05', title: 'Double-click POST without Idempotency-Key', category: 'Concurrency', latencyMs: 112, status: 'Flaky' },
  { id: 'EDGE-06', title: 'Zero-byte file upload rejected with HTTP 400', category: 'Upload', latencyMs: 15, status: 'Pass' },
  { id: 'EDGE-07', title: 'Executable MIME (.exe) blocked server-side', category: 'Security', latencyMs: 12, status: 'Pass' },
  { id: 'EDGE-08', title: 'Path traversal ../../ payload sanitized', category: 'Security', latencyMs: 14, status: 'Pass' },
  { id: 'EDGE-09', title: 'Large CSV > 2MB rejected cleanly', category: 'Upload', latencyMs: 22, status: 'Fail' },
];

export const EdgeCasesModule: React.FC = () => {
  const { language, markChallengeActivity, showToast, cmsText } = useSqa();
  const bn = language === 'bn';

  // File Upload Validation state
  const [uploadResult, setUploadResult] = useState<UploadValidationResult | null>(null);
  const [uploadStatus, setUploadStatus] = useState<number | null>(null);
  const [uploadSimulated, setUploadSimulated] = useState(false);
  const [validatingUpload, setValidatingUpload] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Pagination & Sorting state
  const [search, setSearch] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [pageSize, setPageSize] = useState(4);
  const [page, setPage] = useState(1);

  // Double-Submit / Concurrency Race Simulator state
  const [useIdempotency, setUseIdempotency] = useState(true);
  const [raceRunning, setRaceRunning] = useState(false);
  const [raceLogs, setRaceLogs] = useState<RaceLogEntry[]>([]);

  const validateFilePayload = async (payload: { filename: string; mimeType: string; sizeBytes: number }) => {
    setValidatingUpload(true);
    try {
      // Static preview has no live server: the built-in simulated
      // backend validates the upload and the result is labelled.
      const result = await fetchWithSimulation('/api/sandbox/validate-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = result.data as UploadValidationResult;
      setUploadSimulated(result.simulated);
      setUploadStatus(result.status);
      setUploadResult(data);
      markChallengeActivity('testedUploadEdgeCase');
      showToast(
        data.valid
          ? bn ? `ফাইল যাচাই পাস করেছে (HTTP 200)${result.simulated ? ' (Simulated)' : ''}।` : `File validation passed (HTTP 200)${result.simulated ? ' (Simulated)' : ''}.`
          : bn ? `এজ-কেস প্রত্যাখ্যাত হয়েছে (HTTP 400)${result.simulated ? ' (Simulated)' : ''}।` : `Edge case rejected as expected (HTTP 400)${result.simulated ? ' (Simulated)' : ''}.`,
        data.valid ? 'success' : 'info'
      );
    } catch (error) {
      const msg = friendlyApiError(
        error,
        bn ? 'আপলোড যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Upload validation is unavailable. Please try again.'
      );
      showToast(msg, 'error');
    } finally {
      setValidatingUpload(false);
    }
  };

  const handleRealFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    validateFilePayload({
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
    });
    e.target.value = '';
  };

  const handleFileDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    validateFilePayload({
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
    });
  };

  const runDoubleSubmitTest = async () => {
    setRaceRunning(true);
    setRaceLogs([]);
    const key = useIdempotency ? `race-${Date.now()}` : '';
    const uniqueEmail = `race.${Date.now()}@example.test`;
    const body = JSON.stringify({
      name: 'Concurrency Tester',
      email: uniqueEmail,
      role: 'QA',
      status: 'Active',
      score: 90,
    });
    const batchStart = performance.now();

    const fire = async (callIndex: number): Promise<RaceLogEntry> => {
      const reqStart = performance.now();
      const startOffsetMs = Math.max(0, Math.round(reqStart - batchStart));
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (key) headers['Idempotency-Key'] = key;
      const result = await fetchWithSimulation('/api/sandbox/items', { method: 'POST', headers, body });
      const data = result.data as { item?: { id?: string } };
      const durationMs = Math.max(1, Math.round(performance.now() - reqStart));
      return {
        call: callIndex,
        status: result.status,
        replay: result.headers['x-idempotent-replay'] || 'false',
        itemId: data?.item?.id || 'N/A',
        startOffsetMs,
        durationMs,
      };
    };

    try {
      const results = await Promise.all([fire(1), fire(2)]);
      setRaceLogs(results);
      markChallengeActivity('testedUploadEdgeCase');
    } catch (error) {
      const msg = friendlyApiError(
        error,
        bn ? 'কনকারেন্সি পরীক্ষা চালানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Concurrency test is unavailable. Please try again.'
      );
      showToast(msg, 'error');
    } finally {
      setRaceRunning(false);
    }
  };

  const raceTimelineTotalMs = useMemo(() => {
    if (raceLogs.length === 0) return 100;
    return Math.max(10, ...raceLogs.map((l) => l.startOffsetMs + l.durationMs));
  }, [raceLogs]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = EDGE_TABLE_ROWS.filter((row) =>
      !q || row.id.toLowerCase().includes(q) || row.title.toLowerCase().includes(q) || row.category.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => (sortAsc ? a.latencyMs - b.latencyMs : b.latencyMs - a.latencyMs));
  }, [search, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <p data-cms-key="cms-edge-kicker" className="text-xs font-semibold text-[var(--accent)]">
          {cmsText(
            'cms-edge-kicker',
            'ফাইল আপলোড · প্যাজিনেশন · ডাবল-সাবমিট রেস কন্ডিশন',
            'File Upload · Pagination · Double-Submit Race Condition'
          )}
        </p>
        <h2 data-cms-key="cms-edge-title" className="mt-1 text-xl sm:text-2xl font-bold">
          {cmsText('cms-edge-title', 'ফাইল আপলোড, প্যাজিনেশন ও রেস-কন্ডিশন টেস্টিং', 'Upload, Pagination & Concurrency Testing')}
        </h2>
        <p data-cms-key="cms-edge-desc" className="mt-1 text-sm text-[var(--text-muted)]">
          {cmsText(
            'cms-edge-desc',
            'অবৈধ ফাইল আপলোড, পাথ-ট্রাভার্সাল, প্যাজিনেশন সীমামান এবং একসাথে দুটি POST অনুরোধ পাঠিয়ে Idempotency পরীক্ষা করুন।',
            'Test invalid file uploads, path-traversal sanitization, pagination boundaries, and concurrent POST idempotency.'
          )}
        </p>
      </div>

      <div className="grid items-stretch gap-6 @lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {/* File Upload Edge-Case Sandbox */}
        <section className="sqa-subtle min-w-0 w-full space-y-4 rounded-xl p-3.5 sm:p-5">
          <div className="flex items-center gap-2">
            <UploadCloud className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              {bn ? 'সার্ভার-সাইড ফাইল আপলোড এজ-কেস' : 'Server-Side Upload Validation Sandbox'}
            </h3>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isDraggingFile) setIsDraggingFile(true);
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDraggingFile(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDraggingFile(false);
            }}
            onDrop={handleFileDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-5 text-center text-xs transition ${
              isDraggingFile
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]/25'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)]'
            }`}
          >
            <UploadCloud
              className={`h-6 w-6 transition-transform ${
                isDraggingFile ? 'scale-110 text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
              aria-hidden="true"
            />
            <span className="font-semibold text-[var(--accent)]">
              {isDraggingFile
                ? bn ? 'ফাইলটি এখানে ছেড়ে দিন যাচাই করতে' : 'Drop file here to validate'
                : bn ? 'ফাইল টেনে আনুন (Drag & Drop) অথবা ক্লিক করে বাছুন' : 'Drag & drop any file here, or click to browse'}
            </span>
            <p className="text-[var(--text-muted)]">
              {bn ? 'অনুমোদিত: PNG, JPEG, PDF, CSV (সর্বোচ্চ ২ MB)' : 'Allowed: PNG, JPEG, PDF, CSV (Max 2 MB)'}
            </p>
            <input type="file" onChange={handleRealFileSelect} className="sr-only" />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={validatingUpload}
              onClick={() => validateFilePayload({ filename: 'qa-report.csv', mimeType: 'text/csv', sizeBytes: 24576 })}
              className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-emerald-700 transition hover:border-emerald-500/60 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{bn ? 'বৈধ CSV (২৪ KB)' : 'Valid CSV (24 KB)'}</span>
            </button>
            <button
              type="button"
              disabled={validatingUpload}
              onClick={() => validateFilePayload({ filename: 'empty.csv', mimeType: 'text/csv', sizeBytes: 0 })}
              className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-amber-700 transition hover:border-amber-500/60 dark:text-amber-300"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{bn ? 'শূন্য-বাইট (0 B)' : 'Empty File (0 B)'}</span>
            </button>
            <button
              type="button"
              disabled={validatingUpload}
              onClick={() => validateFilePayload({ filename: 'huge-dump.pdf', mimeType: 'application/pdf', sizeBytes: 5 * 1024 * 1024 })}
              className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition hover:border-rose-500/60 dark:text-rose-300"
            >
              <FileWarning className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{bn ? 'অতিরিক্ত বড় (5 MB)' : 'Oversized (5 MB)'}</span>
            </button>
            <button
              type="button"
              disabled={validatingUpload}
              onClick={() => validateFilePayload({ filename: '../../evil.exe', mimeType: 'application/x-msdownload', sizeBytes: 1024 })}
              className="sqa-surface flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition hover:border-rose-500/60 dark:text-rose-300"
            >
              <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{bn ? 'পাথ ট্রাভার্সাল + .exe' : 'Traversal + .exe'}</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            {uploadResult && (
              <motion.div
                key={`${uploadResult.sanitizedFilename}-${uploadResult.sizeBytes}-${uploadStatus}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="sqa-surface min-w-0 rounded-xl p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-semibold">
                  <span className={uploadResult.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                    {uploadResult.valid ? 'VALID' : 'REJECTED'} · HTTP {uploadStatus}
                    {uploadSimulated && (
                      <span className="ml-2 inline-flex items-center rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                        Simulated
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 truncate">{uploadResult.sanitizedFilename}</span>
                </div>
                {uploadResult.issues.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-rose-700 dark:text-rose-300">
                    {uploadResult.issues.map((issue, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <FileWarning className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-words">{issue}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{bn ? 'সার্ভার সব নিরাপত্তা ও আকার যাচাইয়ে পাস করেছে।' : 'Passed all server MIME, size, and filename checks.'}</span>
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Async Double-Submit / Idempotency Race Simulator */}
        <section className="sqa-subtle min-w-0 w-full space-y-4 rounded-xl p-3.5 sm:p-5">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">
              {bn ? 'ডাবল-সাবমিট ও Idempotency সিমুলেটর' : 'Double-Submit & Idempotency Simulator'}
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            {bn
              ? 'একই মুহূর্তে দুটি POST /api/sandbox/items অনুরোধ পাঠিয়ে দেখুন Idempotency-Key থাকলে ডুপ্লিকেট রেকর্ড তৈরি আটকানো যায় কিনা।'
              : 'Fire two concurrent POST /api/sandbox/items requests simultaneously to compare duplicate creation vs Idempotency-Key replay.'}
          </p>

          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={useIdempotency}
              onChange={(e) => setUseIdempotency(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--accent)]"
            />
            <span>{bn ? 'একই Idempotency-Key হেডার পাঠান' : 'Attach shared Idempotency-Key header'}</span>
          </label>

          <button
            type="button"
            disabled={raceRunning}
            onClick={runDoubleSubmitTest}
            data-button-cms-key="btn-run-double-submit"
            className="sqa-btn-primary rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60"
          >
            {raceRunning
              ? bn ? 'দুটি অনুরোধ পাঠানো হচ্ছে…' : 'Sending 2 Concurrent POSTs…'
              : bn ? 'একসাথে ২টি POST অনুরোধ চালান' : 'Fire 2 Concurrent POST Requests'}
          </button>

          {raceLogs.length > 0 && (
            <div className="space-y-3">
              {/* Parallel Race Timeline */}
              <div className="sqa-surface space-y-2.5 rounded-xl p-3 text-xs">
                <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{bn ? 'সমান্তরাল রেস টাইমলাইন' : 'Parallel Race Timeline'}</span>
                  </span>
                  <span className="tabular-nums">Total window: {raceTimelineTotalMs}ms</span>
                </div>
                <div className="space-y-2">
                  {raceLogs.map((log) => {
                    const leftPct = Math.min(85, Math.round((log.startOffsetMs / raceTimelineTotalMs) * 100));
                    const widthPct = Math.max(15, Math.min(100 - leftPct, Math.round((log.durationMs / raceTimelineTotalMs) * 100)));
                    const isReplay = log.replay === 'true';
                    return (
                      <div key={log.call} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-semibold">
                            REQ #{log.call} · HTTP {log.status}
                          </span>
                          <span className="truncate text-[var(--accent)]">ID: {log.itemId}</span>
                          <span className="tabular-nums text-[var(--text-muted)]">
                            {log.durationMs}ms · {isReplay ? 'REPLAY' : 'CREATED'}
                          </span>
                        </div>
                        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                            className={`absolute top-0 bottom-0 rounded-full ${
                              isReplay ? 'bg-cyan-500' : 'bg-[var(--accent)]'
                            }`}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%`, transformOrigin: 'left' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {raceLogs.length === 2 && (
                <p className="flex items-start gap-1.5 text-xs font-medium">
                  {raceLogs[0].itemId === raceLogs[1].itemId ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                  )}
                  <span className="min-w-0 break-words">
                    {raceLogs[0].itemId === raceLogs[1].itemId
                      ? bn
                        ? 'সফল: দ্বিতীয় অনুরোধে ডুপ্লিকেট তৈরি না হয়ে একই আইডি ফেরত এসেছে।'
                        : 'Protected: Both concurrent calls resolved to the exact same resource ID.'
                      : bn
                      ? 'সতর্কতা: Idempotency-Key না থাকায় দুটি আলাদা ডুপ্লিকেট রেকর্ড তৈরি হয়েছে।'
                      : 'Duplicate created: Without Idempotency-Key, 2 distinct records were inserted.'}
                  </span>
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Pagination & Sorting Boundary Table */}
      <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold">
            {bn ? 'প্যাজিনেশন, অনুসন্ধান ও সর্টিং বাউন্ডারি টেবিল' : 'Pagination, Search & Sort Boundary Table'}
          </h3>
          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={bn ? 'খুঁজুন (Pagination, বাংলা, SQL…)' : 'Filter edge cases…'}
              className="sqa-input h-9 w-full sm:w-48 px-3 text-xs"
            />
            <button
              type="button"
              onClick={() => setSortAsc((prev) => !prev)}
              className="sqa-surface inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>{bn ? `Latency (${sortAsc ? '↑' : '↓'})` : `Latency (${sortAsc ? 'Asc' : 'Desc'})`}</span>
            </button>
            <select
              aria-label={bn ? 'প্রতি পৃষ্ঠায় সারি' : 'Rows per page'}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="sqa-input h-9 px-2.5 text-xs"
            >
              <option value={3}>3 / page</option>
              <option value={4}>4 / page</option>
              <option value={10}>10 / page</option>
            </select>
          </div>
        </div>

        <div className="sqa-scroll max-h-[380px] overflow-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">{bn ? 'পরীক্ষার বিবরণ' : 'Edge Case Scenario'}</th>
                <th className="py-2 pr-3">{bn ? 'বিভাগ' : 'Category'}</th>
                <th className="py-2 pr-3">{bn ? 'সময়' : 'Latency'}</th>
                <th className="py-2">{bn ? 'অবস্থা' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[var(--text-muted)]">
                    {bn ? 'কোনো মিল পাওয়া যায়নি (Empty state test passed)।' : 'No matching rows (Empty state boundary verified).'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((row) => {
                  const latencyPct = Math.min(100, Math.max(8, Math.round((row.latencyMs / 120) * 100)));
                  const statusTone =
                    row.status === 'Pass'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : row.status === 'Flaky'
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-rose-600 dark:text-rose-400';
                  return (
                    <tr key={row.id} className="transition-colors hover:bg-[var(--bg-surface)]/70">
                      <td className="py-2 pr-3 font-mono font-semibold text-[var(--accent)]">{row.id}</td>
                      <td className="py-2 pr-3 font-medium">{row.title}</td>
                      <td className="py-2 pr-3 text-[var(--text-muted)]">{row.category}</td>
                      <td className="py-2 pr-3 font-mono tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="w-11 shrink-0">{row.latencyMs}ms</span>
                          <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[var(--bg-surface)] sm:inline-block" aria-hidden="true">
                            <span
                              className={`block h-full rounded-full ${
                                row.latencyMs > 80
                                  ? 'bg-amber-500'
                                  : row.latencyMs > 40
                                  ? 'bg-sky-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${latencyPct}%` }}
                            />
                          </span>
                        </div>
                      </td>
                      <td className="py-2 font-semibold">
                        <span className={`inline-flex items-center gap-1 ${statusTone}`}>
                          {row.status === 'Pass' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : row.status === 'Flaky' ? (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{row.status}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-[var(--text-muted)] tabular-nums">
            {bn ? `পৃষ্ঠা ${bnNumber(safePage, language)} / ${bnNumber(totalPages, language)}` : `Page ${safePage} / ${totalPages}`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="sqa-surface rounded-lg px-3 py-1 font-semibold disabled:opacity-40"
            >
              {bn ? 'পূর্ববর্তী' : 'Prev'}
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="sqa-surface rounded-lg px-3 py-1 font-semibold disabled:opacity-40"
            >
              {bn ? 'পরবর্তী' : 'Next'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
