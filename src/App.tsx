import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Check,
  Clock,
  Download,
  FileCheck2,
  FolderGit2,
  History,
  LogOut,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  SquarePen,
  X,
} from 'lucide-react';
import AnalysisComposer from './components/AnalysisComposer';
import AuthModal from './components/AuthModal';
import BrandMark from './components/BrandMark';
import ReportView from './components/ReportView';
import {
  ConstraintsView,
  FeedbackModal,
  HistoryView,
  QuickSearchModal,
  RepositoriesView,
  SettingsView,
  type ScanConstraints,
} from './components/WorkspaceViews';
import { parseGithubUrlFlexible } from './lib/analyzer';
import {
  scanGithubInBrowser,
  scanSampleInBrowser,
  scanZipInBrowser,
} from './lib/clientScanner';
import { auth, trackScanEvent } from './lib/firebase';
import {
  clearUserScans,
  deleteUserScan,
  saveUserScan,
  subscribeUserScans,
} from './lib/scanStore';
import type { AnalysisRecord } from './types/report';
import { downloadTextFile } from './utils/format';

type ActiveSection = 'chat' | 'history' | 'repositories' | 'report' | 'constraints' | 'settings';

const STORAGE_KEY = 'mindx07_recent_checks_v1';
const CONSTRAINTS_KEY = 'repogaurd_constraints_v1';
const MAX_HISTORY = 20;

const DEFAULT_CONSTRAINTS: ScanConstraints = {
  maxFileSizeMiB: 1,
  flagEmptyFiles: true,
  requireTests: true,
  defaultExport: 'markdown',
};

function loadHistory(): AnalysisRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveHistory(records: AnalysisRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota errors
  }
}

function loadConstraints(): ScanConstraints {
  try {
    const raw = localStorage.getItem(CONSTRAINTS_KEY);
    if (!raw) return DEFAULT_CONSTRAINTS;
    const parsed = JSON.parse(raw);
    return {
      maxFileSizeMiB: typeof parsed?.maxFileSizeMiB === 'number' ? parsed.maxFileSizeMiB : 1,
      flagEmptyFiles: typeof parsed?.flagEmptyFiles === 'boolean' ? parsed.flagEmptyFiles : true,
      requireTests: typeof parsed?.requireTests === 'boolean' ? parsed.requireTests : true,
      defaultExport:
        parsed?.defaultExport === 'json' || parsed?.defaultExport === 'cli'
          ? parsed.defaultExport
          : 'markdown',
    };
  } catch {
    return DEFAULT_CONSTRAINTS;
  }
}

function getUserInitial(user: User): string {
  const source = user.displayName || user.email || 'U';
  return source.trim().charAt(0).toUpperCase();
}

async function tryParseJson(response: Response): Promise<Record<string, unknown> | null> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-20 space-y-6" aria-busy="true">
      <div className="space-y-2">
        <p className="text-xs font-medium text-zinc-400">Scanning repository</p>
        <h2 className="text-lg font-medium text-white truncate">{label}</h2>
        <p className="text-sm text-zinc-500">
          Inspecting root docs, tests, environment filenames, and file sizes...
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-24 bg-[#141416] border border-white/[0.08] rounded-xl p-4 animate-pulse"
          >
            <div className="h-3 w-20 bg-zinc-800 rounded mb-3" />
            <div className="h-6 w-12 bg-zinc-800 rounded" />
          </div>
        ))}
      </div>

      <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-5 space-y-4 animate-pulse">
        <div className="h-4 w-44 bg-zinc-800 rounded" />
        <div className="h-3 w-full bg-zinc-900 rounded" />
        <div className="h-3 w-5/6 bg-zinc-900 rounded" />
        <div className="h-3 w-2/3 bg-zinc-900 rounded" />
      </div>
    </div>
  );
}

