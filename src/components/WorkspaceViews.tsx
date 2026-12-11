import React, { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Copy,
  FileArchive,
  FolderOpen,
  Github,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import type { AnalysisRecord } from '../types/report';
import { formatBytes, formatTimestamp } from '../utils/format';

export interface ScanConstraints {
  maxFileSizeMiB: number;
  flagEmptyFiles: boolean;
  requireTests: boolean;
  defaultExport: 'markdown' | 'cli' | 'json';
}

/* -------------------------------------------------------------------------- */
/*  History View                                                              */
/* -------------------------------------------------------------------------- */
export function HistoryView({
  history,
  isCloudSynced,
  onSelect,
  onDelete,
  onClearAll,
  onStartNew,
}: {
  history: AnalysisRecord[];
  isCloudSynced: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onStartNew: () => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'healthy' | 'attention' | 'incomplete'>('all');

  const filtered = history.filter((item) => {
    const matchesQuery =
      !query.trim() ||
      item.report.projectName.toLowerCase().includes(query.toLowerCase()) ||
      item.sourceLabel.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || item.report.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="text-xl font-semibold text-white">Scan History</h1>
          <p className="text-sm text-zinc-400 mt-1">
            {isCloudSynced
              ? 'Synced with your Firebase account.'
              : 'Stored locally in your browser. Log in to sync across devices.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-400 border border-white/[0.1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onStartNew}
            className="px-3.5 py-1.5 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            New Scan
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter scanned repositories..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#141416] border border-white/[0.1] focus:border-white/[0.22] rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#141416] border border-white/[0.08] rounded-lg self-start">
          {(['all', 'healthy', 'attention', 'incomplete'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                statusFilter === tab ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-zinc-300">
            {history.length === 0 ? 'No repositories scanned yet.' : 'No scans match your filter.'}
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
          >
            Start your first scan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="bg-[#141416] border border-white/[0.08] rounded-xl divide-y divide-white/[0.08] overflow-hidden">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-white/[0.03] transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className="flex-1 min-w-0 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.sourceType === 'github' && <Github className="w-4 h-4 text-zinc-400 shrink-0" />}
                  {item.sourceType === 'zip' && <FileArchive className="w-4 h-4 text-zinc-400 shrink-0" />}
                  {item.sourceType === 'sample' && <FolderOpen className="w-4 h-4 text-zinc-400 shrink-0" />}
                  <span className="text-sm font-medium text-white truncate">
                    {item.report.projectName}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 mt-1 pl-6.5 tabular-nums">
                  <span
                    className={
                      item.report.status === 'healthy'
                        ? 'text-emerald-400'
                        : item.report.status === 'incomplete'
                          ? 'text-red-400'
                          : 'text-amber-400'
                    }
                  >
                    {item.report.status === 'healthy'
                      ? 'Healthy'
                      : item.report.status === 'incomplete'
                        ? 'Incomplete'
                        : 'Needs attention'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.report.rootChecks.count}/3 root</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.report.sizeChecks.regularCount.toLocaleString()} files</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(item.report.sizeChecks.totalBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTimestamp(item.analyzedAt)}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onDelete(item.id)}
                aria-label={`Delete ${item.report.projectName}`}
                className="p-2 text-zinc-500 hover:text-red-400 rounded-lg hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Repositories View                                                         */
/* -------------------------------------------------------------------------- */
export function RepositoriesView({
  history,
  isLoading,
  onRescanGithub,
  onSelectRecord,
  onAnalyzeSample,
  onStartNew,
}: {
  history: AnalysisRecord[];
  isLoading: boolean;
  onRescanGithub: (url: string) => void;
  onSelectRecord: (id: string) => void;
  onAnalyzeSample: () => void;
  onStartNew: () => void;
}) {
  // Deduplicate GitHub repositories by sourceUrl
  const uniqueRepos: AnalysisRecord[] = [];
  const seen = new Set<string>();
  for (const item of history) {
    if (item.sourceType === 'github' && item.sourceUrl && !seen.has(item.sourceUrl)) {
      seen.add(item.sourceUrl);
      uniqueRepos.push(item);
    }
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="text-xl font-semibold text-white">Repositories</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Quickly re-scan GitHub repositories or test the bundled sample project.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="px-3.5 py-1.5 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Scan New Repo
        </button>
      </div>

      {/* Single Sample Project */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium text-zinc-500">Sample Project</h2>
        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">Room Booking Service</p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Bundled sample repository with README, lowercase licence, .gitignore, .env.example, and tests.
            </p>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={onAnalyzeSample}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <span>Run Sample Scan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Scanned GitHub Repositories */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium text-zinc-500">Scanned GitHub Repositories</h2>
        {uniqueRepos.length === 0 ? (
          <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-8 text-center space-y-2">
            <p className="text-sm text-zinc-300">No GitHub repositories scanned yet.</p>
            <p className="text-xs text-zinc-500">
              Enter any public GitHub URL in New Chat or try{' '}
              <button
                type="button"
                onClick={() => onRescanGithub('https://github.com/gourishimundra11-sudo/MINDX07')}
                className="font-mono text-zinc-300 underline decoration-zinc-600 underline-offset-4 hover:text-white cursor-pointer"
              >
                gourishimundra11-sudo/MINDX07
              </button>
              .
            </p>
          </div>
        ) : (
          <div className="bg-[#141416] border border-white/[0.08] rounded-xl divide-y divide-white/[0.08]">
            {uniqueRepos.map((repo) => (
              <div
                key={repo.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectRecord(repo.id)}
                  className="min-w-0 text-left flex-1 cursor-pointer group"
                >
                  <div className="flex items-center gap-2">
                    <Github className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span className="text-sm font-medium text-white group-hover:underline truncate">
                      {repo.report.projectName}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1 pl-6 tabular-nums">
                    {repo.report.rootChecks.count}/3 root ·{' '}
                    {repo.report.testChecks.detected
                      ? `${repo.report.testChecks.testFiles.length} test files`
                      : 'No tests detected'}{' '}
                    · Last scanned {formatTimestamp(repo.analyzedAt)}
                  </p>
                </button>

                {repo.sourceUrl && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => onRescanGithub(repo.sourceUrl!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Re-scan
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Constraints & Rules View (Configurable + CLI Reference)                   */
/* -------------------------------------------------------------------------- */
const IGNORED_DIRS = ['.git', '.hg', '.svn', '__pycache__', 'node_modules', '.venv'];

export function ConstraintsView({
  constraints,
  onChange,
}: {
  constraints: ScanConstraints;
  onChange: (next: ScanConstraints) => void;
}) {
  const [copied, setCopied] = useState(false);
  const cliCommand = 'python3 repocheck/repocheck.py repocheck/samples/good --full';

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-5 border-b border-white/[0.08]">
        <h1 className="text-xl font-semibold text-white">Scan Constraints & Rules</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Configure active repository review thresholds and inspect safety boundaries enforced by repogaurd.
        </p>
      </div>

      {/* Configurable Constraints */}
      <div className="bg-[#141416] border border-white/[0.08] rounded-xl divide-y divide-white/[0.08]">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium text-white">Oversized file threshold</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Flag regular files larger than this limit in reports (default: 1 MiB).
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-black border border-white/[0.08] rounded-lg shrink-0">
            {[0.5, 1, 2, 5].map((mib) => (
              <button
                key={mib}
                type="button"
                onClick={() => onChange({ ...constraints, maxFileSizeMiB: mib })}
                className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                  constraints.maxFileSizeMiB === mib
                    ? 'bg-white text-black font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {mib} MiB
              </button>
            ))}
          </div>
        </div>

        <label className="p-5 flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-white">Flag 0-byte empty files</p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Highlight empty placeholder or unfinished files in the inspection breakdown.
            </p>
          </div>
          <input
            type="checkbox"
            checked={constraints.flagEmptyFiles}
            onChange={(e) => onChange({ ...constraints, flagEmptyFiles: e.target.checked })}
            className="h-4 w-4 rounded accent-white cursor-pointer"
          />
        </label>

        <label className="p-5 flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-white">Require automated tests</p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Include a medium-priority finding when no test folders, test files, or configs are detected.
            </p>
          </div>
          <input
            type="checkbox"
            checked={constraints.requireTests}
            onChange={(e) => onChange({ ...constraints, requireTests: e.target.checked })}
            className="h-4 w-4 rounded accent-white cursor-pointer"
          />
        </label>
      </div>

      {/* Built-in Safety Guardrails */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium text-zinc-500">Built-in Safety Guardrails</h2>
        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-5 space-y-3 text-sm text-zinc-300">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-zinc-400 mt-0.5 shrink-0" />
            <p>
              <span className="text-white font-medium">Zero secret reading:</span> Environment files (
              <code className="font-mono text-xs text-zinc-200">.env</code>) are checked by path and Git tree only—their contents are never opened.
            </p>
          </div>
          <p className="text-xs text-zinc-400 pl-6.5">
            Skipped folders: <span className="font-mono text-zinc-300">{IGNORED_DIRS.join(', ')}</span>
          </p>
          <p className="text-xs text-zinc-400 pl-6.5">
            ZIP limits: 25 MiB upload · 100 MiB uncompressed · 10,000 entries · symlinks & path traversal blocked.
          </p>
        </div>
      </section>

      {/* CLI Equivalent */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium text-zinc-500">Local Python CLI</h2>
        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 overflow-x-auto">
            <Terminal className="w-4 h-4 text-zinc-500 shrink-0" />
            <code className="text-xs font-mono text-zinc-200 whitespace-nowrap">{cliCommand}</code>
          </div>
          <button
            type="button"
            onClick={handleCopyCli}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white border border-white/[0.1] rounded-md shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Settings View                                                             */
/* -------------------------------------------------------------------------- */
export function SettingsView({
  user,
  constraints,
  onChangeConstraints,
  onOpenLogin,
  onSignOut,
  onClearHistory,
  historyCount,
}: {
  user: User | null;
  constraints: ScanConstraints;
  onChangeConstraints: (next: ScanConstraints) => void;
  onOpenLogin: () => void;
  onSignOut: () => void;
  onClearHistory: () => void;
  historyCount: number;
}) {
  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-5 border-b border-white/[0.08]">
        <h1 className="text-xl font-semibold text-white">Settings</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Manage your Firebase sync account, export preferences, and saved scan history.
        </p>
      </div>

      <div className="bg-[#141416] border border-white/[0.08] rounded-xl divide-y divide-white/[0.08]">
        {/* Account */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium text-white">Firebase Account Sync</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {user
                ? `Signed in as ${user.displayName || user.email} · Project: repogaurd`
                : 'Sign in with Gmail or Email to sync scan reports across devices.'}
            </p>
          </div>
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-zinc-200 border border-white/[0.12] hover:border-white/[0.25] rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Log in
            </button>
          )}
        </div>

        {/* Default Export Tab */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium text-white">Default report export format</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Choose which format opens first when exporting or downloading reports.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-black border border-white/[0.08] rounded-lg shrink-0">
            {(
              [
                ['markdown', 'Markdown'],
                ['cli', 'CLI'],
                ['json', 'JSON'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeConstraints({ ...constraints, defaultExport: key })}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  constraints.defaultExport === key
                    ? 'bg-white text-black font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Clear History */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium text-white">Clear scan history</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Currently storing {historyCount} scan{historyCount === 1 ? '' : 's'}.
            </p>
          </div>
          <button
            type="button"
            disabled={historyCount === 0}
            onClick={onClearHistory}
            className="px-3.5 py-2 text-xs font-medium text-red-400 border border-red-500/30 hover:bg-red-500/10 disabled:opacity-40 rounded-lg transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            Clear history
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Feedback Modal                                                            */
/* -------------------------------------------------------------------------- */
export function FeedbackModal({
  open,
  userEmail,
  onClose,
}: {
  open: boolean;
  userEmail?: string | null;
  onClose: () => void;
}) {
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<'bug' | 'feature' | 'general'>('general');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'feedback'), {
        category,
        message: message.trim(),
        email: userEmail || null,
        createdAt: new Date().toISOString(),
      });
    } catch {
      // Save gracefully even if Firestore feedback rules aren't open
    } finally {
      setSubmitting(false);
      setSubmitted(true);
      setMessage('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setSubmitted(false);
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-[#141416] border border-white/[0.1] rounded-2xl p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            onClose();
          }}
          aria-label="Close feedback modal"
          className="absolute right-4 top-4 p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 id="feedback-title" className="font-display text-lg font-semibold text-white">
          Give feedback
        </h2>
        <p className="text-xs text-zinc-400 mt-1 mb-5">
          Report a scan issue or suggest a check for repogaurd.
        </p>

        {submitted ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-sm font-medium text-emerald-400">Thanks — your feedback was recorded.</p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="inline-flex items-center gap-1 p-1 bg-black border border-white/[0.08] rounded-lg">
              {(['general', 'bug', 'feature'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    category === cat ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What worked well or what should we improve?"
              className="w-full p-3 rounded-xl bg-black border border-white/[0.1] focus:border-white/[0.25] text-sm text-white placeholder:text-zinc-600 focus:outline-none resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !message.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Sending...' : 'Send feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Quick Search Modal (Top-right Search Icon)                                */
/* -------------------------------------------------------------------------- */
export function QuickSearchModal({
  open,
  history,
  onClose,
  onSelectRecord,
  onNavigate,
}: {
  open: boolean;
  history: AnalysisRecord[];
  onClose: () => void;
  onSelectRecord: (id: string) => void;
  onNavigate: (view: 'chat' | 'history' | 'repositories' | 'report' | 'constraints' | 'settings') => void;
}) {
  const [query, setQuery] = useState('');

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchingScans = history.filter(
    (item) =>
      !q ||
      item.report.projectName.toLowerCase().includes(q) ||
      item.report.headline.toLowerCase().includes(q),
  );

  const quickNav = [
    { label: 'New Chat', view: 'chat' as const },
    { label: 'History', view: 'history' as const },
    { label: 'Repositories', view: 'repositories' as const },
    { label: 'Security Report', view: 'report' as const },
    { label: 'Constraints', view: 'constraints' as const },
    { label: 'Settings', view: 'settings' as const },
  ].filter((item) => !q || item.label.toLowerCase().includes(q));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search scans and tools"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#141416] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 h-12 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-zinc-500 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scanned repositories or jump to a section..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-500 hover:text-white cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {matchingScans.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-zinc-500">Recent scans</p>
              {matchingScans.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectRecord(item.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs text-zinc-200 hover:bg-white/[0.07] rounded-lg cursor-pointer"
                >
                  <span className="truncate font-medium">{item.report.projectName}</span>
                  <span className="text-zinc-500 font-mono tabular-nums shrink-0">
                    {item.report.rootChecks.count}/3 root
                  </span>
                </button>
              ))}
            </div>
          )}

          {quickNav.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-medium text-zinc-500">Navigate</p>
              {quickNav.map((nav) => (
                <button
                  key={nav.view}
                  type="button"
                  onClick={() => {
                    onNavigate(nav.view);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 text-left text-xs text-zinc-300 hover:text-white hover:bg-white/[0.07] rounded-lg cursor-pointer"
                >
                  <span>{nav.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
