import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileCode2,
  Gauge,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Table2,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSqa } from '../../context/SqaContext';
import { bnNumber, copyToClipboard, createLocalId, formatMoney, getErrorMessage } from '../../lib/formatters';
import { saveGuestField } from '../../lib/guestStorage';
import {
  analyzeSqlQueryPlan,
  buildCsvFromRows,
  buildPostgresSqlDump,
  executeReadOnlySql,
  POSTGRES_SCHEMA_SPECS,
  runDatabaseIntegrityAudit,
  SQL_CHALLENGE_TASKS,
  SQL_PRESET_QUERIES,
  type IntegrityCheckItem,
  type SqlExplainPlan,
  type SqlRunOutcome,
} from '../../lib/sqlEngine';
import { supabase } from '../../lib/supabaseClient';
import { SqaEmptyState, SqaSkeletonRows } from '../ui/MotionPrimitives';
import type { SqaUser } from '../../types/sqa';

type DbSubView = 'records' | 'sql' | 'schema-audit';

export const DatabaseModule: React.FC = () => {
  const {
    language,
    isGuestMode,
    users,
    setUsers,
    orders,
    setOrders,
    bugs,
    loadingDb,
    dbStatusMessage,
    refreshDatabase,
    showToast,
    siteSettings,
    navigateToOrderForUser,
    logBugShortcut,
    markChallengeActivity,
    cmsText,
  } = useSqa();

  const bn = language === 'bn';
  const [subView, setSubView] = useState<DbSubView>('records');
  const [search, setSearch] = useState('');
  const [editingUser, setEditingUser] = useState<SqaUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editStatus, setEditStatus] = useState('User');
  const [busy, setBusy] = useState(false);

  // SQL Query Playground state
  const [sqlText, setSqlText] = useState(SQL_PRESET_QUERIES[0].sql);
  const [sqlOutcome, setSqlOutcome] = useState<SqlRunOutcome | null>(null);
  const [sqlPlan, setSqlPlan] = useState<SqlExplainPlan | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string>(SQL_CHALLENGE_TASKS[0].id);
  const [challengeFeedback, setChallengeFeedback] = useState<{
    passed: boolean;
    message: string;
  } | null>(null);
  const [solvedChallenges, setSolvedChallenges] = useState<string[]>([]);
  const [copiedIndexSql, setCopiedIndexSql] = useState(false);
  const [copiedEditorSql, setCopiedEditorSql] = useState(false);
  const [copiedRecordId, setCopiedRecordId] = useState<string | null>(null);

  const handleCopyRecordId = async (id: string) => {
    const ok = await copyToClipboard(id);
    if (ok) {
      setCopiedRecordId(id);
      window.setTimeout(() => setCopiedRecordId((prev) => (prev === id ? null : prev)), 1500);
    }
    showToast(
      ok
        ? bn ? `আইডি কপি হয়েছে: ${id}` : `Copied ID: ${id}`
        : bn ? 'কপি করা যায়নি।' : 'Copy failed.',
      ok ? 'success' : 'error'
    );
  };

  const getUserStatusBadge = (status?: string) => {
    const norm = (status || 'User').toLowerCase();
    if (norm === 'admin') return 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300';
    if (norm === 'qa') return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    if (norm === 'active') return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    return 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]';
  };

  const getOrderStatusBadge = (status?: string) => {
    switch (status) {
      case 'Delivered':
        return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
      case 'Shipped':
        return 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300';
      case 'Processing':
        return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
      case 'Cancelled':
        return 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300';
      default:
        return 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]';
    }
  };

  // Data Integrity Audit state
  const [auditItems, setAuditItems] = useState<IntegrityCheckItem[] | null>(null);

  useEffect(() => {
    if (!editingUser) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingUser(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingUser]);

  const dataset = useMemo(
    () => ({
      sqa_users: users,
      sqa_orders: orders,
      sqa_bug_reports: bugs,
    }),
    [users, orders, bugs]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.full_name, u.email, u.id].some((val) => String(val || '').toLowerCase().includes(q))
    );
  }, [users, search]);

  const userNameMap = useMemo(
    () => new Map(users.map((u) => [String(u.id), u.full_name])),
    [users]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      [o.order_id, o.user_id, o.product_name, o.order_status, userNameMap.get(String(o.user_id))]
        .some((val) => String(val || '').toLowerCase().includes(q))
    );
  }, [orders, search, userNameMap]);

  const triggerDownload = (content: string, mime: string, filename: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canExport = !(isGuestMode && !siteSettings.allow_guest_export);

  const handleGenerate50 = async () => {
    setBusy(true);
    const stamp = Date.now();
    const batch: SqaUser[] = Array.from({ length: 50 }, (_, idx) => ({
      id: createLocalId(),
      full_name: bn ? `পরীক্ষণ ব্যবহারকারী ${idx + 1}` : `Test User ${idx + 1}`,
      email: `sqa-load-${stamp}-${idx + 1}@example.test`,
      age: 18 + (idx % 43),
      status: 'Active',
      created_at: new Date().toISOString(),
    }));

    try {
      if (isGuestMode) {
        const next = [...batch, ...users];
        saveGuestField('users', next);
        setUsers(next);
      } else {
        const dbRows = batch.map((u, idx) => ({
          full_name: u.full_name,
          email: u.email,
          password: `AUTH_MANAGED_${stamp}_${idx + 1}`,
          age: u.age,
          status: u.status,
        }));
        const { error } = await supabase.from('sqa_users').insert(dbRows);
        if (error) throw error;
      }
      showToast(
        bn
          ? '৫০টি পরীক্ষণ ব্যবহারকারী সফলভাবে তৈরি হয়েছে।'
          : '50 test users were created successfully.'
      );
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Bulk insert failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCleanupDummy = async () => {
    setBusy(true);
    try {
      if (isGuestMode) {
        const dummyIds = new Set(
          users
            .filter((u) => String(u.email || '').toLowerCase().endsWith('@example.test'))
            .map((u) => String(u.id))
        );
        const nextUsers = users.filter((u) => !dummyIds.has(String(u.id)));
        const nextOrders = orders.filter((o) => !dummyIds.has(String(o.user_id)));
        saveGuestField('users', nextUsers);
        saveGuestField('orders', nextOrders);
        setUsers(nextUsers);
        setOrders(nextOrders);
      } else {
        const { data: dummyRows } = await supabase
          .from('sqa_users')
          .select('id')
          .ilike('email', '%@example.test');
        const dummyIds = (dummyRows ?? []).map((r: { id: string }) => r.id);
        if (dummyIds.length > 0) {
          await supabase.from('sqa_orders').delete().in('user_id', dummyIds);
        }
        const { error } = await supabase
          .from('sqa_users')
          .delete()
          .ilike('email', '%@example.test');
        if (error) throw error;
      }
      showToast(bn ? 'ডামি পরীক্ষণ ব্যবহারকারী ও তাদের অর্ডার মুছে ফেলা হয়েছে।' : 'Dummy test users and linked orders deleted.');
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Cleanup failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      if (isGuestMode) {
        const nextUsers = users.filter((u) => String(u.id) !== id);
        const removedOrders = orders.filter((o) => String(o.user_id) === id).length;
        const nextOrders = orders.filter((o) => String(o.user_id) !== id);
        saveGuestField('users', nextUsers);
        saveGuestField('orders', nextOrders);
        setUsers(nextUsers);
        setOrders(nextOrders);
        showToast(
          removedOrders > 0
            ? bn
              ? `ব্যবহারকারী এবং সংশ্লিষ্ট ${bnNumber(removedOrders, language)}টি অর্ডার মুছে ফেলা হয়েছে।`
              : `User and ${removedOrders} linked order(s) deleted.`
            : bn
            ? 'ব্যবহারকারী মুছে ফেলা হয়েছে।'
            : 'User deleted.'
        );
      } else {
        const { error } = await supabase.from('sqa_users').delete().eq('id', id);
        if (error) {
          if (error.code === '23503') {
            throw new Error(
              bn
                ? 'এই ব্যবহারকারীর অর্ডার রয়েছে—আগে সংশ্লিষ্ট অর্ডার মুছুন।'
                : 'Cannot delete user with existing orders—delete their orders first.'
            );
          }
          throw error;
        }
        showToast(bn ? 'ব্যবহারকারী মুছে ফেলা হয়েছে।' : 'User deleted.');
      }
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Delete failed'), 'error');
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const trimmedName = editName.trim();
    const numericAge = Number(editAge);
    if (trimmedName.length < 2) {
      showToast(bn ? 'নাম কমপক্ষে ২ অক্ষরের হতে হবে।' : 'Name must be at least 2 characters.', 'error');
      return;
    }
    if (!Number.isInteger(numericAge) || numericAge < 18 || numericAge > 60) {
      showToast(bn ? 'বয়স ১৮ থেকে ৬০-এর মধ্যে দিন।' : 'Age must be a whole number from 18 to 60.', 'error');
      return;
    }
    const changes = {
      full_name: trimmedName,
      age: numericAge,
      status: editStatus,
    };
    try {
      if (isGuestMode) {
        const next = users.map((u) =>
          String(u.id) === String(editingUser.id) ? { ...u, ...changes } : u
        );
        saveGuestField('users', next);
        setUsers(next);
      } else {
        const { error } = await supabase
          .from('sqa_users')
          .update(changes)
          .eq('id', editingUser.id);
        if (error) throw error;
      }
      setEditingUser(null);
      showToast(bn ? 'ব্যবহারকারীর তথ্য হালনাগাদ হয়েছে।' : 'User updated.');
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Update failed'), 'error');
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: string) => {
    try {
      if (isGuestMode) {
        const next = orders.map((o) =>
          String(o.order_id) === orderId ? { ...o, order_status: nextStatus } : o
        );
        saveGuestField('orders', next);
        setOrders(next);
      } else {
        const { error } = await supabase
          .from('sqa_orders')
          .update({ order_status: nextStatus })
          .eq('order_id', orderId);
        if (error) throw error;
      }
      showToast(bn ? 'অর্ডারের অবস্থা হালনাগাদ হয়েছে।' : 'Order status updated.');
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Order update failed'), 'error');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      if (isGuestMode) {
        const next = orders.filter((o) => String(o.order_id) !== orderId);
        saveGuestField('orders', next);
        setOrders(next);
      } else {
        const { error } = await supabase.from('sqa_orders').delete().eq('order_id', orderId);
        if (error) throw error;
      }
      showToast(bn ? 'অর্ডার মুছে ফেলা হয়েছে।' : 'Order deleted.');
      await refreshDatabase();
    } catch (error) {
      showToast(getErrorMessage(error, 'Delete failed'), 'error');
    }
  };

  const handleExportSnapshotJson = () => {
    if (!canExport) {
      showToast(bn ? 'গেস্ট মোডে এক্সপোর্ট অ্যাডমিন দ্বারা বন্ধ আছে।' : 'Export disabled in Guest Mode.', 'error');
      return;
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: isGuestMode ? 'guest' : 'live',
      users,
      orders,
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      'application/json',
      `sqa-database-snapshot-${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast(bn ? 'ডেটাবেস স্ন্যাপশট JSON ডাউনলোড হয়েছে।' : 'Database JSON exported.');
  };

  const handleExportCsv = () => {
    if (!canExport) {
      showToast(bn ? 'গেস্ট মোডে এক্সপোর্ট অ্যাডমিন দ্বারা বন্ধ আছে।' : 'Export disabled in Guest Mode.', 'error');
      return;
    }
    const dateStamp = new Date().toISOString().slice(0, 10);
    const userCsv = buildCsvFromRows(
      ['id', 'full_name', 'email', 'age', 'status', 'created_at'],
      users as unknown as Array<Record<string, unknown>>
    );
    triggerDownload(userCsv, 'text/csv;charset=utf-8;', `sqa-users-${dateStamp}.csv`);
    showToast(bn ? 'sqa_users ডেটা CSV হিসেবে ডাউনলোড হয়েছে।' : 'sqa_users exported as CSV.');
  };

  const handleExportSqlDump = () => {
    if (!canExport) {
      showToast(bn ? 'গেস্ট মোডে এক্সপোর্ট অ্যাডমিন দ্বারা বন্ধ আছে।' : 'Export disabled in Guest Mode.', 'error');
      return;
    }
    const sqlDump = buildPostgresSqlDump(users, orders);
    triggerDownload(
      sqlDump,
      'application/sql;charset=utf-8;',
      `sqa-postgres-export-${new Date().toISOString().slice(0, 10)}.sql`
    );
    showToast(bn ? 'PostgreSQL .sql INSERT ডাম্প ডাউনলোড হয়েছে।' : 'PostgreSQL .sql dump exported.');
  };

  const runSqlQuery = (customSql?: string, verifyChallenge = false) => {
    const queryToRun = customSql ?? sqlText;
    const outcome = executeReadOnlySql(queryToRun, dataset);
    setSqlOutcome(outcome);
    setSqlPlan(outcome.ok ? analyzeSqlQueryPlan(queryToRun, dataset) : null);
    if (outcome.ok) {
      markChallengeActivity('testedSqlLab');
      if (verifyChallenge) {
        const challengeTask = SQL_CHALLENGE_TASKS.find((c) => c.id === activeChallengeId);
        if (challengeTask) {
          const check = challengeTask.validate(outcome, dataset);
          setChallengeFeedback({
            passed: check.passed,
            message: bn ? check.feedbackBn : check.feedbackEn,
          });
          if (check.passed) {
            setSolvedChallenges((prev) =>
              prev.includes(activeChallengeId) ? prev : [...prev, activeChallengeId]
            );
          }
          showToast(bn ? check.feedbackBn : check.feedbackEn, check.passed ? 'success' : 'info');
        }
      } else {
        setChallengeFeedback(null);
      }
    } else if (verifyChallenge) {
      setChallengeFeedback({
        passed: false,
        message: bn ? outcome.errorBn : outcome.errorEn,
      });
    }
  };

  const runSqlExplainOnly = () => {
    const plan = analyzeSqlQueryPlan(sqlText, dataset);
    setSqlPlan(plan);
    showToast(
      bn
        ? `EXPLAIN ANALYZE সম্পন্ন · মোট আনুমানিক কস্ট: ${plan.totalCost}`
        : `EXPLAIN ANALYZE generated · Estimated cost: ${plan.totalCost}`
    );
  };

  const handleExportSqlResultCsv = () => {
    if (!sqlOutcome || !sqlOutcome.ok) return;
    const csv = buildCsvFromRows(sqlOutcome.columns, sqlOutcome.rows);
    triggerDownload(
      csv,
      'text/csv;charset=utf-8;',
      `sqa-sql-query-result-${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(bn ? 'কুয়েরি ফলাফল CSV ডাউনলোড হয়েছে।' : 'Query result CSV downloaded.');
  };

  const handleRunIntegrityAudit = () => {
    const results = runDatabaseIntegrityAudit(dataset);
    setAuditItems(results);
    markChallengeActivity('testedSqlLab');
    const failures = results.filter((item) => !item.passed).length;
    showToast(
      failures === 0
        ? bn ? 'ডেটাবেস Integrity অডিটে কোনো অসংগতি পাওয়া যায়নি।' : 'Database integrity audit passed with 0 anomalies.'
        : bn
        ? `অডিটে ${bnNumber(failures, language)}টি কনস্ট্রেইন্ট অসংগতি পাওয়া গেছে।`
        : `Audit found ${failures} constraint anomaly/anomalies.`,
      failures === 0 ? 'success' : 'info'
    );
  };

  const activeChallenge = SQL_CHALLENGE_TASKS.find((c) => c.id === activeChallengeId) || SQL_CHALLENGE_TASKS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p data-cms-key="cms-db-kicker" className="text-xs font-semibold text-[var(--accent)]">
            {cmsText(
              'cms-db-kicker',
              'PostgreSQL · SQL কুয়েরি ল্যাব · স্কিমা ও Integrity অডিট',
              'PostgreSQL · SQL Query Lab · Schema & Integrity Audit'
            )}
          </p>
          <h2 data-cms-key="cms-db-title" className="mt-1 text-xl sm:text-2xl font-bold">
            {cmsText('cms-db-title', 'ডেটাবেস ও SQL টেস্টিং ল্যাব', 'Database & SQL Testing Lab')}
          </h2>
          <p data-cms-key="cms-db-desc" className="mt-1 text-sm text-[var(--text-muted)]">
            {cmsText(
              'cms-db-desc',
              'লাইভ রেকর্ড CRUD, ইন্টার‍্যাক্টিভ SQL SELECT/JOIN কুয়েরি রানার, স্কিমা কনস্ট্রেইন্ট এবং Data Integrity অডিট পরিচালনা করুন।',
              'Manage live CRUD records, run interactive SQL SELECT/JOIN queries, inspect schema constraints, and audit data integrity.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportSnapshotJson}
            className="sqa-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'JSON স্ন্যাপশট' : 'Export JSON'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="sqa-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Table2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? 'CSV এক্সপোর্ট' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportSqlDump}
            className="sqa-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <FileCode2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{bn ? '.SQL ডাম্প' : 'Export .SQL'}</span>
          </button>
        </div>
      </div>

      {/* Internal Segmented Mode Switcher with Sliding Active Indicator */}
      <div
        role="tablist"
        aria-label={bn ? 'ডেটাবেস ও SQL বিভাগ' : 'Database & SQL Views'}
        className="flex w-full max-w-full flex-wrap gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 sm:inline-flex sm:w-auto"
      >
        {(
          [
            { key: 'records', icon: Database, bnLabel: 'রেকর্ড ও CRUD', enLabel: 'Records & CRUD' },
            { key: 'sql', icon: Terminal, bnLabel: 'SQL কুয়েরি প্লেগ্রাউন্ড', enLabel: 'SQL Query Playground' },
            { key: 'schema-audit', icon: ShieldCheck, bnLabel: 'স্কিমা ও Integrity অডিট', enLabel: 'Schema & Integrity Audit' },
          ] as const
        ).map((tabItem) => {
          const Icon = tabItem.icon;
          const active = subView === tabItem.key;
          return (
            <button
              key={tabItem.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubView(tabItem.key)}
              className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-left text-xs font-semibold transition-colors whitespace-normal sm:whitespace-nowrap shrink-0 ${
                active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="db-subview-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="sqa-surface absolute inset-0 rounded-lg"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="relative z-10">{bn ? tabItem.bnLabel : tabItem.enLabel}</span>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: Live Records & CRUD */}
      {subView === 'records' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="relative w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={bn ? 'নাম, ইমেইল বা আইডি খুঁজুন' : 'Search name, email, or ID'}
                className="sqa-input h-10 w-full pl-9 pr-9 text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label={bn ? 'সার্চ মুছুন' : 'Clear search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={loadingDb}
              onClick={refreshDatabase}
              data-button-cms-key="btn-refresh-data"
              className="sqa-subtle inline-flex min-h-10 h-auto w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-center text-xs font-semibold whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loadingDb ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{bn ? 'তথ্য নবায়ন' : 'Refresh Data'}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleGenerate50}
              data-button-cms-key="btn-bulk-users"
              className="sqa-btn-primary inline-flex min-h-10 h-auto w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-center text-xs font-bold disabled:opacity-60 whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{bn ? '৫০টি পরীক্ষণ ব্যবহারকারী তৈরি করুন' : 'Generate 50 Test Users'}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleCleanupDummy}
              data-button-cms-key="btn-cleanup-dummy-users"
              className="sqa-subtle inline-flex min-h-10 h-auto w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-center text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-normal sm:whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{bn ? 'ডামি ইউজার মুছুন (@example.test)' : 'Delete Dummy Users (@example.test)'}</span>
            </button>
          </div>

          {dbStatusMessage && (
            <p aria-live="polite" className="text-xs text-[var(--text-muted)]">
              {dbStatusMessage}
            </p>
          )}

          <div className="grid gap-5 @xl:grid-cols-[repeat(2,minmax(0,1fr))]">
            {/* Users (Mobile Stacked Cards + Desktop High-Density Table) */}
            <div className="sqa-surface min-w-0 w-full overflow-hidden rounded-xl">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
                <h3 className="text-sm font-bold">
                  {bn ? 'ব্যবহারকারী (sqa_users)' : 'Users (sqa_users)'}
                </h3>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {bnNumber(filteredUsers.length, language)}
                </span>
              </div>

              {loadingDb ? (
                <SqaSkeletonRows count={4} />
              ) : filteredUsers.length === 0 ? (
                <div className="p-3">
                  <SqaEmptyState
                    title={bn ? 'কোনো ব্যবহারকারী মেলেনি' : 'No matching users'}
                    description={
                      search
                        ? bn
                          ? 'আপনার সার্চ ফিল্টারের সাথে কোনো ব্যবহারকারী মেলেনি।'
                          : 'No user records matched your current search query.'
                        : bn
                        ? 'তালিকায় কোনো ব্যবহারকারী নেই। ৫০টি নমুনা তৈরি করতে পারেন।'
                        : 'No users yet. Generate 50 test users or register in Module 01.'
                    }
                    actionLabel={search ? (bn ? 'সার্চ মুছুন' : 'Clear Search') : undefined}
                    onAction={search ? () => setSearch('') : undefined}
                  />
                </div>
              ) : (
                <>
                  {/* Mobile Adaptive Cards (< 640px) */}
                  <div className="max-h-96 space-y-2.5 overflow-y-auto p-3 sm:hidden">
                    {filteredUsers.map((u) => {
                      const idStr = String(u.id);
                      const isCopied = copiedRecordId === idStr;
                      return (
                        <div key={u.id} className="sqa-subtle space-y-2.5 rounded-xl p-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate font-bold text-[var(--text-primary)]">{u.full_name}</p>
                                <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getUserStatusBadge(u.status)}`}>
                                  {u.status || 'User'}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-[var(--text-muted)]">{u.email}</p>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                              {bn ? 'বয়স' : 'Age'} {bnNumber(u.age, language)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleCopyRecordId(idStr)}
                              className="sqa-surface inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] font-semibold text-[var(--text-muted)]"
                            >
                              {isCopied ? (
                                <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{isCopied ? (bn ? 'কপি' : 'Copied') : 'ID'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigateToOrderForUser(idStr)}
                              className="sqa-surface inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)]"
                            >
                              <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                              <span>{bn ? 'অর্ডার' : 'Order'}</span>
                            </button>
                            <button
                              type="button"
                              data-button-cms-key="btn-row-edit-user"
                              onClick={() => {
                                setEditingUser(u);
                                setEditName(u.full_name || '');
                                setEditAge(String(u.age ?? ''));
                                setEditStatus(u.status || 'User');
                              }}
                              className="sqa-surface min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                            >
                              {bn ? 'সম্পাদনা' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              data-button-cms-key="btn-row-delete-user"
                              onClick={() => handleDeleteUser(idStr)}
                              className="min-h-[34px] rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                            >
                              {bn ? 'মুছুন' : 'Delete'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tablet & Desktop Table (sm+) */}
                  <div className="sqa-scroll hidden max-h-96 overflow-auto sm:block">
                    <table className="w-full min-w-[490px] text-left text-xs">
                      <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                        <tr>
                          <th className="p-3">{bn ? 'নাম / ইমেইল' : 'Name / Email'}</th>
                          <th className="p-3">{bn ? 'অবস্থা' : 'Role'}</th>
                          <th className="p-3">{bn ? 'বয়স' : 'Age'}</th>
                          <th className="p-3">{bn ? 'আইডি' : 'ID'}</th>
                          <th className="p-3">{bn ? 'কাজ' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {filteredUsers.map((u) => {
                          const idStr = String(u.id);
                          const isCopied = copiedRecordId === idStr;
                          return (
                            <tr key={u.id} className="hover:bg-[var(--bg-subtle)]/55 transition-colors">
                              <td className="p-3">
                                <div className="font-semibold">{u.full_name}</div>
                                <div className="text-[var(--text-muted)]">{u.email}</div>
                              </td>
                              <td className="p-3">
                                <span className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getUserStatusBadge(u.status)}`}>
                                  {u.status || 'User'}
                                </span>
                              </td>
                              <td className="p-3 font-mono tabular-nums">{bnNumber(u.age, language)}</td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() => handleCopyRecordId(idStr)}
                                  title={idStr}
                                  className="sqa-subtle inline-flex max-w-24 items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--accent)]"
                                >
                                  {isCopied ? (
                                    <Check className="h-3 w-3 shrink-0 text-emerald-500" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  )}
                                  <span className="truncate">{idStr}</span>
                                </button>
                              </td>
                              <td className="p-3">
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => navigateToOrderForUser(idStr)}
                                    title={bn ? 'এই ব্যবহারকারীর নামে অর্ডার করুন' : 'Create order for user'}
                                    className="sqa-subtle inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[var(--accent)]"
                                  >
                                    <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                                    <span>{bn ? 'অর্ডার' : 'Order'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    data-button-cms-key="btn-row-edit-user"
                                    onClick={() => {
                                      setEditingUser(u);
                                      setEditName(u.full_name || '');
                                      setEditAge(String(u.age ?? ''));
                                      setEditStatus(u.status || 'User');
                                    }}
                                    className="sqa-subtle rounded-md px-2 py-1 text-[11px] font-semibold"
                                  >
                                    {bn ? 'সম্পাদনা' : 'Edit'}
                                  </button>
                                  <button
                                    type="button"
                                    data-button-cms-key="btn-row-delete-user"
                                    onClick={() => handleDeleteUser(idStr)}
                                    className="rounded-md border border-rose-500/30 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                                  >
                                    {bn ? 'মুছুন' : 'Delete'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Orders (Mobile Stacked Cards + Desktop High-Density Table) */}
            <div className="sqa-surface min-w-0 w-full overflow-hidden rounded-xl">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
                <h3 className="text-sm font-bold">
                  {bn ? 'অর্ডার ও ব্যবহারকারী (sqa_orders)' : 'Orders & Users (sqa_orders)'}
                </h3>
                <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                  {bnNumber(filteredOrders.length, language)}
                </span>
              </div>

              {loadingDb ? (
                <SqaSkeletonRows count={4} />
              ) : filteredOrders.length === 0 ? (
                <div className="p-3">
                  <SqaEmptyState
                    title={bn ? 'কোনো অর্ডার পাওয়া যায়নি' : 'No matching orders'}
                    description={
                      search
                        ? bn
                          ? 'এই সার্চ টেক্সটের সাথে কোনো অর্ডার মেলেনি।'
                          : 'No orders matched your current search filter.'
                        : bn
                        ? 'এখনো কোনো অর্ডার নেই। অর্ডার মডিউল থেকে তৈরি করুন।'
                        : 'No orders recorded yet.'
                    }
                    actionLabel={search ? (bn ? 'সার্চ মুছুন' : 'Clear Search') : undefined}
                    onAction={search ? () => setSearch('') : undefined}
                  />
                </div>
              ) : (
                <>
                  {/* Mobile Adaptive Cards (< 640px) */}
                  <div className="max-h-96 space-y-2.5 overflow-y-auto p-3 sm:hidden">
                    {filteredOrders.map((o) => {
                      const oid = String(o.order_id);
                      const isCopied = copiedRecordId === oid;
                      return (
                        <div key={o.order_id} className="sqa-subtle space-y-2.5 rounded-xl p-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate font-bold text-[var(--text-primary)]">{o.product_name}</p>
                                <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getOrderStatusBadge(o.order_status)}`}>
                                  {o.order_status}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-[var(--text-muted)]">
                                {userNameMap.get(String(o.user_id)) || String(o.user_id).slice(0, 12)}
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] font-bold text-[var(--accent)] tabular-nums">
                              {bnNumber(o.quantity, language)} × {formatMoney(o.total_price, language)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleCopyRecordId(oid)}
                              className="sqa-surface inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 font-mono text-[10px] font-semibold text-[var(--text-muted)]"
                            >
                              {isCopied ? (
                                <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{isCopied ? (bn ? 'কপি' : 'Copied') : 'ID'}</span>
                            </button>
                            <select
                              aria-label={bn ? 'অর্ডারের অবস্থা' : 'Order status'}
                              value={o.order_status}
                              onChange={(e) => handleOrderStatusChange(o.order_id, e.target.value)}
                              className="sqa-input h-9 min-w-0 flex-1 px-2.5 text-xs font-medium"
                            >
                              <option value="Pending">{bn ? 'অপেক্ষমাণ (Pending)' : 'Pending'}</option>
                              <option value="Processing">{bn ? 'প্রক্রিয়াধীন (Processing)' : 'Processing'}</option>
                              <option value="Shipped">{bn ? 'পাঠানো হয়েছে (Shipped)' : 'Shipped'}</option>
                              <option value="Delivered">{bn ? 'পৌঁছেছে (Delivered)' : 'Delivered'}</option>
                              <option value="Cancelled">{bn ? 'বাতিল (Cancelled)' : 'Cancelled'}</option>
                            </select>
                            <button
                              type="button"
                              data-button-cms-key="btn-row-delete-order"
                              onClick={() => handleDeleteOrder(oid)}
                              className="min-h-[36px] shrink-0 rounded-lg border border-rose-500/30 px-3 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                            >
                              {bn ? 'মুছুন' : 'Delete'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tablet & Desktop Table (sm+) */}
                  <div className="sqa-scroll hidden max-h-96 overflow-auto sm:block">
                    <table className="w-full min-w-[490px] text-left text-xs">
                      <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                        <tr>
                          <th className="p-3">{bn ? 'পণ্য' : 'Product'}</th>
                          <th className="p-3">{bn ? 'পরিমাণ / মোট' : 'Qty / Total'}</th>
                          <th className="p-3">{bn ? 'ব্যবহারকারী' : 'User'}</th>
                          <th className="p-3">{bn ? 'অবস্থা' : 'Status'}</th>
                          <th className="p-3">{bn ? 'কাজ' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {filteredOrders.map((o) => {
                          const oid = String(o.order_id);
                          const isCopied = copiedRecordId === oid;
                          return (
                            <tr key={o.order_id} className="hover:bg-[var(--bg-subtle)]/55 transition-colors">
                              <td className="p-3">
                                <div className="font-medium">{o.product_name}</div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyRecordId(oid)}
                                  title={oid}
                                  className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--accent)]"
                                >
                                  {isCopied ? (
                                    <Check className="h-2.5 w-2.5 text-emerald-500" aria-hidden="true" />
                                  ) : (
                                    <Copy className="h-2.5 w-2.5" aria-hidden="true" />
                                  )}
                                  <span className="max-w-20 truncate">{oid}</span>
                                </button>
                              </td>
                              <td className="p-3 font-mono tabular-nums">
                                {bnNumber(o.quantity, language)} / {formatMoney(o.total_price, language)}
                              </td>
                              <td className="p-3 text-[var(--text-muted)]">
                                {userNameMap.get(String(o.user_id)) || String(o.user_id).slice(0, 10)}
                              </td>
                              <td className="p-3">
                                <div className="space-y-1">
                                  <span className={`inline-block rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getOrderStatusBadge(o.order_status)}`}>
                                    {o.order_status}
                                  </span>
                                  <select
                                    aria-label={bn ? 'অর্ডারের অবস্থা' : 'Order status'}
                                    value={o.order_status}
                                    onChange={(e) => handleOrderStatusChange(o.order_id, e.target.value)}
                                    className="sqa-input block h-8 min-w-[120px] px-2 py-1 text-[11px]"
                                  >
                                    <option value="Pending">{bn ? 'অপেক্ষমাণ (Pending)' : 'Pending'}</option>
                                    <option value="Processing">{bn ? 'প্রক্রিয়াধীন (Processing)' : 'Processing'}</option>
                                    <option value="Shipped">{bn ? 'পাঠানো হয়েছে (Shipped)' : 'Shipped'}</option>
                                    <option value="Delivered">{bn ? 'পৌঁছেছে (Delivered)' : 'Delivered'}</option>
                                    <option value="Cancelled">{bn ? 'বাতিল (Cancelled)' : 'Cancelled'}</option>
                                  </select>
                                </div>
                              </td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  data-button-cms-key="btn-row-delete-order"
                                  onClick={() => handleDeleteOrder(oid)}
                                  className="rounded-md border border-rose-500/30 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                                >
                                  {bn ? 'মুছুন' : 'Delete'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: Interactive SQL Query Playground & Challenges */}
      {subView === 'sql' && (
        <div className="space-y-5">
          {/* Practice Challenges Bar */}
          <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold">
                    {bn ? 'SQL QA অনুশীলন চ্যালেঞ্জ' : 'SQL QA Practice Challenges'}
                  </h3>
                  <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {bnNumber(solvedChallenges.length, language)}/{bnNumber(SQL_CHALLENGE_TASKS.length, language)}{' '}
                    {bn ? 'সমাধান' : 'Solved'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {bn ? activeChallenge.titleBn : activeChallenge.titleEn}
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
                  {SQL_CHALLENGE_TASKS.map((ch, idx) => {
                    const isActive = activeChallengeId === ch.id;
                    const isSolved = solvedChallenges.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          setActiveChallengeId(ch.id);
                          setChallengeFeedback(null);
                        }}
                        className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? 'text-white'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="sql-challenge-pill"
                            transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                            className="sqa-btn-primary absolute inset-0 rounded-lg"
                            aria-hidden="true"
                          />
                        )}
                        {isSolved && (
                          <CheckCircle2
                            className={`relative z-10 h-3.5 w-3.5 ${
                              isActive ? 'text-emerald-200' : 'text-emerald-500'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">
                          {bn ? `চ্যালেঞ্জ ${bnNumber(idx + 1, language)}` : `Challenge ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <motion.div
                    style={{ transformOrigin: 'left' }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: solvedChallenges.length / Math.max(1, SQL_CHALLENGE_TASKS.length) }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full rounded-full bg-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {bn ? activeChallenge.hintBn : activeChallenge.hintEn}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSqlText(activeChallenge.starterSql);
                    setChallengeFeedback(null);
                  }}
                  className="sqa-surface rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {bn ? 'স্টার্টার লোড' : 'Load Starter'}
                </button>
                <button
                  type="button"
                  onClick={() => runSqlQuery(undefined, true)}
                  className="sqa-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bn ? 'রান ও উত্তর যাচাই' : 'Run & Verify Challenge'}</span>
                </button>
              </div>
            </div>

            {challengeFeedback && (
              <div
                aria-live="polite"
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  challengeFeedback.passed
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                {challengeFeedback.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{challengeFeedback.message}</span>
              </div>
            )}
          </section>

          {/* Desktop Split-Pane SQL IDE (Left: Presets & Editor · Right: Live Results & EXPLAIN) */}
          <div className="grid items-start gap-5 @2xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
            {/* Left Pane: Presets & SQL Editor */}
            <section className="sqa-surface min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold">
                    {bn ? 'লাইভ রিড-অনলি SQL কুয়েরি এডিটর' : 'Live Read-Only SQL Query Editor'}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {bn
                      ? 'টেবিল: sqa_users, sqa_orders, sqa_bug_reports · SELECT, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT সমর্থিত।'
                      : 'Tables: sqa_users, sqa_orders, sqa_bug_reports · Supports SELECT, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.'}
                  </p>
                </div>

                <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={runSqlExplainOnly}
                    className="sqa-subtle inline-flex min-h-9 h-auto items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-normal sm:whitespace-nowrap shrink-0"
                  >
                    <Gauge className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    <span>EXPLAIN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runSqlQuery()}
                    data-button-cms-key="btn-run-sql"
                    className="sqa-btn-primary inline-flex min-h-9 h-auto flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-normal sm:whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{bn ? 'SQL চালান (Ctrl+Enter)' : 'Run SQL (Ctrl+Enter)'}</span>
                  </button>
                </div>
              </div>

              {/* Preset Query Quick Buttons */}
              <div className="flex flex-wrap gap-2">
                {SQL_PRESET_QUERIES.map((preset) => {
                  const clauseTag = /\bJOIN\b/i.test(preset.sql)
                    ? 'JOIN'
                    : /\bGROUP\s+BY\b/i.test(preset.sql)
                    ? 'GROUP BY'
                    : /\bWHERE\b/i.test(preset.sql)
                    ? 'WHERE'
                    : 'SELECT';
                  const isCurrentSql = sqlText.trim() === preset.sql.trim();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSqlText(preset.sql);
                        runSqlQuery(preset.sql);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        isCurrentSql
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'sqa-subtle hover:border-[var(--accent)]'
                      }`}
                    >
                      <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--accent)]">
                        {clauseTag}
                      </span>
                      <span>{bn ? preset.labelBn : preset.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] font-mono text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                    </span>
                    <Terminal className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span className="font-semibold text-slate-100">query-sandbox.sql</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyToClipboard(sqlText);
                        if (ok) {
                          setCopiedEditorSql(true);
                          window.setTimeout(() => setCopiedEditorSql(false), 1800);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400"
                    >
                      {copiedEditorSql ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                          <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>{bn ? 'SQL কপি' : 'Copy SQL'}</span>
                        </>
                      )}
                    </button>
                    {sqlText.trim() && (
                      <button
                        type="button"
                        onClick={() => setSqlText('')}
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-rose-400 hover:text-rose-200"
                      >
                        {bn ? 'পরিষ্কার' : 'Clear'}
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  aria-label={bn ? 'SQL কুয়েরি এডিটর' : 'SQL Query Editor'}
                  value={sqlText}
                  onChange={(e) => setSqlText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      runSqlQuery();
                    }
                  }}
                  rows={7}
                  spellCheck={false}
                  className="sqa-scroll w-full resize-y bg-transparent p-3 font-mono text-xs leading-relaxed text-emerald-300 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </section>

            {/* Right Sticky Pane: Query Results & EXPLAIN ANALYZE */}
            <section className="sqa-surface min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4 @2xl:sticky @2xl:top-20">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                <h3 className="text-sm font-bold">
                  {bn ? 'কুয়েরি ফলাফল ও EXPLAIN আউটপুট' : 'Query Results & EXPLAIN Output'}
                </h3>
                {sqlOutcome && sqlOutcome.ok && sqlOutcome.rows.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportSqlResultCsv}
                    className="sqa-subtle inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                    <span>{bn ? 'ফলাফল CSV' : 'Result CSV'}</span>
                  </button>
                )}
              </div>

              {sqlOutcome && !sqlOutcome.ok && (
                <div
                  aria-live="polite"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{bn ? sqlOutcome.errorBn : sqlOutcome.errorEn}</span>
                </div>
              )}

              {sqlOutcome && sqlOutcome.ok ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] font-mono tabular-nums">
                    <span>
                      {bn
                        ? `মোট সারি: ${bnNumber(sqlOutcome.rows.length, language)}${sqlOutcome.truncated ? '+' : ''} · সময়: ${bnNumber(sqlOutcome.durationMs, language)} ms`
                        : `Rows returned: ${sqlOutcome.rows.length}${sqlOutcome.truncated ? '+' : ''} · Execution: ${sqlOutcome.durationMs} ms`}
                    </span>
                    <span>
                      {bn ? `কলাম: ${bnNumber(sqlOutcome.columns.length, language)}` : `Columns: ${sqlOutcome.columns.length}`}
                    </span>
                  </div>

                  <div className="sqa-scroll max-h-80 overflow-auto rounded-xl border border-[var(--border-subtle)]">
                    <table className="w-full min-w-[460px] text-left text-xs">
                      <thead className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono text-[11px] text-[var(--text-muted)]">
                        <tr>
                          {sqlOutcome.columns.map((col) => (
                            <th key={col} className="px-3 py-2.5 whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px] tabular-nums">
                        {sqlOutcome.rows.length === 0 ? (
                          <tr>
                            <td colSpan={Math.max(1, sqlOutcome.columns.length)} className="p-4 text-center font-sans text-[var(--text-muted)]">
                              {bn ? 'কুয়েরিতে কোনো সারি মেলেনি (0 rows)।' : 'Query executed cleanly and returned 0 rows.'}
                            </td>
                          </tr>
                        ) : (
                          sqlOutcome.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-[var(--bg-subtle)]/50">
                              {sqlOutcome.columns.map((col) => {
                                const val = row[col];
                                return (
                                  <td key={col} className="max-w-56 truncate px-3 py-2" title={val === null ? 'NULL' : String(val)}>
                                    {val === null || val === undefined ? (
                                      <span className="italic text-[var(--text-muted)]">NULL</span>
                                    ) : (
                                      String(val)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : !sqlOutcome ? (
                <div className="sqa-subtle rounded-xl p-6 text-center text-xs text-[var(--text-muted)]">
                  {bn ? 'বাম পাশ থেকে প্রিসেট বেছে নিন অথবা SQL লিখে রান করুন।' : 'Pick a preset on the left or write a SELECT query to inspect rows.'}
                </div>
              ) : null}

              {/* Query Execution Plan (EXPLAIN ANALYZE) & Index Advisor */}
              {sqlPlan && (
                <div className="sqa-subtle rounded-xl p-3.5 sm:p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <div className="flex items-center gap-2 font-bold">
                      <Gauge className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      <span>{bn ? 'SQL EXPLAIN ANALYZE ও ইনডেক্স পরামর্শ' : 'SQL EXPLAIN ANALYZE & Index Advisor'}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                      <span>Plan: <strong className="text-[var(--accent)]">{sqlPlan.scanType}</strong></span>
                      <span>Cost: <strong>{sqlPlan.totalCost}</strong></span>
                      <span>Scanned: <strong>{bnNumber(sqlPlan.rowsScanned, language)}</strong></span>
                      <span>Selectivity: <strong>{bnNumber(sqlPlan.selectivityPct, language)}%</strong></span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {sqlPlan.steps.map((st, sIdx) => (
                      <div key={sIdx} className="sqa-surface flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 font-mono text-[11px]">
                        <div className="min-w-0 flex-1">
                          <span className="font-bold text-[var(--accent)]">{'→ '.repeat(sIdx + 1)}{st.node}</span>{' '}
                          <span className="text-[var(--text-primary)]">on {st.target}</span>
                          <span className="ml-2 font-sans text-[var(--text-muted)]">({bn ? st.noteBn : st.noteEn})</span>
                        </div>
                        <span className="shrink-0 text-[var(--text-muted)] tabular-nums">
                          cost={st.cost} rows={st.rowsEstimated}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    {(bn ? sqlPlan.recommendationsBn : sqlPlan.recommendationsEn).map((rec, rIdx) => (
                      <p key={rIdx} className="text-[11px] text-[var(--text-muted)]">
                        • {rec}
                      </p>
                    ))}
                    {sqlPlan.suggestedIndexSql && (
                      <div className="mt-2 overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[10px] font-mono text-slate-300">
                          <span>suggested-index.sql</span>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyToClipboard(sqlPlan.suggestedIndexSql!);
                              if (ok) {
                                setCopiedIndexSql(true);
                                window.setTimeout(() => setCopiedIndexSql(false), 1800);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-sky-400"
                          >
                            {copiedIndexSql ? (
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
                        <pre className="overflow-x-auto p-2.5 font-mono text-[11px] text-emerald-300">
                          {sqlPlan.suggestedIndexSql}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* VIEW 3: Schema, PK/FK Constraints & Data Integrity Audit */}
      {subView === 'schema-audit' && (
        <div className="space-y-6">
          {/* One-Click Data Integrity Audit */}
          <section className="sqa-surface min-w-0 rounded-xl p-3.5 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold">
                  {bn ? 'এক-ক্লিক ডেটা Integrity ও Constraint অডিট' : 'One-Click Data Integrity & Constraint Audit'}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {bn
                    ? 'UNIQUE ইমেইল, Foreign Key Orphan অর্ডার, বয়স (১৮–৬০) এবং অর্ডার পরিমাণ (>০) সীমামান একসাথে পরীক্ষা করুন।'
                    : 'Audit UNIQUE emails, Foreign Key orphan orders, age (18–60), and positive order quantity constraints.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunIntegrityAudit}
                data-button-cms-key="btn-run-integrity-audit"
                className="sqa-btn-primary inline-flex min-h-9 h-auto w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-normal sm:whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{bn ? 'Integrity অডিট চালান' : 'Run Integrity Audit'}</span>
              </button>
            </div>

            {!auditItems ? (
              <p className="text-xs text-[var(--text-muted)]">
                {bn
                  ? 'বর্তমান ডেটাসেটে কোনো কনস্ট্রেইন্ট ভঙ্গ বা Orphan রেকর্ড আছে কি না তা দেখতে "Integrity অডিট চালান" বোতামে ক্লিক করুন।'
                  : 'Click "Run Integrity Audit" to scan the active dataset for constraint violations or orphan records.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {auditItems.map((item) => (
                  <div
                    key={item.id}
                    className="sqa-subtle flex flex-wrap items-start justify-between gap-3 rounded-xl p-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.passed ? (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>PASS</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>ANOMALY ({bnNumber(item.violationCount, language)})</span>
                          </span>
                        )}
                        <span className="font-bold">{bn ? item.titleBn : item.titleEn}</span>
                      </div>
                      <p className="text-[var(--text-muted)]">{bn ? item.detailBn : item.detailEn}</p>
                      <p className="font-mono text-[11px] text-[var(--accent)] break-all">{item.ruleSql}</p>
                    </div>

                    {!item.passed && (
                      <button
                        type="button"
                        onClick={() =>
                          logBugShortcut({
                            requirementId: 'REQ-03',
                            module: bn ? 'ডেটাবেস Integrity' : 'Database Integrity',
                            title: bn ? item.titleBn : item.titleEn,
                            severity: item.bugSeverity,
                            steps: `1. Open Module 06 -> Schema & Integrity Audit\n2. Run query: ${item.ruleSql}`,
                            expected: bn ? '0টি অসংগতি (কনস্ট্রেইন্ট পাস)।' : '0 violations (constraint upheld).',
                            actual: bn ? item.detailBn : item.detailEn,
                          })
                        }
                        className="sqa-surface inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
                      >
                        <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{bn ? 'বাগ লগ করুন' : 'Log Bug'}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Visual Relational ERD Diagram Strip */}
          <section className="sqa-subtle min-w-0 rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {bn ? 'টেবিল রিলেশনশিপ ডায়াগ্রাম (PK / FK ERD)' : 'Entity-Relationship Diagram (PK / FK Map)'}
              </h3>
              <span className="font-mono text-[11px] text-[var(--accent)] font-semibold">
                1 : N Foreign Key Integrity
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
              <div className="sqa-surface flex items-center gap-2.5 rounded-xl border-[var(--accent)]/40 px-3.5 py-2.5">
                <Users className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-mono font-bold">sqa_users</p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    PK: id · {bnNumber(users.length, language)} {bn ? 'সারি' : 'rows'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[10px] font-semibold text-[var(--accent)]">
                <span>1</span>
                <span>━━▶</span>
                <span>N (user_id FK)</span>
              </div>
              <div className="sqa-surface flex items-center gap-2.5 rounded-xl px-3.5 py-2.5">
                <ShoppingBag className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-mono font-bold">sqa_orders</p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    PK: order_id · {bnNumber(orders.length, language)} {bn ? 'সারি' : 'rows'}
                  </p>
                </div>
              </div>
              <div className="sqa-surface flex items-center gap-2.5 rounded-xl px-3.5 py-2.5">
                <Bug className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-mono font-bold">sqa_bug_reports</p>
                  <p className="font-mono text-[10px] text-[var(--text-muted)]">
                    PK: bug_id · {bnNumber(bugs.length, language)} {bn ? 'সারি' : 'rows'}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* PostgreSQL Table Schema & Relationship Specs */}
          <section className="grid gap-4 @md:grid-cols-2 @xl:grid-cols-3">
            {POSTGRES_SCHEMA_SPECS.map((spec) => {
              const rowCount = dataset[spec.table].length;
              return (
                <div key={spec.table} className="sqa-surface min-w-0 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-[var(--accent)]">{spec.table}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{bn ? spec.titleBn : spec.titleEn}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                      {bnNumber(rowCount, language)} {bn ? 'সারি' : 'rows'}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--border-subtle)]">
                    {spec.columns.map((col) => (
                      <div key={col.name} className="px-4 py-2.5 text-xs space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-mono font-semibold">{col.name}</span>
                          <span className="font-mono text-[11px] text-[var(--accent)]">{col.type}</span>
                        </div>
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">
                          {col.constraints.join(' · ')}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {bn ? col.noteBn : col.noteEn}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* Edit User Modal (Escape & backdrop dismissible) */}
      <AnimatePresence>
        {editingUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setEditingUser(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveEditUser}
              className="sqa-surface max-h-[92dvh] w-full max-w-md overflow-y-auto space-y-4 rounded-2xl p-4 sm:p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold">
                  {bn ? 'ব্যবহারকারী সম্পাদনা' : 'Edit User'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  aria-label={bn ? 'বন্ধ করুন' : 'Close'}
                  className="sqa-subtle inline-flex h-8 w-8 items-center justify-center rounded-lg"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <label className="block text-xs font-semibold">
                <span>{bn ? 'পূর্ণ নাম' : 'Full name'}</span>
                <input
                  required
                  maxLength={120}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="sqa-input mt-1 w-full px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold">
                <span>{bn ? 'বয়স (১৮–৬০)' : 'Age (18–60)'}</span>
                <input
                  type="number"
                  required
                  min={18}
                  max={60}
                  value={editAge}
                  onChange={(e) => setEditAge(e.target.value)}
                  className="sqa-input mt-1 w-full px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold">
                <span>{bn ? 'ভূমিকা / স্ট্যাটাস' : 'Role / Status'}</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="sqa-input mt-1 w-full px-3 py-2 text-sm font-normal"
                >
                  <option value="User">User</option>
                  <option value="QA">QA</option>
                  <option value="Admin">Admin</option>
                  <option value="Active">Active</option>
                </select>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="sqa-subtle rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="sqa-btn-primary rounded-lg px-4 py-2 text-xs font-bold">
                  {bn ? 'পরিবর্তন সংরক্ষণ' : 'Save Changes'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