export default function App() {
  const [section, setSection] = useState<ActiveSection>('chat');
  const [user, setUser] = useState<User | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [sharedFlash, setSharedFlash] = useState(false);

  const [constraints, setConstraints] = useState<ScanConstraints>(() => loadConstraints());
  const [history, setHistory] = useState<AnalysisRecord[]>(() => loadHistory());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 500 : true,
  );

  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const activeRecord =
    history.find((item) => item.id === activeId) ??
    (section === 'report' ? history[0] ?? null : null);

  const closeMobileSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 500) {
      setSidebarOpen(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(CONSTRAINTS_KEY, JSON.stringify(constraints));
    } catch {
      // Ignore storage errors
    }
  }, [constraints]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    if (accountMenuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [accountMenuOpen]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setSyncNotice(null);
      if (!nextUser) {
        setHistory(loadHistory());
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeUserScans(
      user.uid,
      (cloudRecords) => {
        setSyncNotice(null);
        setHistory((prev) => (cloudRecords.length > 0 ? cloudRecords : prev));
      },
      (notice) => {
        setSyncNotice(notice);
      },
    );
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) {
      saveHistory(history);
    }
  }, [history, user]);

  const handleSignOut = async () => {
    setAuthBusy(true);
    setSyncNotice(null);
    setAccountMenuOpen(false);
    try {
      await signOut(auth);
      setActiveId(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const recordResult = (payload: Omit<AnalysisRecord, 'id'>) => {
    const next: AnalysisRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...payload,
    };
    setHistory((prev) => [next, ...prev.filter((r) => r.id !== next.id)].slice(0, MAX_HISTORY));
    setActiveId(next.id);
    setSection('report');
    closeMobileSidebar();

    void trackScanEvent('analyze_repo', {
      source_type: next.sourceType,
      status: next.report.status,
      root_checks: next.report.rootChecks.count,
      has_tests: next.report.testChecks.detected,
    });

    if (user) {
      saveUserScan(user.uid, next).catch(() => {
        setSyncNotice('Saved locally — check Firestore rules to enable cloud sync.');
      });
    }
  };

  const handleAnalyzeGithub = async (url: string) => {
    setError(null);
    try {
      parseGithubUrlFlexible(url);
    } catch (validationErr) {
      setError(
        validationErr instanceof Error
          ? validationErr.message
          : 'Please paste a valid GitHub repository URL.',
      );
      return;
    }

    setIsLoading(true);
    setLoadingLabel(url);
    setActiveId(null);
    setSection('chat');

    try {
      let usedServer = false;
      try {
        const response = await fetch('/api/analyze/github', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        const data = await tryParseJson(response);
        if (response.ok && data && data.report) {
          recordResult(data as Omit<AnalysisRecord, 'id'>);
          usedServer = true;
        } else if (data && typeof data.error === 'string' && response.status < 500) {
          setError(data.error);
          usedServer = true;
        }
      } catch {
        // Fall through to browser-side scanner
      }

      if (!usedServer) {
        const fallbackResult = await scanGithubInBrowser(url);
        recordResult(fallbackResult);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not analyse that GitHub repository. Make sure it is public or try uploading a ZIP.',
      );
    } finally {
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const handleAnalyzeZip = async (file: File) => {
    setError(null);
    setIsLoading(true);
    setLoadingLabel(file.name);
    setActiveId(null);
    setSection('chat');

    try {
      let usedServer = false;
      try {
        const formData = new FormData();
        formData.append('file', file);
        const response = await fetch('/api/analyze/zip', {
          method: 'POST',
          body: formData,
        });
        const data = await tryParseJson(response);
        if (response.ok && data && data.report) {
          recordResult(data as Omit<AnalysisRecord, 'id'>);
          usedServer = true;
        }
      } catch {
        // Fall through to browser-side JSZip scanner
      }

      if (!usedServer) {
        const fallbackResult = await scanZipInBrowser(file);
        recordResult(fallbackResult);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not read that ZIP archive. Make sure it is a valid .zip file.',
      );
    } finally {
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const handleAnalyzeSample = async () => {
    setError(null);
    setIsLoading(true);
    setLoadingLabel('Sample project');
    setActiveId(null);
    setSection('chat');
    closeMobileSidebar();

    try {
      let usedServer = false;
      try {
        const response = await fetch('/api/analyze/sample', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sample: 'good' }),
        });
        const data = await tryParseJson(response);
        if (response.ok && data && data.report) {
          recordResult(data as Omit<AnalysisRecord, 'id'>);
          usedServer = true;
        }
      } catch {
        // Fall through to bundled sample scanner
      }

      if (!usedServer) {
        recordResult(scanSampleInBrowser());
      }
    } catch {
      setError('Could not run the sample check.');
    } finally {
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const handleStartNewChat = () => {
    setActiveId(null);
    setSection('chat');
    setError(null);
    closeMobileSidebar();
  };

  const handleSelectRecord = (id: string) => {
    setActiveId(id);
    setSection('report');
    setError(null);
    closeMobileSidebar();
  };

  const handleDeleteRecord = (id: string) => {
    setHistory((prev) => prev.filter((r) => r.id !== id));
    if (activeId === id) {
      setActiveId(null);
      if (section === 'report') setSection('history');
    }
    if (user) {
      deleteUserScan(user.uid, id).catch(() => undefined);
    }
  };

  const handleClearHistory = () => {
    const idsToDelete = history.map((item) => item.id);
    setHistory([]);
    setActiveId(null);
    if (section === 'report') setSection('chat');
    if (user) {
      clearUserScans(user.uid, idsToDelete).catch(() => undefined);
    }
  };

  const handleShare = async () => {
    const shareText = activeRecord
      ? activeRecord.report.exports.markdown
      : typeof window !== 'undefined'
        ? window.location.href
        : 'repogaurd';
    try {
      await navigator.clipboard.writeText(shareText);
      setSharedFlash(true);
      setTimeout(() => setSharedFlash(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownloadActive = () => {
    const target = activeRecord ?? history[0];
    if (!target) {
      setSection('chat');
      return;
    }
    const slug = target.report.projectName.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
    if (constraints.defaultExport === 'json') {
      downloadTextFile(
        `${slug}-repogaurd.json`,
        JSON.stringify(target.report, null, 2),
        'application/json;charset=utf-8',
      );
    } else if (constraints.defaultExport === 'cli') {
      downloadTextFile(`${slug}-repogaurd.txt`, target.report.exports.cliText);
    } else {
      downloadTextFile(
        `${slug}-security-report.md`,
        target.report.exports.markdown,
        'text/markdown;charset=utf-8',
      );
    }
  };

  const headerTitle =
    section === 'chat'
      ? 'New Chat'
      : section === 'history'
        ? 'History'
        : section === 'repositories'
          ? 'Repositories'
          : section === 'report'
            ? activeRecord
              ? activeRecord.report.projectName
              : 'Security Report'
            : section === 'constraints'
              ? 'Constraints'
              : 'Settings';

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-left cursor-pointer ${
      isActive
        ? 'bg-[#1F1F23] text-white'
        : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
    }`;

  const sidebarPanel = (
    <aside className="w-52 lg:w-60 max-w-[82vw] bg-[#0A0A0C] border-r border-white/[0.08] h-full flex flex-col select-none">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={handleStartNewChat}
          className="inline-flex items-center gap-2.5 text-white cursor-pointer"
        >
          <BrandMark className="w-5 h-5 text-white shrink-0" />
          <span className="font-display text-[15px] font-semibold tracking-tight">repogaurd</span>
        </button>

        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="min-[500px]:hidden p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.08] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* EXPLORE */}
        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            EXPLORE
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={handleStartNewChat}
              className={navItemClass(section === 'chat')}
            >
              <SquarePen className="w-4 h-4 shrink-0" />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('history');
                closeMobileSidebar();
              }}
              className={navItemClass(section === 'history')}
            >
              <History className="w-4 h-4 shrink-0" />
              <span className="flex-1">History</span>
              {history.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  {history.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* TOOLS */}
        <div>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            TOOLS
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setSection('repositories');
                closeMobileSidebar();
              }}
              className={navItemClass(section === 'repositories')}
            >
              <FolderGit2 className="w-4 h-4 shrink-0" />
              <span>Repositories</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('report');
                closeMobileSidebar();
              }}
              className={navItemClass(section === 'report')}
            >
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>Security Report</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('constraints');
                closeMobileSidebar();
              }}
              className={navItemClass(section === 'constraints')}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Constraints</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Footer matching mockup */}
      <div className="p-3 border-t border-white/[0.08] space-y-1.5 shrink-0">
        {syncNotice && (
          <p className="px-2 pb-1 text-[11px] text-amber-400 leading-snug">{syncNotice}</p>
        )}

        <button
          type="button"
          disabled={isLoading}
          onClick={handleAnalyzeSample}
          className="w-full flex items-center gap-2 px-3 py-2 mb-2 text-xs text-zinc-300 hover:text-white bg-[#121215] hover:bg-[#19191D] border border-white/[0.1] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="truncate">Try sample project</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSection('settings');
            closeMobileSidebar();
          }}
          className={navItemClass(section === 'settings')}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFeedbackOpen(true);
            closeMobileSidebar();
          }}
          className={navItemClass(false)}
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span>Give feedback</span>
        </button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen flex bg-[#08080A] text-zinc-100">
      {/* Docked Sidebar */}
      {sidebarOpen && (
        <div className="hidden min-[500px]:block shrink-0 sticky top-0 h-screen z-30">
          {sidebarPanel}
        </div>
      )}

      {/* Mobile Overlay Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex min-[500px]:hidden">
          <div className="h-full shadow-2xl">{sidebarPanel}</div>
          <button
            type="button"
            aria-label="Close overlay"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-black/75"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Bar matching mockup */}
        <header className="sticky top-0 z-30 h-14 bg-[#08080A]/95 backdrop-blur-xs border-b border-white/[0.08] px-4 sm:px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle sidebar"
              className="min-[500px]:hidden p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-zinc-200 truncate">{headerTitle}</span>
          </div>

          {/* Top-Right Working Action Icons + Login */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search scans"
              title="Search (⌘K)"
              className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Copy report or link"
              title={sharedFlash ? 'Copied to clipboard' : 'Copy review note or link'}
              className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              {sharedFlash ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadActive}
              aria-label="Download latest report"
              title={activeRecord || history[0] ? 'Download report' : 'Scan a repo to download report'}
              className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Expand workspace' : 'Show sidebar'}
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              className="hidden min-[500px]:inline-flex p-2 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              {sidebarOpen ? (
                <Maximize2 className="w-4 h-4" />
              ) : (
                <Minimize2 className="w-4 h-4" />
              )}
            </button>

            <div className="w-px h-4 bg-white/[0.1] mx-1 hidden sm:block" aria-hidden="true" />

            {user ? (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-label="Account menu"
                  className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-[#141416] border border-white/[0.1] hover:border-white/[0.22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-full bg-white text-black text-xs font-semibold flex items-center justify-center shrink-0">
                    {getUserInitial(user)}
                  </span>
                  <span className="text-xs font-medium text-zinc-200 max-w-[120px] truncate hidden sm:inline">
                    {user.displayName || user.email}
                  </span>
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-11 w-56 bg-[#141416] border border-white/[0.12] rounded-xl shadow-2xl py-1.5 z-40">
                    <div className="px-3.5 py-2 border-b border-white/[0.08]">
                      <p className="text-xs font-medium text-white truncate">
                        {user.displayName || 'Account'}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-zinc-300 hover:text-white hover:bg-white/[0.06] text-left cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3.5 py-1.5 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log in
              </button>
            )}
          </div>
        </header>

        {/* Modals */}
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        <FeedbackModal
          open={feedbackOpen}
          userEmail={user?.email}
          onClose={() => setFeedbackOpen(false)}
        />
        <QuickSearchModal
          open={searchOpen}
          history={history}
          onClose={() => setSearchOpen(false)}
          onSelectRecord={handleSelectRecord}
          onNavigate={(nextView) => setSection(nextView)}
        />

        {/* Active Workspace Content */}
        <main className="flex-1 min-w-0">
          {isLoading ? (
            <LoadingState label={loadingLabel} />
          ) : section === 'history' ? (
            <HistoryView
              history={history}
              isCloudSynced={Boolean(user)}
              onSelect={handleSelectRecord}
              onDelete={handleDeleteRecord}
              onClearAll={handleClearHistory}
              onStartNew={handleStartNewChat}
            />
          ) : section === 'repositories' ? (
            <RepositoriesView
              history={history}
              isLoading={isLoading}
              onRescanGithub={handleAnalyzeGithub}
              onSelectRecord={handleSelectRecord}
              onAnalyzeSample={handleAnalyzeSample}
              onStartNew={handleStartNewChat}
            />
          ) : section === 'constraints' ? (
            <ConstraintsView constraints={constraints} onChange={setConstraints} />
          ) : section === 'settings' ? (
            <SettingsView
              user={user}
              constraints={constraints}
              onChangeConstraints={setConstraints}
              onOpenLogin={() => setAuthModalOpen(true)}
              onSignOut={handleSignOut}
              onClearHistory={handleClearHistory}
              historyCount={history.length}
            />
          ) : section === 'report' ? (
            activeRecord ? (
              <ReportView
                key={`${activeRecord.id}-${constraints.defaultExport}`}
                record={activeRecord}
                defaultExportTab={constraints.defaultExport}
                constraints={constraints}
                onStartNew={handleStartNewChat}
              />
            ) : (
              <div className="w-full max-w-xl mx-auto px-4 py-24 text-center space-y-4">
                <h1 className="text-xl font-semibold text-white">No security report yet</h1>
                <p className="text-sm text-zinc-400">
                  Scan a GitHub repository, upload a ZIP archive, or run the sample project to generate a security and health report.
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleStartNewChat}
                    className="px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-zinc-200 rounded-lg cursor-pointer"
                  >
                    Start New Scan
                  </button>
                  <button
                    type="button"
                    onClick={handleAnalyzeSample}
                    className="px-4 py-2 text-xs font-medium text-zinc-200 border border-white/[0.12] hover:border-white/[0.25] rounded-lg cursor-pointer"
                  >
                    Try Sample Project
                  </button>
                </div>
              </div>
            )
          ) : (
            <AnalysisComposer
              isLoading={isLoading}
              error={error}
              preferJsonOutput={constraints.defaultExport === 'json'}
              onToggleJsonOutput={() =>
                setConstraints((prev) => ({
                  ...prev,
                  defaultExport: prev.defaultExport === 'json' ? 'markdown' : 'json',
                }))
              }
              onClearError={() => setError(null)}
              onAnalyzeGithub={handleAnalyzeGithub}
              onAnalyzeZip={handleAnalyzeZip}
            />
          )}
        </main>
      </div>
    </div>
  );
}
