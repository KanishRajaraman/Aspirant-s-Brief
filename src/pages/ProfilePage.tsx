import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Layers, LogOut, Send, Shield, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/Badges';
import { formatRelativeDateTime } from '../lib/utils';

export function ProfilePage() {
  const {
    currentUser,
    isAdmin,
    bookmarks,
    flashcardProgress,
    submissions,
    logout,
  } = useApp();
  const navigate = useNavigate();

  const myBookmarksCount = useMemo(
    () => (currentUser ? bookmarks.filter((b) => b.userId === currentUser.uid).length : 0),
    [bookmarks, currentUser]
  );

  const learnedCount = useMemo(
    () =>
      currentUser
        ? flashcardProgress.filter((p) => p.userId === currentUser.uid && p.status === 'learned')
            .length
        : 0,
    [flashcardProgress, currentUser]
  );

  const revisionCount = useMemo(
    () =>
      currentUser
        ? flashcardProgress.filter(
            (p) => p.userId === currentUser.uid && p.status === 'needs_revision'
          ).length
        : 0,
    [flashcardProgress, currentUser]
  );

  const mySubmissions = useMemo(
    () =>
      currentUser
        ? submissions
            .filter((s) => s.contributorId === currentUser.uid)
            .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
        : [],
    [submissions, currentUser]
  );

  if (!currentUser) {
    return (
      <div className="ab-card mx-auto max-w-lg p-10 text-center space-y-3">
        <User className="mx-auto h-8 w-8 text-navy-700 dark:text-sky-400" />
        <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
          Sign in to View Profile
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Track your submitted URLs, bookmarked briefs, and flashcard progress.
        </p>
        <Link
          to="/auth"
          className="inline-block rounded-lg bg-navy-900 px-5 py-2 text-xs font-semibold text-white"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Card */}
      <div className="ab-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-white dark:bg-navy-600">
            {currentUser.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
                {currentUser.displayName}
              </h1>
              <span
                className={
                  isAdmin
                    ? 'inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }
              >
                {isAdmin && <Shield className="h-3 w-3" />}
                {isAdmin ? 'Administrator' : 'Registered Aspirant'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{currentUser.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-700"
            >
              <Shield className="h-3.5 w-3.5" /> Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Simple Revision Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Link to="/bookmarks" className="ab-card p-4 hover:border-navy-500">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Bookmark className="h-3.5 w-3.5" /> Bookmarks
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {myBookmarksCount}
          </div>
        </Link>
        <Link to="/flashcards" className="ab-card p-4 hover:border-navy-500">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Layers className="h-3.5 w-3.5" /> Learned Cards
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {learnedCount}
          </div>
        </Link>
        <Link to="/flashcards" className="ab-card p-4 hover:border-navy-500">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Layers className="h-3.5 w-3.5" /> Needs Revision
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            {revisionCount}
          </div>
        </Link>
        <Link to="/contribute" className="ab-card p-4 hover:border-navy-500">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Send className="h-3.5 w-3.5" /> Submissions
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-navy-900 dark:text-sky-300">
            {mySubmissions.length}
          </div>
        </Link>
      </div>

      {/* Submissions Tracker */}
      <div className="ab-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
            Submitted Current Affairs
          </h2>
          <Link
            to="/contribute"
            className="text-xs font-semibold text-navy-800 hover:underline dark:text-sky-300"
          >
            + Contribute URL
          </Link>
        </div>

        {mySubmissions.length === 0 ? (
          <p className="text-xs text-slate-500">You have not submitted any articles yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {mySubmissions.map((sub) => (
              <div key={sub.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {sub.article.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                    {sub.sourceDomain} · {formatRelativeDateTime(sub.submittedAt)}
                  </div>
                </div>
                <StatusBadge status={sub.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
