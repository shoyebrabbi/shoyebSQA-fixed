import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bug,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Kanban,
  List,
  MessageSquare,
  Paperclip,
  Pencil,
  Printer,
  Search,
  Send,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { PRELOADED_TEST_CASES, REQUIREMENT_MATRIX, SUITE_CASES } from '../../config/sqaConfig';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard, csvCell, getErrorMessage } from '../../lib/formatters';
import { saveGuestField } from '../../lib/guestStorage';
import { supabase } from '../../lib/supabaseClient';
import { SqaEmptyState } from '../ui/MotionPrimitives';
import type {
  ApiTraceSnapshot,
  BugCommentTag,
  BugEvidence,
  BugPriority,
  BugSeverity,
  BugStatus,
  SqaBugReport,
} from '../../types/sqa';

const SEVERITIES: BugSeverity[] = ['Critical', 'Major', 'Minor', 'Trivial'];
const PRIORITIES: BugPriority[] = ['High', 'Medium', 'Low'];
const STATUSES: BugStatus[] = ['Open', 'In Progress', 'Fixed', 'Closed'];
const COMMENT_TAGS: BugCommentTag[] = ['QA Retest', 'Dev Fix', 'Triage', 'Note'];

function compressScreenshot(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const maxW = 640;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const BugsModule: React.FC = () => {
  const {
    language,
    isGuestMode,
    bugs,
    setBugs,
    suiteResults,
    customTestCases,
    refreshDatabase,
    showToast,
    siteSettings,
    bugShortcutDraft,
    setBugShortcutDraft,
    markChallengeBug,
    lastApiTrace,
    bugCollabMap,
    initBugAuditTrail,
    recordBugAuditEvent,
    attachBugEvidence,
    addBugComment,
    theme,
    appearance,
    bugToggles,
    authUser,
    cmsText,
  } = useSqa();

  const bn = language === 'bn';
  const actorLabel = isGuestMode ? 'Guest QA' : authUser?.email?.split('@')[0] || 'QA Engineer';

  const [moduleName, setModuleName] = useState('REQ-01 · Registration');
  const [bugTitle, setBugTitle] = useState('');
  const [severity, setSeverity] = useState<BugSeverity>('Major');
  const [priority, setPriority] = useState<BugPriority>('High');
  const [steps, setSteps] = useState('');
  const [expected, setExpected] = useState('');
  const [actual, setActual] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Draft evidence for new bug report
  const [draftScreenshot, setDraftScreenshot] = useState<{ dataUrl: string; name: string } | null>(null);
  const [draftTrace, setDraftTrace] = useState<ApiTraceSnapshot | null>(null);
  const [draftEnv, setDraftEnv] = useState<string>('');

  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [bugSearch, setBugSearch] = useState<string>('');
  const [bugViewMode, setBugViewMode] = useState<'list' | 'board'>('list');
  const [draggedBugId, setDraggedBugId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<BugStatus | null>(null);
  const [editingBug, setEditingBug] = useState<SqaBugReport | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [signOffOpen, setSignOffOpen] = useState(false);
  const [inspectingBugId, setInspectingBugId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'timeline' | 'evidence' | 'comments'>('timeline');
  const [commentTag, setCommentTag] = useState<BugCommentTag>('QA Retest');
  const [commentText, setCommentText] = useState('');
  const [copiedGitHubMd, setCopiedGitHubMd] = useState(false);
  const printTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingBug(null);
        setSignOffOpen(false);
        setInspectingBugId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sqa-printing-signoff');
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  const handlePrintSignOff = () => {
    document.body.classList.add('sqa-printing-signoff');
    const cleanup = () => {
      document.body.classList.remove('sqa-printing-signoff');
      window.removeEventListener('afterprint', cleanup);
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
        printTimerRef.current = null;
      }
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    printTimerRef.current = window.setTimeout(cleanup, 2000);
    window.print();
  };

  useEffect(() => {
    if (!bugShortcutDraft) return;
    const label = bugShortcutDraft.requirementId
      ? `${bugShortcutDraft.requirementId} · ${bugShortcutDraft.module}`
      : bugShortcutDraft.module;
    setModuleName(label);
    setBugTitle(bugShortcutDraft.title);
    setSeverity(bugShortcutDraft.severity);
    setSteps(bugShortcutDraft.steps);
    setExpected(bugShortcutDraft.expected);
    setActual(bugShortcutDraft.actual);
    showToast(
      bn
        ? 'বাগ ফর্মে তথ্য আগে থেকেই পূরণ করা হয়েছে—পর্যালোচনা করে জমা দিন।'
        : 'Bug form pre-filled from shortcut—review and submit.',
      'info'
    );
    setBugShortcutDraft(null);
  }, [bugShortcutDraft, setBugShortcutDraft, bn, showToast]);

  const metrics = useMemo(() => {
    const total = bugs.length;
    const critical = bugs.filter((b) => b.severity === 'Critical').length;
    const major = bugs.filter((b) => b.severity === 'Major').length;
    const resolved = bugs.filter((b) => b.status === 'Fixed' || b.status === 'Closed').length;
    const rate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return { total, critical, major, resolved, rate };
  }, [bugs]);

  const suiteStats = useMemo(() => {
    const customPass = customTestCases.filter((c) => c.status === 'Pass').length;
    const customFail = customTestCases.filter((c) => c.status === 'Fail').length;
    const customBlocked = customTestCases.filter((c) => c.status === 'Blocked').length;
    const checklistPass = [...suiteResults.values()].filter((v) => v === 'pass').length;
    const checklistFail = [...suiteResults.values()].filter((v) => v === 'fail').length;
    const pass = checklistPass + customPass;
    const fail = checklistFail + customFail;
    const blocked = customBlocked;
    const run = pass + fail + blocked;
    const total = SUITE_CASES.length + customTestCases.length;
    const notRun = Math.max(0, total - run);
    const passRate = run > 0 ? Math.round((pass / run) * 100) : 0;
    const coveragePct = total > 0 ? Math.round((run / total) * 100) : 0;
    return { total, run, pass, fail, blocked, notRun, passRate, coveragePct };
  }, [suiteResults, customTestCases]);

  const defectAnalytics = useMemo(() => {
    const total = bugs.length || 1;
    const severities = SEVERITIES.map((sev) => {
      const count = bugs.filter((b) => b.severity === sev).length;
      return { label: sev, count, pct: bugs.length > 0 ? Math.round((count / total) * 100) : 0 };
    });
    const statuses = STATUSES.map((st) => {
      const count = bugs.filter((b) => b.status === st).length;
      return { label: st, count, pct: bugs.length > 0 ? Math.round((count / total) * 100) : 0 };
    });
    return { severities, statuses };
  }, [bugs]);

  const filteredBugs = useMemo(() => {
    const q = bugSearch.trim().toLowerCase();
    return bugs.filter((b) => {
      if (filterStatus !== 'ALL' && b.status !== filterStatus) return false;
      if (filterSeverity !== 'ALL' && b.severity !== filterSeverity) return false;
      if (q) {
        const hay = `${b.bug_id} ${b.bug_title} ${b.module_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bugs, filterStatus, filterSeverity, bugSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugTitle.trim() || !steps.trim() || !expected.trim() || !actual.trim()) {
      showToast(bn ? 'সব প্রয়োজনীয় ঘর পূরণ করুন।' : 'Fill in all required bug fields.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const bugId = `${isGuestMode ? 'DEMO' : 'BUG'}-${Date.now().toString(36).toUpperCase()}`;
      const record: SqaBugReport = {
        bug_id: bugId,
        module_name: moduleName.trim(),
        bug_title: bugTitle.trim(),
        severity,
        priority,
        status: 'Open',
        steps_to_reproduce: steps.trim(),
        expected_result: expected.trim(),
        actual_result: actual.trim(),
        reported_at: new Date().toISOString(),
      };

      if (isGuestMode) {
        const next = [record, ...bugs];
        saveGuestField('bugs', next);
        setBugs(next);
      } else {
        const { error } = await supabase.from('sqa_bug_reports').insert({
          bug_id: record.bug_id,
          module_name: record.module_name,
          bug_title: record.bug_title,
          severity: record.severity,
          priority: record.priority,
          status: record.status,
          steps_to_reproduce: record.steps_to_reproduce,
          expected_result: record.expected_result,
          actual_result: record.actual_result,
        });
        if (error) throw error;
      }

      const matchedReq = REQUIREMENT_MATRIX.find((r) => record.module_name.includes(r.id));
      if (matchedReq) markChallengeBug(matchedReq.id);

      const initialEvidence: BugEvidence | undefined =
        draftScreenshot || draftTrace || draftEnv
          ? {
              screenshotDataUrl: draftScreenshot?.dataUrl,
              screenshotName: draftScreenshot?.name,
              apiTrace: draftTrace ?? undefined,
              environmentSummary: draftEnv || undefined,
              attachedAt: new Date().toISOString(),
            }
          : undefined;
      initBugAuditTrail(bugId, initialEvidence);

      setBugTitle('');
      setSteps('');
      setExpected('');
      setActual('');
      setDraftScreenshot(null);
      setDraftTrace(null);
      setDraftEnv('');
      showToast(bn ? `বাগ ${bugId} সংরক্ষিত হয়েছে।` : `Bug ${bugId} reported.`);
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Failed to report bug'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const buildEnvironmentSnapshot = () => {
    const activeFlags = Object.entries(bugToggles)
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k);
    return `Viewport: ${window.innerWidth}x${window.innerHeight} | Mode: ${
      isGuestMode ? 'Guest Sandbox' : 'Live'
    } | Theme: ${theme}/${appearance} | Lang: ${language.toUpperCase()} | BugFlags: ${
      activeFlags.length > 0 ? activeFlags.join(', ') : 'None (Strict)'
    }`;
  };

  const handleDraftScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressScreenshot(file);
      setDraftScreenshot({ dataUrl, name: file.name });
      showToast(bn ? 'স্ক্রিনশট সংযুক্তির জন্য প্রস্তুত।' : 'Screenshot compressed & ready to attach.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Image compression failed'), 'error');
    }
  };

  const handleInspectScreenshotUpload = async (bugId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressScreenshot(file);
      attachBugEvidence(bugId, {
        screenshotDataUrl: dataUrl,
        screenshotName: file.name,
        attachedAt: new Date().toISOString(),
      });
      showToast(bn ? 'বাগে স্ক্রিনশট যুক্ত হয়েছে।' : 'Screenshot attached to bug report.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Image upload failed'), 'error');
    }
  };

  const handleStatusChange = async (bugId: string, nextStatus: BugStatus) => {
    const prevBug = bugs.find((b) => b.bug_id === bugId);
    const prevStatus = prevBug?.status || 'Open';
    try {
      if (isGuestMode) {
        const next = bugs.map((b) => (b.bug_id === bugId ? { ...b, status: nextStatus } : b));
        saveGuestField('bugs', next);
        setBugs(next);
      } else {
        const { error } = await supabase
          .from('sqa_bug_reports')
          .update({ status: nextStatus })
          .eq('bug_id', bugId);
        if (error) throw error;
        setBugs((prev) => prev.map((b) => (b.bug_id === bugId ? { ...b, status: nextStatus } : b)));
      }
      recordBugAuditEvent(bugId, {
        type: 'status',
        labelBn: `অবস্থা পরিবর্তন: ${prevStatus} → ${nextStatus}`,
        labelEn: `Status changed: ${prevStatus} → ${nextStatus}`,
        actor: actorLabel,
      });
      showToast(bn ? 'বাগের অবস্থা হালনাগাদ হয়েছে।' : 'Bug status updated.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Status update failed'), 'error');
    }
  };

  const handleDelete = async (bugId: string) => {
    try {
      if (isGuestMode) {
        const next = bugs.filter((b) => b.bug_id !== bugId);
        saveGuestField('bugs', next);
        setBugs(next);
      } else {
        const { error } = await supabase.from('sqa_bug_reports').delete().eq('bug_id', bugId);
        if (error) throw error;
        setBugs((prev) => prev.filter((b) => b.bug_id !== bugId));
      }
      if (inspectingBugId === bugId) setInspectingBugId(null);
      showToast(bn ? 'বাগ প্রতিবেদন মুছে ফেলা হয়েছে।' : 'Bug report deleted.');
    } catch (error) {
      showToast(getErrorMessage(error, 'Delete failed'), 'error');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBug) return;
    const before = bugs.find((b) => b.bug_id === editingBug.bug_id);
    setSavingEdit(true);
    try {
      if (isGuestMode) {
        const next = bugs.map((b) => (b.bug_id === editingBug.bug_id ? editingBug : b));
        saveGuestField('bugs', next);
        setBugs(next);
      } else {
        const { error } = await supabase
          .from('sqa_bug_reports')
          .update({
            module_name: editingBug.module_name,
            bug_title: editingBug.bug_title,
            severity: editingBug.severity,
            priority: editingBug.priority,
            status: editingBug.status,
            steps_to_reproduce: editingBug.steps_to_reproduce,
            expected_result: editingBug.expected_result,
            actual_result: editingBug.actual_result,
          })
          .eq('bug_id', editingBug.bug_id);
        if (error) throw error;
        setBugs((prev) => prev.map((b) => (b.bug_id === editingBug.bug_id ? editingBug : b)));
      }
      if (before && before.status !== editingBug.status) {
        recordBugAuditEvent(editingBug.bug_id, {
          type: 'status',
          labelBn: `অবস্থা পরিবর্তন: ${before.status} → ${editingBug.status}`,
          labelEn: `Status changed: ${before.status} → ${editingBug.status}`,
          actor: actorLabel,
        });
      } else {
        recordBugAuditEvent(editingBug.bug_id, {
          type: 'edited',
          labelBn: `বাগের বিবরণ/তীব্রতা হালনাগাদ (${editingBug.severity}/${editingBug.priority})`,
          labelEn: `Bug fields updated (${editingBug.severity}/${editingBug.priority})`,
          actor: actorLabel,
        });
      }
      showToast(bn ? 'বাগ প্রতিবেদন সম্পাদিত হয়েছে।' : 'Bug report updated.');
      setEditingBug(null);
    } catch (error) {
      showToast(getErrorMessage(error, 'Edit failed'), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const copyGitHubIssueMarkdown = async (bug: SqaBugReport) => {
    const collab = bugCollabMap[bug.bug_id];
    const evidenceBlock = collab?.evidence
      ? [
          '',
          '### Environment & Evidence',
          collab.evidence.environmentSummary ? `- **Environment:** \`${collab.evidence.environmentSummary}\`` : '',
          collab.evidence.apiTrace
            ? `- **API Trace:** \`${collab.evidence.apiTrace.method} ${collab.evidence.apiTrace.endpoint}\` → HTTP ${collab.evidence.apiTrace.status ?? 'ERR'} (${collab.evidence.apiTrace.latencyMs}ms)`
            : '',
          collab.evidence.screenshotName ? `- **Screenshot:** ${collab.evidence.screenshotName}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';
    const md = [
      `## [${bug.bug_id}] ${bug.bug_title}`,
      '',
      `- **Module / Requirement:** ${bug.module_name}`,
      `- **Severity:** ${bug.severity} | **Priority:** ${bug.priority} | **Status:** ${bug.status}`,
      '',
      '### Steps to Reproduce',
      bug.steps_to_reproduce,
      '',
      '### Expected Result',
      bug.expected_result,
      '',
      '### Actual Result',
      bug.actual_result,
      evidenceBlock,
    ]
      .filter((line) => line !== undefined)
      .join('\n');
    const ok = await copyToClipboard(md);
    if (ok) {
      setCopiedGitHubMd(true);
      window.setTimeout(() => setCopiedGitHubMd(false), 1600);
    }
    showToast(
      ok
        ? bn ? 'GitHub Issue Markdown কপি হয়েছে।' : 'GitHub Issue Markdown copied.'
        : bn ? 'কপি ব্যর্থ হয়েছে।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const downloadJiraJson = (bug: SqaBugReport) => {
    const collab = bugCollabMap[bug.bug_id];
    const payload = {
      fields: {
        issuetype: { name: 'Bug' },
        summary: `[${bug.bug_id}] ${bug.bug_title}`,
        priority: { name: bug.priority },
        labels: [bug.module_name.split(' ')[0], `severity-${bug.severity.toLowerCase()}`, 'sqa-hub'],
        status: bug.status,
        description: {
          stepsToReproduce: bug.steps_to_reproduce,
          expectedResult: bug.expected_result,
          actualResult: bug.actual_result,
          environment: collab?.evidence?.environmentSummary ?? buildEnvironmentSnapshot(),
          apiTrace: collab?.evidence?.apiTrace ?? null,
        },
        comments: collab?.comments ?? [],
        auditTimeline: collab?.timeline ?? [],
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bug.bug_id.toLowerCase()}-jira.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(bn ? `${bug.bug_id} Jira JSON ডাউনলোড হয়েছে।` : `Downloaded ${bug.bug_id} Jira JSON.`);
  };

  const inspectedBug = useMemo(
    () => (inspectingBugId ? bugs.find((b) => b.bug_id === inspectingBugId) ?? null : null),
    [inspectingBugId, bugs]
  );

  const exportCsvReport = () => {
    if (isGuestMode && !siteSettings.allow_guest_export) {
      showToast(
        bn
          ? 'অ্যাডমিন সেটিংস থেকে গেস্ট মোডে CSV এক্সপোর্ট বন্ধ রাখা হয়েছে।'
          : 'CSV export is disabled in Guest Mode by Admin Settings.',
        'error'
      );
      return;
    }

    const lines: string[] = [];
    lines.push(['Section', 'ID', 'Module/Type', 'Title', 'Severity/Priority', 'Status', 'Details'].map(csvCell).join(','));

    PRELOADED_TEST_CASES.forEach((tc, idx) => {
      const state = suiteResults.get(idx) ?? 'Not Run';
      lines.push(
        ['Test Case', tc.id, tc.typeEn, bn ? tc.bn : tc.en, tc.priorityEn, state, ''].map(csvCell).join(',')
      );
    });

    customTestCases.forEach((tc) => {
      lines.push(
        [
          'Custom Test Case',
          tc.id,
          tc.reqId,
          tc.title,
          tc.priority,
          tc.status,
          `Steps: ${tc.steps} | Expected: ${tc.expected}`,
        ]
          .map(csvCell)
          .join(',')
      );
    });

    bugs.forEach((b) => {
      lines.push(
        [
          'Bug Report',
          b.bug_id,
          b.module_name,
          b.bug_title,
          `${b.severity} / ${b.priority}`,
          b.status,
          `Steps: ${b.steps_to_reproduce} | Expected: ${b.expected_result} | Actual: ${b.actual_result}`,
        ]
          .map(csvCell)
          .join(',')
      );
    });

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sqa-test-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(bn ? 'CSV প্রতিবেদন ডাউনলোড হয়েছে।' : 'CSV report exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-bugs-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText(
              'cms-bugs-kicker',
              'ডিফেক্ট লাইফসাইকেল · টেস্ট কেস · CSV ও সাইন-অফ রিপোর্ট',
              'Defect Lifecycle · Test Cases · CSV & Sign-Off Report'
            )}
          </p>
          <h2 data-cms-key="cms-bugs-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-bugs-title', 'বাগ ট্র্যাকিং ও টেস্ট কেস', 'Bug Tracking & Test Cases')}
          </h2>
          <p data-cms-key="cms-bugs-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-bugs-desc',
              'নতুন বাগ নথিভুক্ত করুন, অবস্থা পরিবর্তন করুন, CSV রিপোর্ট এক্সপোর্ট করুন অথবা প্রিন্টযোগ্য QA Sign-Off রিপোর্ট তৈরি করুন।',
              'Log defects, manage status transitions, export CSV, or open the printable QA Sign-Off Report.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSignOffOpen(true)}
            className="sqa-subtle inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
          >
            <FileText className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'QA Sign-Off রিপোর্ট' : 'QA Sign-Off Report'}</span>
          </button>
          <button
            type="button"
            onClick={exportCsvReport}
            data-button-cms-key="btn-export-csv"
            className="sqa-subtle inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-semibold"
          >
            <Download className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'CSV রিপোর্ট' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="sqa-subtle min-w-0 rounded-xl p-3 sm:p-4">
          <p className="text-xs text-[var(--text-muted)]">{bn ? 'মোট বাগ' : 'Total Bugs'}</p>
          <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums">{bnNumber(metrics.total, language)}</p>
        </div>
        <div className="sqa-subtle min-w-0 rounded-xl p-3 sm:p-4">
          <p className="text-xs text-[var(--text-muted)]">{bn ? 'গুরুতর (Critical)' : 'Critical'}</p>
          <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            {bnNumber(metrics.critical, language)}
          </p>
        </div>
        <div className="sqa-subtle min-w-0 rounded-xl p-3 sm:p-4">
          <p className="text-xs text-[var(--text-muted)]">{bn ? 'প্রধান (Major)' : 'Major'}</p>
          <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {bnNumber(metrics.major, language)}
          </p>
        </div>
        <div className="sqa-subtle min-w-0 rounded-xl p-3 sm:p-4">
          <p className="text-xs text-[var(--text-muted)]">{bn ? 'সমাধানের হার' : 'Resolution Rate'}</p>
          <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {bnNumber(metrics.rate, language)}%
          </p>
        </div>
      </div>

      {/* Visual QA Analytics */}
      <section className="grid gap-5 @lg:grid-cols-2">
        <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {bn ? 'টেস্ট স্যুট কভারেজ ও ফলাফল বিশ্লেষণ' : 'Test Suite Coverage & Execution'}
              </h3>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {bnNumber(suiteStats.run, language)} / {bnNumber(suiteStats.total, language)} {bn ? 'চালানো' : 'run'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            {(() => {
              const r = 38;
              const c = 2 * Math.PI * r;
              const tot = Math.max(1, suiteStats.total);
              const passLen = (suiteStats.pass / tot) * c;
              const failLen = (suiteStats.fail / tot) * c;
              const blockedLen = (suiteStats.blocked / tot) * c;
              return (
                <div className="relative h-24 w-24 shrink-0">
                  <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90" role="img" aria-label={bn ? 'টেস্ট স্যুট কভারেজ চার্ট' : 'Test suite execution chart'}>
                    <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="12" className="text-[var(--border-subtle)]" />
                    <circle
                      cx="50"
                      cy="50"
                      r={r}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="12"
                      strokeDasharray={`${passLen} ${c}`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={r}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="12"
                      strokeDasharray={`${failLen} ${c}`}
                      strokeDashoffset={-passLen}
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={r}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="12"
                      strokeDasharray={`${blockedLen} ${c}`}
                      strokeDashoffset={-(passLen + failLen)}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-base font-bold tabular-nums">{bnNumber(suiteStats.passRate, language)}%</span>
                    <span className="text-[10px] text-[var(--text-muted)]">{bn ? 'পাস' : 'Pass'}</span>
                    <span className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                      {bn
                        ? `${bnNumber(suiteStats.run, language)}টি চালানো · কভারেজ ${bnNumber(suiteStats.coveragePct, language)}%`
                        : `${suiteStats.run} executed · ${suiteStats.coveragePct}% coverage`}
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="w-full min-w-0 sm:w-auto sm:min-w-44 sm:flex-1 space-y-2 text-xs">
              {[
                { label: bn ? 'পাশ (Pass)' : 'Pass', count: suiteStats.pass, color: 'bg-emerald-500' },
                { label: bn ? 'ব্যর্থ (Fail)' : 'Fail', count: suiteStats.fail, color: 'bg-rose-500' },
                { label: bn ? 'ব্লকড (Blocked)' : 'Blocked', count: suiteStats.blocked, color: 'bg-amber-500' },
                { label: bn ? 'বাকি (Not Run)' : 'Not Run', count: suiteStats.notRun, color: 'bg-slate-400 dark:bg-slate-600' },
              ].map((row) => {
                const pct = suiteStats.total > 0 ? Math.round((row.count / suiteStats.total) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between gap-2 font-mono tabular-nums">
                      <span className="font-sans font-medium">{row.label}</span>
                      <span>
                        {bnNumber(row.count, language)} ({bnNumber(pct, language)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bug className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-bold">
                {bn ? 'ডিফেক্ট তীব্রতা ও সমাধান বিশ্লেষণ' : 'Defect Severity & Lifecycle Analytics'}
              </h3>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
              {bnNumber(metrics.total, language)} {bn ? 'টি বাগ' : 'defects'}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-[var(--text-muted)]">{bn ? 'তীব্রতা অনুযায়ী' : 'By Severity'}</p>
              {defectAnalytics.severities.map((row) => {
                const barClass =
                  row.label === 'Critical'
                    ? 'bg-rose-500'
                    : row.label === 'Major'
                    ? 'bg-amber-500'
                    : row.label === 'Minor'
                    ? 'bg-sky-500'
                    : 'bg-slate-400';
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between gap-2 font-mono tabular-nums">
                      <span className="font-sans font-medium">{row.label}</span>
                      <span className="text-[var(--text-muted)]">
                        <strong className="text-[var(--text-primary)]">{bnNumber(row.count, language)}</strong>{' '}
                        <span className="text-[11px]">({bnNumber(row.pct, language)}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                      <motion.div
                        className={`h-full rounded-full ${barClass}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${row.pct}%` }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-[var(--text-muted)]">{bn ? 'অবস্থা অনুযায়ী' : 'By Lifecycle Status'}</p>
              {defectAnalytics.statuses.map((row) => {
                const barClass =
                  row.label === 'Open'
                    ? 'bg-rose-500'
                    : row.label === 'In Progress'
                    ? 'bg-amber-500'
                    : row.label === 'Fixed'
                    ? 'bg-emerald-500'
                    : 'bg-teal-600';
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between gap-2 font-mono tabular-nums">
                      <span className="font-sans font-medium">{row.label}</span>
                      <span className="text-[var(--text-muted)]">
                        <strong className="text-[var(--text-primary)]">{bnNumber(row.count, language)}</strong>{' '}
                        <span className="text-[11px]">({bnNumber(row.pct, language)}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                      <motion.div
                        className={`h-full rounded-full ${barClass}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${row.pct}%` }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div
        className={`grid gap-6 ${
          bugViewMode === 'board'
            ? 'grid-cols-1'
            : '@xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]'
        }`}
      >
        {/* Bug Submission Form */}
        <form onSubmit={handleSubmit} className="@container sqa-subtle min-w-0 w-full space-y-3.5 rounded-xl p-3.5 sm:p-5 self-start">
          <div className="flex items-center gap-2">
            <Bug className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <h3 className="text-sm font-bold">{bn ? 'নতুন বাগ প্রতিবেদন জমা দিন' : 'Submit Bug Report'}</h3>
          </div>

          <label className="block min-w-0 text-xs font-medium">
            <span className="block">{bn ? 'মডিউল ও রিকোয়ারমেন্ট' : 'Module & Requirement'}</span>
            <input
              required
              value={moduleName}
              onChange={(e) => setModuleName(e.target.value)}
              placeholder="REQ-01 · Registration"
              className="sqa-input mt-1 w-full min-w-0 px-3 py-2 text-sm"
            />
          </label>

          <label className="block min-w-0 text-xs font-medium">
            <span className="block">{bn ? 'বাগের শিরোনাম' : 'Bug Title'}</span>
            <input
              required
              value={bugTitle}
              onChange={(e) => setBugTitle(e.target.value)}
              placeholder={bn ? 'সংক্ষিপ্ত ও স্পষ্ট সমস্যা লিখুন' : 'Concise summary of the defect'}
              className="sqa-input mt-1 w-full min-w-0 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid gap-3 @md:grid-cols-2">
            <div className="min-w-0 text-xs font-medium">
              <span className="block">{bn ? 'তীব্রতা (Severity)' : 'Severity'}</span>
              <div
                role="group"
                aria-label={bn ? 'তীব্রতা (Severity)' : 'Severity'}
                className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
              >
                {SEVERITIES.map((s) => {
                  const active = severity === s;
                  const toneCls =
                    s === 'Critical'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      : s === 'Major'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : s === 'Minor'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-slate-500/15 text-slate-700 dark:text-slate-300';
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSeverity(s)}
                      className={`relative rounded-lg py-1.5 text-center text-[11px] font-bold transition ${
                        active ? toneCls : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="bug-severity-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="absolute inset-0 rounded-lg ring-1 ring-inset ring-current/35"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{s}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="min-w-0 text-xs font-medium">
              <span className="block">{bn ? 'অগ্রাধিকার (Priority)' : 'Priority'}</span>
              <div
                role="group"
                aria-label={bn ? 'অগ্রাধিকার (Priority)' : 'Priority'}
                className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
              >
                {PRIORITIES.map((p) => {
                  const active = priority === p;
                  const toneCls =
                    p === 'High'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      : p === 'Medium'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-sky-500/15 text-sky-700 dark:text-sky-300';
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`relative rounded-lg py-1.5 text-center text-[11px] font-bold transition ${
                        active ? toneCls : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="bug-priority-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="absolute inset-0 rounded-lg ring-1 ring-inset ring-current/35"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{p}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <label className="block min-w-0 text-xs font-medium">
            <span className="block">{bn ? 'পুনরুৎপাদনের ধাপ (Steps to Reproduce)' : 'Steps to Reproduce'}</span>
            <textarea
              required
              rows={2}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              className="sqa-input mt-1 w-full min-w-0 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid gap-3 @md:grid-cols-2">
            <label className="block min-w-0 text-xs font-medium">
              <span className="block">{bn ? 'প্রত্যাশিত ফল' : 'Expected Result'}</span>
              <textarea
                required
                rows={2}
                value={expected}
                onChange={(e) => setExpected(e.target.value)}
                className="sqa-input mt-1 w-full min-w-0 px-3 py-2 text-sm"
              />
            </label>
            <label className="block min-w-0 text-xs font-medium">
              <span className="block">{bn ? 'বাস্তব ফল' : 'Actual Result'}</span>
              <textarea
                required
                rows={2}
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                className="sqa-input mt-1 w-full min-w-0 px-3 py-2 text-sm"
              />
            </label>
          </div>

          {/* Evidence Attachment Bar */}
          <div className="sqa-subtle rounded-xl p-3 space-y-2">
            <p className="text-[11px] font-bold text-[var(--text-muted)]">
              {bn ? 'ঐচ্ছিক প্রমাণ ও এনভায়রনমেন্ট সংযুক্ত করুন' : 'Attach Evidence & Environment (Optional)'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sqa-surface inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:text-[var(--accent)]">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'স্ক্রিনশট যোগ করুন' : 'Screenshot'}</span>
                <input type="file" accept="image/*" onChange={handleDraftScreenshotUpload} className="hidden" />
              </label>

              <button
                type="button"
                disabled={!lastApiTrace}
                onClick={() => {
                  if (lastApiTrace) {
                    setDraftTrace(lastApiTrace);
                    showToast(bn ? 'সর্বশেষ API ট্রেস যুক্ত হয়েছে।' : 'Last API trace attached to draft.');
                  }
                }}
                className="sqa-surface inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45 hover:text-[var(--accent)]"
              >
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lastApiTrace
                    ? `${bn ? 'API ট্রেস' : 'API Trace'} (${lastApiTrace.method} ${lastApiTrace.status ?? 'ERR'})`
                    : bn ? 'কোনো API ট্রেস নেই' : 'No API Trace Yet'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const snap = buildEnvironmentSnapshot();
                  setDraftEnv(snap);
                  showToast(bn ? 'এনভায়রনমেন্ট স্ন্যাপশট যুক্ত হয়েছে।' : 'Environment snapshot captured.');
                }}
                className="sqa-surface inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold hover:text-[var(--accent)]"
              >
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'Env স্ন্যাপশট' : 'Capture Env'}</span>
              </button>
            </div>

            {(draftScreenshot || draftTrace || draftEnv) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                {draftScreenshot && (
                  <span className="sqa-surface inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono">
                    <ImageIcon className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    <span className="max-w-[140px] truncate">{draftScreenshot.name}</span>
                    <button
                      type="button"
                      onClick={() => setDraftScreenshot(null)}
                      aria-label="Remove screenshot"
                      className="text-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {draftTrace && (
                  <span className="sqa-surface inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono">
                    <Terminal className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                    <span>{draftTrace.method} HTTP {draftTrace.status ?? 'ERR'}</span>
                    <button
                      type="button"
                      onClick={() => setDraftTrace(null)}
                      aria-label="Remove API trace"
                      className="text-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {draftEnv && (
                  <span className="sqa-surface inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono">
                    <span>Env Snapshot</span>
                    <button
                      type="button"
                      onClick={() => setDraftEnv('')}
                      aria-label="Remove env snapshot"
                      className="text-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-button-cms-key="btn-submit-bug"
            className="sqa-btn-primary w-full rounded-xl py-2.5 text-sm font-bold disabled:opacity-60"
          >
            {submitting
              ? bn ? 'সংরক্ষণ হচ্ছে…' : 'Submitting…'
              : bn ? 'বাগ প্রতিবেদন সংরক্ষণ করুন' : 'Submit Bug Report'}
          </button>
        </form>

        {/* Bug List / Interactive Kanban Board */}
        <div className={`min-w-0 w-full space-y-3 ${bugViewMode === 'board' ? 'order-first' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-sm font-bold">
                {bn ? 'সক্রিয় বাগ তালিকা' : 'Reported Bugs'} ({bnNumber(filteredBugs.length, language)})
              </h3>

              {/* Sliding List <-> Kanban Switcher */}
              <div
                role="group"
                aria-label={bn ? 'বাগ ভিউ মোড' : 'Bug view mode'}
                className="sqa-subtle inline-flex items-center gap-0.5 rounded-lg p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setBugViewMode('list')}
                  className={`relative inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    bugViewMode === 'list' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {bugViewMode === 'list' && (
                    <motion.span
                      layoutId="bugs-view-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="sqa-btn-primary absolute inset-0 rounded-md"
                    />
                  )}
                  <List className="relative z-10 h-3 w-3" aria-hidden="true" />
                  <span className="relative z-10">{bn ? 'তালিকা' : 'List'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBugViewMode('board')}
                  className={`relative inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    bugViewMode === 'board' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {bugViewMode === 'board' && (
                    <motion.span
                      layoutId="bugs-view-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="sqa-btn-primary absolute inset-0 rounded-md"
                    />
                  )}
                  <Kanban className="relative z-10 h-3 w-3" aria-hidden="true" />
                  <span className="relative z-10">{bn ? 'কানবান বোর্ড' : 'Kanban'}</span>
                </button>
              </div>
            </div>

            <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
              <div className="relative w-full min-w-0 sm:w-auto sm:min-w-[180px]">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  value={bugSearch}
                  onChange={(e) => setBugSearch(e.target.value)}
                  aria-label={bn ? 'বাগ খুঁজুন' : 'Search bugs'}
                  placeholder={bn ? 'আইডি বা শিরোনাম খুঁজুন…' : 'Search ID, title, REQ…'}
                  className="sqa-input h-9 w-full pl-8 pr-7 text-xs"
                />
                {bugSearch && (
                  <button
                    type="button"
                    onClick={() => setBugSearch('')}
                    aria-label={bn ? 'সার্চ মুছুন' : 'Clear search'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <select
                aria-label={bn ? 'তীব্রতা অনুযায়ী ফিল্টার' : 'Filter by severity'}
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                className="sqa-input h-9 flex-1 sm:flex-initial min-w-0 px-2.5 text-xs font-medium"
              >
                <option value="ALL">{bn ? 'সব তীব্রতা' : 'All Severities'}</option>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {bugViewMode === 'list' && (
                <select
                  aria-label={bn ? 'অবস্থা অনুযায়ী ফিল্টার' : 'Filter by status'}
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="sqa-input h-9 flex-1 sm:flex-initial min-w-0 px-2.5 text-xs font-medium"
                >
                  <option value="ALL">{bn ? 'সব অবস্থা' : 'All Statuses'}</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {filteredBugs.length === 0 ? (
            <SqaEmptyState
              title={bn ? 'কোনো বাগ প্রতিবেদন পাওয়া যায়নি' : 'No matching bug reports'}
              description={
                bugSearch || filterSeverity !== 'ALL' || filterStatus !== 'ALL'
                  ? bn
                    ? 'আপনার সার্চ বা ফিল্টারের সাথে কোনো বাগ মেলেনি। ফিল্টার রিসেট করে সবগুলো দেখুন।'
                    : 'No defects match your current search or filter criteria.'
                  : bn
                  ? 'ফর্ম থেকে প্রথম বাগ প্রতিবেদন লগ করুন।'
                  : 'Submit your first defect report using the form.'
              }
              actionLabel={
                bugSearch || filterSeverity !== 'ALL' || filterStatus !== 'ALL'
                  ? bn
                    ? 'সব ফিল্টার রিসেট'
                    : 'Reset Filters'
                  : undefined
              }
              onAction={
                bugSearch || filterSeverity !== 'ALL' || filterStatus !== 'ALL'
                  ? () => {
                      setBugSearch('');
                      setFilterSeverity('ALL');
                      setFilterStatus('ALL');
                    }
                  : undefined
              }
            />
          ) : bugViewMode === 'board' ? (
            <div className="grid gap-3 sm:grid-cols-2 @3xl:grid-cols-4">
              {STATUSES.map((colStatus, colIdx) => {
                const colBugs = filteredBugs.filter((b) => b.status === colStatus);
                const isDropTarget = dragOverStatus === colStatus;
                const colAccent =
                  colStatus === 'Open'
                    ? 'text-rose-600 dark:text-rose-400'
                    : colStatus === 'In Progress'
                    ? 'text-amber-600 dark:text-amber-400'
                    : colStatus === 'Fixed'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-teal-700 dark:text-teal-300';

                return (
                  <div
                    key={colStatus}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverStatus(colStatus);
                    }}
                    onDragLeave={() => setDragOverStatus((prev) => (prev === colStatus ? null : prev))}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedId = draggedBugId || e.dataTransfer.getData('text/plain');
                      setDragOverStatus(null);
                      setDraggedBugId(null);
                      if (droppedId) {
                        const targetBug = bugs.find((item) => item.bug_id === droppedId);
                        if (targetBug && targetBug.status !== colStatus) {
                          handleStatusChange(droppedId, colStatus);
                        }
                      }
                    }}
                    className={`sqa-subtle flex min-h-[260px] flex-col rounded-xl border-2 p-2.5 transition ${
                      isDropTarget
                        ? 'border-dashed border-[var(--accent)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]/20'
                        : 'border-transparent'
                    }`}
                  >
                    <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 px-1">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${colAccent}`}>
                        {colStatus === 'Open' ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : colStatus === 'In Progress' ? (
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : colStatus === 'Fixed' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{colStatus}</span>
                      </span>
                      <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                        {bnNumber(colBugs.length, language)}
                      </span>
                    </div>

                    <div className="sqa-scroll flex-1 space-y-2 max-h-[430px] overflow-y-auto pr-0.5">
                      {colBugs.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-[11px] text-[var(--text-muted)]">
                          {bn ? 'এখানে কার্ড ড্র্যাগ করুন' : 'Drop cards here'}
                        </div>
                      ) : (
                        colBugs.map((b) => {
                          const prevStatus = colIdx > 0 ? STATUSES[colIdx - 1] : null;
                          const nextStatus = colIdx < STATUSES.length - 1 ? STATUSES[colIdx + 1] : null;
                          return (
                            <div
                              key={b.bug_id}
                              draggable
                              onDragStart={(e) => {
                                setDraggedBugId(b.bug_id);
                                e.dataTransfer.setData('text/plain', b.bug_id);
                              }}
                              onDragEnd={() => {
                                setDraggedBugId(null);
                                setDragOverStatus(null);
                              }}
                              className="sqa-surface-interactive cursor-grab active:cursor-grabbing rounded-xl p-3 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold">
                                <span className="text-[var(--accent)] truncate">{b.bug_id}</span>
                                <span
                                  className={
                                    b.severity === 'Critical'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : b.severity === 'Major'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-[var(--text-muted)]'
                                  }
                                >
                                  {b.severity}
                                </span>
                              </div>
                              <p className="text-xs font-bold leading-snug break-words">{b.bug_title}</p>
                              <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">{b.module_name}</p>

                              <div className="flex items-center justify-between gap-1 border-t border-[var(--border-subtle)] pt-2">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={!prevStatus}
                                    onClick={() => prevStatus && handleStatusChange(b.bug_id, prevStatus)}
                                    title={prevStatus ? `Move to ${prevStatus}` : undefined}
                                    aria-label={prevStatus ? `Move ${b.bug_id} to ${prevStatus}` : 'At first column'}
                                    className="sqa-subtle inline-flex h-6 w-6 items-center justify-center rounded-md disabled:opacity-30 hover:border-[var(--accent)]"
                                  >
                                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!nextStatus}
                                    onClick={() => nextStatus && handleStatusChange(b.bug_id, nextStatus)}
                                    title={nextStatus ? `Move to ${nextStatus}` : undefined}
                                    aria-label={nextStatus ? `Move ${b.bug_id} to ${nextStatus}` : 'At final column'}
                                    className="sqa-subtle inline-flex h-6 w-6 items-center justify-center rounded-md disabled:opacity-30 hover:border-[var(--accent)]"
                                  >
                                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInspectingBugId(b.bug_id);
                                      setInspectorTab('timeline');
                                    }}
                                    aria-label={bn ? 'বিস্তারিত' : 'Inspect bug'}
                                    className="sqa-subtle rounded-md px-2 py-1 text-[10px] font-semibold hover:text-[var(--accent)]"
                                  >
                                    {bn ? 'দেখুন' : 'Inspect'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingBug({ ...b })}
                                    aria-label={bn ? 'সম্পাদনা' : 'Edit bug'}
                                    className="sqa-subtle rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--accent)]"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredBugs.map((b) => {
                const collab = bugCollabMap[b.bug_id];
                const commentCount = collab?.comments?.length ?? 0;
                const hasEvidence = Boolean(
                  collab?.evidence?.screenshotDataUrl ||
                    collab?.evidence?.apiTrace ||
                    collab?.evidence?.environmentSummary
                );
                return (
                  <div key={b.bug_id} className="sqa-surface min-w-0 rounded-xl p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-semibold">
                          <span className="text-[var(--accent)] break-words">
                            {b.bug_id} · {b.module_name}
                          </span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span
                            className={
                              b.severity === 'Critical'
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : b.severity === 'Major'
                                ? 'text-amber-600 dark:text-amber-400 font-bold'
                                : b.severity === 'Minor'
                                ? 'text-sky-600 dark:text-sky-400'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {b.severity}
                          </span>
                          <span className="text-[var(--text-muted)]">/ {b.priority}</span>
                          {hasEvidence && (
                            <span className="sqa-subtle inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                              <Paperclip className="h-2.5 w-2.5" aria-hidden="true" />
                              {bn ? 'প্রমাণ' : 'Evidence'}
                            </span>
                          )}
                          {commentCount > 0 && (
                            <span className="sqa-subtle inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]">
                              <MessageSquare className="h-2.5 w-2.5" aria-hidden="true" />
                              {bnNumber(commentCount, language)}
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 break-words text-sm font-bold">{b.bug_title}</h4>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <select
                          aria-label={bn ? 'বাগের অবস্থা' : 'Bug status'}
                          value={b.status}
                          onChange={(e) => handleStatusChange(b.bug_id, e.target.value as BugStatus)}
                          className="sqa-input px-2 py-1 text-xs font-semibold"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setInspectingBugId(b.bug_id);
                            setInspectorTab('timeline');
                          }}
                          className="sqa-subtle inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold hover:text-[var(--accent)]"
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{bn ? 'বিস্তারিত' : 'Inspect'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingBug({ ...b })}
                          data-button-cms-key="btn-row-edit-bug"
                          aria-label={bn ? 'সম্পাদনা' : 'Edit bug'}
                          className="sqa-subtle rounded-lg p-1.5 text-xs hover:text-[var(--accent)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b.bug_id)}
                          data-button-cms-key="btn-row-delete-bug"
                          aria-label={bn ? 'মুছুন' : 'Delete bug'}
                          className="sqa-subtle rounded-lg p-1.5 text-xs text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 grid gap-2 text-xs text-[var(--text-muted)] sm:grid-cols-2">
                      <p className="min-w-0 break-words"><strong className="text-[var(--text-primary)]">{bn ? 'প্রত্যাশিত:' : 'Expected:'}</strong> {b.expected_result}</p>
                      <p className="min-w-0 break-words"><strong className="text-[var(--text-primary)]">{bn ? 'বাস্তব:' : 'Actual:'}</strong> {b.actual_result}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 10 Preloaded Test Cases Reference (Mobile Cards + Desktop Table) */}
      <div className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <h3 className="text-sm font-bold">
            {bn ? 'পূর্বনির্ধারিত ১০টি আদর্শ টেস্ট কেস (Reference Test Cases)' : '10 Preloaded Reference Test Cases'}
          </h3>
        </div>

        <div className="mt-3 grid gap-2 sm:hidden">
          {PRELOADED_TEST_CASES.map((tc) => (
            <div key={tc.id} className="sqa-surface rounded-xl p-3 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="font-bold text-[var(--accent)]">{tc.id}</span>
                <span className="text-[var(--text-muted)]">
                  {bn ? tc.typeBn : tc.typeEn} · {bn ? tc.priorityBn : tc.priorityEn}
                </span>
              </div>
              <p className="font-medium">{bn ? tc.bn : tc.en}</p>
            </div>
          ))}
        </div>

        <div className="sqa-scroll mt-3 hidden max-h-[340px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:block">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2.5 font-semibold">ID</th>
                <th className="px-3 py-2.5 font-semibold">{bn ? 'বিবরণ' : 'Scenario'}</th>
                <th className="px-3 py-2.5 font-semibold">{bn ? 'ধরন' : 'Type'}</th>
                <th className="px-3 py-2.5 font-semibold">{bn ? 'অগ্রাধিকার' : 'Priority'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {PRELOADED_TEST_CASES.map((tc) => (
                <tr key={tc.id} className="hover:bg-[var(--bg-subtle)]/60 transition-colors">
                  <td className="px-3 py-2.5 font-mono font-semibold text-[var(--accent)]">{tc.id}</td>
                  <td className="px-3 py-2.5 font-medium">{bn ? tc.bn : tc.en}</td>
                  <td className="px-3 py-2.5 text-[var(--text-muted)]">{bn ? tc.typeBn : tc.typeEn}</td>
                  <td className="px-3 py-2.5 font-semibold">{bn ? tc.priorityBn : tc.priorityEn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable QA Sign-Off Modal rendered at document.body for clean multi-page printing */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {signOffOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                data-print-backdrop="signoff"
                onClick={() => setSignOffOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  data-print-modal="signoff"
                  onClick={(e) => e.stopPropagation()}
                  className="sqa-surface max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-extrabold">
                        {bn ? 'QA রিলিজ সাইন-অফ সারাংশ রিপোর্ট' : 'QA Release Sign-Off Summary'}
                      </h3>
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        {new Date().toLocaleString()} · {isGuestMode ? 'Guest Sandbox' : 'Live Environment'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2" data-no-print="true">
                      <button
                        type="button"
                        onClick={handlePrintSignOff}
                        className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSignOffOpen(false)}
                        aria-label="Close"
                        className="sqa-subtle rounded-lg p-1.5"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 text-xs sm:grid-cols-3">
                    <div className="sqa-subtle space-y-2 rounded-xl border border-sky-500/25 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">{bn ? 'টেস্ট স্যুট পাস' : 'Suite Pass Rate'}</span>
                        <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                          {suiteStats.pass}/{suiteStats.run}
                        </span>
                      </div>
                      <p className="font-mono text-xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums">
                        {suiteStats.passRate}%
                      </p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {bn
                          ? `${bnNumber(suiteStats.passRate, language)}% · ${bnNumber(suiteStats.run, language)}টি চালানো হয়েছে · কভারেজ ${bnNumber(suiteStats.coveragePct, language)}% (${bnNumber(suiteStats.run, language)}/${bnNumber(suiteStats.total, language)})`
                          : `${suiteStats.passRate}% of ${suiteStats.run} executed · ${suiteStats.coveragePct}% coverage (${suiteStats.run} of ${suiteStats.total})`}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <motion.div
                          style={{ transformOrigin: 'left' }}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: Math.max(0, Math.min(1, suiteStats.passRate / 100)) }}
                          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full w-full rounded-full bg-sky-500"
                        />
                      </div>
                    </div>
                    <div className="sqa-subtle space-y-2 rounded-xl border border-amber-500/25 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">{bn ? 'মোট বাগ' : 'Total Defects'}</span>
                        <span className="font-mono text-[11px] font-bold text-rose-600 dark:text-rose-400">
                          {metrics.critical} Crit
                        </span>
                      </div>
                      <p className="font-mono text-xl font-extrabold tabular-nums">{metrics.total}</p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">
                        {metrics.critical} Critical · {metrics.major} Major · {Math.max(0, metrics.total - metrics.resolved)} Open
                      </p>
                    </div>
                    <div className="sqa-subtle space-y-2 rounded-xl border border-emerald-500/25 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">{bn ? 'সমাধানের হার' : 'Resolved Rate'}</span>
                        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          {metrics.resolved}/{metrics.total}
                        </span>
                      </div>
                      <p className="font-mono text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {metrics.rate}%
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <motion.div
                          style={{ transformOrigin: 'left' }}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: Math.max(0, Math.min(1, metrics.rate / 100)) }}
                          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full w-full rounded-full bg-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold text-[var(--text-muted)]">
                      {bn ? 'বাগ সামারি তালিকা' : 'Reported Defects'}
                    </h4>
                    <div className="space-y-1.5 text-xs">
                      {bugs.map((b) => {
                        const sevTone =
                          b.severity === 'Critical'
                            ? 'text-rose-600 dark:text-rose-400'
                            : b.severity === 'Major'
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-[var(--text-muted)]';
                        const statusTone =
                          b.status === 'Fixed' || b.status === 'Closed'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : b.status === 'In Progress'
                            ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                        return (
                          <div
                            key={b.bug_id}
                            className="sqa-subtle flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 rounded-lg px-3 py-2"
                          >
                            <span className="min-w-0 truncate font-medium">
                              <strong className="font-mono text-[var(--accent)]">{b.bug_id}</strong> · {b.bug_title}
                            </span>
                            <div className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
                              <span className={`font-bold ${sevTone}`}>{b.severity}</span>
                              <span className={`rounded-md border px-1.5 py-0.5 font-semibold ${statusTone}`}>
                                {b.status}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Edit Bug Modal (Escape & backdrop dismissible) */}
      <AnimatePresence>
        {editingBug && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setEditingBug(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveEdit}
              className="sqa-surface max-h-[92dvh] w-full max-w-lg overflow-y-auto space-y-3.5 rounded-2xl p-4 sm:p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="min-w-0 truncate text-base font-bold">
                  {bn ? 'বাগ প্রতিবেদন সম্পাদনা' : 'Edit Bug Report'} ·{' '}
                  <span className="font-mono text-xs text-[var(--accent)]">{editingBug.bug_id}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingBug(null)}
                  aria-label="Close"
                  className="shrink-0 rounded-lg p-1 text-[var(--text-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                required
                aria-label={bn ? 'বাগের শিরোনাম' : 'Edit bug title'}
                value={editingBug.bug_title}
                onChange={(e) => setEditingBug({ ...editingBug, bug_title: e.target.value })}
                className="sqa-input w-full min-w-0 px-3 py-2 text-sm"
              />
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  aria-label={bn ? 'তীব্রতা' : 'Edit severity'}
                  value={editingBug.severity}
                  onChange={(e) => setEditingBug({ ...editingBug, severity: e.target.value })}
                  className="sqa-input w-full min-w-0 px-2.5 py-2 text-xs"
                >
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  aria-label={bn ? 'অগ্রাধিকার' : 'Edit priority'}
                  value={editingBug.priority}
                  onChange={(e) => setEditingBug({ ...editingBug, priority: e.target.value })}
                  className="sqa-input w-full min-w-0 px-2.5 py-2 text-xs"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <select
                  aria-label={bn ? 'অবস্থা' : 'Edit status'}
                  value={editingBug.status}
                  onChange={(e) => setEditingBug({ ...editingBug, status: e.target.value })}
                  className="sqa-input w-full min-w-0 px-2.5 py-2 text-xs"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                aria-label={bn ? 'পুনরুৎপাদনের ধাপ' : 'Edit steps to reproduce'}
                value={editingBug.steps_to_reproduce}
                onChange={(e) => setEditingBug({ ...editingBug, steps_to_reproduce: e.target.value })}
                className="sqa-input w-full min-w-0 px-3 py-2 text-xs"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <textarea
                  rows={2}
                  aria-label={bn ? 'প্রত্যাশিত ফল' : 'Edit expected result'}
                  value={editingBug.expected_result}
                  onChange={(e) => setEditingBug({ ...editingBug, expected_result: e.target.value })}
                  className="sqa-input w-full min-w-0 px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  aria-label={bn ? 'বাস্তব ফল' : 'Edit actual result'}
                  value={editingBug.actual_result}
                  onChange={(e) => setEditingBug({ ...editingBug, actual_result: e.target.value })}
                  className="sqa-input w-full min-w-0 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBug(null)}
                  className="sqa-subtle rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" disabled={savingEdit} className="sqa-btn-primary rounded-lg px-4 py-2 text-xs font-bold">
                  {savingEdit ? (bn ? 'সংরক্ষণ হচ্ছে…' : 'Saving…') : bn ? 'হালনাগাদ করুন' : 'Save Changes'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bug Audit Timeline, Evidence & QA/Dev Collaboration Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {inspectedBug && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                onClick={() => setInspectingBugId(null)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="sqa-surface max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-bold text-[var(--accent)]">
                        {inspectedBug.bug_id} · {inspectedBug.module_name} · {inspectedBug.severity} / {inspectedBug.priority}
                      </p>
                      <h3 className="mt-1 break-words text-base sm:text-lg font-extrabold">
                        {inspectedBug.bug_title}
                      </h3>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyGitHubIssueMarkdown(inspectedBug)}
                        className="sqa-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                      >
                        {copiedGitHubMd ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedGitHubMd ? (bn ? 'কপি হয়েছে' : 'Copied') : 'GitHub MD'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadJiraJson(inspectedBug)}
                        className="sqa-subtle inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Jira JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectingBugId(null)}
                        aria-label="Close"
                        className="sqa-subtle rounded-lg p-1.5"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

              {/* Inspector Sub-Tabs */}
              <div className="sqa-subtle grid grid-cols-3 gap-1 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setInspectorTab('timeline')}
                  className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                    inspectorTab === 'timeline' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {inspectorTab === 'timeline' && (
                    <motion.span
                      layoutId="bug-inspector-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="sqa-btn-primary absolute inset-0 rounded-lg"
                    />
                  )}
                  <Clock className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 truncate">{bn ? 'টাইমলাইন' : 'Timeline'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('evidence')}
                  className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                    inspectorTab === 'evidence' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {inspectorTab === 'evidence' && (
                    <motion.span
                      layoutId="bug-inspector-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="sqa-btn-primary absolute inset-0 rounded-lg"
                    />
                  )}
                  <Paperclip className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 truncate">{bn ? 'প্রমাণ' : 'Evidence'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('comments')}
                  className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                    inspectorTab === 'comments' ? 'text-[var(--accent-on)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {inspectorTab === 'comments' && (
                    <motion.span
                      layoutId="bug-inspector-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="sqa-btn-primary absolute inset-0 rounded-lg"
                    />
                  )}
                  <MessageSquare className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 truncate">
                    {bn ? 'মন্তব্য' : 'Thread'} (
                    {bnNumber(bugCollabMap[inspectedBug.bug_id]?.comments?.length ?? 0, language)})
                  </span>
                </button>
              </div>

              {/* Tab 1: Audit Timeline */}
              {inspectorTab === 'timeline' && (
                <div className="space-y-2">
                  {(bugCollabMap[inspectedBug.bug_id]?.timeline?.length
                    ? bugCollabMap[inspectedBug.bug_id].timeline
                    : [
                        {
                          id: 'initial',
                          type: 'created' as const,
                          labelBn: `বাগ প্রতিবেদন তৈরি হয়েছে (অবস্থা: ${inspectedBug.status})`,
                          labelEn: `Bug report filed (Status: ${inspectedBug.status})`,
                          actor: actorLabel,
                          timestamp: inspectedBug.reported_at || new Date().toISOString(),
                        },
                      ]
                  ).map((ev) => (
                    <div key={ev.id} className="sqa-subtle flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <span className="mr-2 rounded bg-[var(--accent)]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--accent)]">
                          {ev.type}
                        </span>
                        <span className="font-semibold">{bn ? ev.labelBn : ev.labelEn}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                        {ev.actor} · {new Date(ev.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 2: Evidence Vault */}
              {inspectorTab === 'evidence' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sqa-btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold">
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'স্ক্রিনশট আপলোড' : 'Upload Screenshot'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleInspectScreenshotUpload(inspectedBug.bug_id, e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={!lastApiTrace}
                      onClick={() => {
                        if (!lastApiTrace) return;
                        attachBugEvidence(inspectedBug.bug_id, {
                          apiTrace: lastApiTrace,
                          attachedAt: new Date().toISOString(),
                        });
                        showToast(bn ? 'সর্বশেষ API ট্রেস সংযুক্ত হয়েছে।' : 'Latest API trace attached.');
                      }}
                      className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                    >
                      <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {lastApiTrace
                          ? bn ? 'সর্বশেষ API ট্রেস যুক্ত করুন' : `Attach ${lastApiTrace.method} ${lastApiTrace.status ?? 'ERR'}`
                          : bn ? 'API স্যান্ডবক্সে আগে কল করুন' : 'Run API Call First'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        attachBugEvidence(inspectedBug.bug_id, {
                          environmentSummary: buildEnvironmentSnapshot(),
                          attachedAt: new Date().toISOString(),
                        });
                        showToast(bn ? 'এনভায়রনমেন্ট স্ন্যাপশট সংযুক্ত হয়েছে।' : 'Environment snapshot attached.');
                      }}
                      className="sqa-subtle inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'Env স্ন্যাপশট যুক্ত করুন' : 'Attach Env Snapshot'}</span>
                    </button>
                  </div>

                  {bugCollabMap[inspectedBug.bug_id]?.evidence ? (
                    <div className="space-y-3 text-xs">
                      {bugCollabMap[inspectedBug.bug_id].evidence?.environmentSummary && (
                        <div className="sqa-subtle rounded-xl p-3">
                          <p className="font-bold text-[var(--text-muted)]">
                            {bn ? 'এনভায়রনমেন্ট স্ন্যাপশট' : 'Environment Snapshot'}
                          </p>
                          <p className="mt-1 break-words font-mono text-[11px]">
                            {bugCollabMap[inspectedBug.bug_id].evidence?.environmentSummary}
                          </p>
                        </div>
                      )}
                      {bugCollabMap[inspectedBug.bug_id].evidence?.apiTrace && (
                        <div className="sqa-subtle rounded-xl p-3">
                          <p className="font-bold text-[var(--text-muted)]">
                            {bn ? 'সংযুক্ত API ট্রেস' : 'Attached API Trace'}
                          </p>
                          <p className="mt-1 font-mono text-[11px] font-bold text-[var(--accent)]">
                            {bugCollabMap[inspectedBug.bug_id].evidence?.apiTrace?.method}{' '}
                            {bugCollabMap[inspectedBug.bug_id].evidence?.apiTrace?.endpoint} · HTTP{' '}
                            {bugCollabMap[inspectedBug.bug_id].evidence?.apiTrace?.status ?? 'ERR'} (
                            {bugCollabMap[inspectedBug.bug_id].evidence?.apiTrace?.latencyMs}ms)
                          </p>
                          <pre className="sqa-surface mt-2 max-h-44 overflow-auto rounded-lg p-2.5 font-mono text-[11px]">
                            {bugCollabMap[inspectedBug.bug_id].evidence?.apiTrace?.responsePreview}
                          </pre>
                        </div>
                      )}
                      {bugCollabMap[inspectedBug.bug_id].evidence?.screenshotDataUrl && (
                        <div className="sqa-subtle rounded-xl p-3">
                          <p className="mb-2 font-bold text-[var(--text-muted)]">
                            {bugCollabMap[inspectedBug.bug_id].evidence?.screenshotName || 'Screenshot'}
                          </p>
                          <img
                            src={bugCollabMap[inspectedBug.bug_id].evidence?.screenshotDataUrl}
                            alt="Bug screenshot evidence"
                            className="max-h-72 w-auto rounded-lg border border-[var(--border-subtle)] object-contain"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="sqa-subtle rounded-xl p-6 text-center text-xs text-[var(--text-muted)]">
                      {bn
                        ? 'এখনো কোনো স্ক্রিনশট, API ট্রেস বা Env স্ন্যাপশট যুক্ত করা হয়নি।'
                        : 'No screenshot, API trace, or environment snapshot attached yet.'}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: QA/Dev Comments */}
              {inspectorTab === 'comments' && (
                <div className="space-y-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentText.trim()) return;
                      addBugComment(inspectedBug.bug_id, {
                        author: actorLabel,
                        tag: commentTag,
                        text: commentText.trim(),
                      });
                      setCommentText('');
                      showToast(bn ? 'মন্তব্য যোগ করা হয়েছে।' : 'Comment posted to thread.');
                    }}
                    className="sqa-subtle flex flex-col sm:flex-row gap-2 rounded-xl p-3"
                  >
                    <select
                      aria-label="Comment tag"
                      value={commentTag}
                      onChange={(e) => setCommentTag(e.target.value as BugCommentTag)}
                      className="sqa-input h-9 sm:w-32 px-2 text-xs font-semibold"
                    >
                      {COMMENT_TAGS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={bn ? 'QA Retest বা Dev Fix নোট লিখুন…' : 'Write a QA Retest, Dev Fix, or Triage note…'}
                      className="sqa-input h-9 flex-1 min-w-0 px-3 text-xs"
                    />
                    <button
                      type="submit"
                      className="sqa-btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-lg px-3 text-xs font-bold"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{bn ? 'পোস্ট' : 'Post'}</span>
                    </button>
                  </form>

                  <div className="space-y-2">
                    {(bugCollabMap[inspectedBug.bug_id]?.comments ?? []).length === 0 ? (
                      <div className="sqa-subtle rounded-xl p-5 text-center text-xs text-[var(--text-muted)]">
                        {bn ? 'এই বাগে এখনো কোনো QA/Dev মন্তব্য নেই।' : 'No comments posted on this defect yet.'}
                      </div>
                    ) : (
                      (bugCollabMap[inspectedBug.bug_id]?.comments ?? []).map((c) => (
                        <div key={c.id} className="sqa-subtle rounded-xl p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-[var(--accent)]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent)]">
                                {c.tag}
                              </span>
                              <span className="font-bold">{c.author}</span>
                            </div>
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              {new Date(c.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1.5 break-words text-[var(--text-primary)]">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
