import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Send,
  ServerCrash,
  Sparkles,
  Trash2,
  Wifi,
  Edit3,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { checkBackendHealth, extractAndProcessUrl } from '../services/api';
import {
  detectDuplicates,
  formatRelativeDateTime,
  getSafeExternalUrl,
  isValidHttpUrl,
  normalizeUrl,
  cn,
} from '../lib/utils';
import type {
  ArticleStructuredContent,
  BackendHealthStatus,
  DuplicateWarning,
  FlashcardDraft,
  NewsSubmission,
} from '../types';
import { CategoryBadge, ExamBadge, StatusBadge } from '../components/Badges';

const PROCESSING_STEPS = [
  'Validating URL & checking security rules',
  'Checking for duplicate submissions',
  'Fetching & cleaning readable article text',
  'Extracting exam-oriented brief via Gemini AI',
  'Generating revision flashcards & verification flags',
];

const API_KEY_SESSION_STORAGE = 'ab_user_gemini_key_session';
const API_KEY_LOCAL_STORAGE = 'ab_user_gemini_key_local';

function loadSavedUserApiKey(): { key: string; remember: boolean } {
  try {
    const persisted = localStorage.getItem(API_KEY_LOCAL_STORAGE);
    if (persisted) return { key: persisted, remember: true };
    const session = sessionStorage.getItem(API_KEY_SESSION_STORAGE);
    if (session) return { key: session, remember: false };
  } catch {
    // ignore storage errors
  }
  return { key: '', remember: false };
}

export function ContributePage() {
  const {
    currentUser,
    articles,
    submissions,
    submitNewsContribution,
    resubmitSubmission,
    notify,
  } = useApp();

  const initialKeyState = useMemo(() => loadSavedUserApiKey(), []);
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'submit' | 'mine'>('submit');
  const [urlInput, setUrlInput] = useState('');
  const [userApiKey, setUserApiKey] = useState(initialKeyState.key);
  const [rememberKey, setRememberKey] = useState(initialKeyState.remember);
  const [showKey, setShowKey] = useState(false);
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [processing, setProcessing] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [errorBanner, setErrorBanner] = useState<{ code?: string; message: string } | null>(null);

  const [preview, setPreview] = useState<{
    sourceUrl: string;
    normalizedUrl: string;
    sourceDomain: string;
    article: ArticleStructuredContent;
    flashcards: FlashcardDraft[];
    duplicateWarnings: DuplicateWarning[];
    aiModel?: string;
    wordCount?: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Resubmission editor state (when admin marks Changes Required)
  const [editingSub, setEditingSub] = useState<NewsSubmission | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editWhy, setEditWhy] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editHighlightsText, setEditHighlightsText] = useState('');

  useEffect(() => {
    let mounted = true;
    checkBackendHealth().then((status) => {
      if (mounted) setHealth(status);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    try {
      const trimmed = userApiKey.trim();
      if (!trimmed) {
        sessionStorage.removeItem(API_KEY_SESSION_STORAGE);
        localStorage.removeItem(API_KEY_LOCAL_STORAGE);
        return;
      }
      if (rememberKey) {
        localStorage.setItem(API_KEY_LOCAL_STORAGE, trimmed);
        sessionStorage.removeItem(API_KEY_SESSION_STORAGE);
      } else {
        sessionStorage.setItem(API_KEY_SESSION_STORAGE, trimmed);
        localStorage.removeItem(API_KEY_LOCAL_STORAGE);
      }
    } catch {
      // ignore storage errors
    }
  }, [userApiKey, rememberKey]);

  const clearUserApiKey = () => {
    setUserApiKey('');
    setRememberKey(false);
    try {
      sessionStorage.removeItem(API_KEY_SESSION_STORAGE);
      localStorage.removeItem(API_KEY_LOCAL_STORAGE);
    } catch {
      // ignore
    }
    notify('Gemini API key cleared from this browser.', 'info');
  };

  const hasUserKey = userApiKey.trim().length > 0;

  const mySubmissions = useMemo(() => {
    if (!currentUser) return [];
    return [...submissions]
      .filter((s) => s.contributorId === currentUser.uid)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [submissions, currentUser]);

  const handleGeneratePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setPreview(null);

    const trimmed = urlInput.trim();
    if (!isValidHttpUrl(trimmed)) {
      setErrorBanner({
        code: 'INVALID_URL',
        message: 'Please enter a valid public news article URL starting with https:// or http://.',
      });
      return;
    }

    const effectiveUserKey = userApiKey.trim();
    if (!effectiveUserKey && !health?.geminiConfigured) {
      setErrorBanner({
        code: 'GEMINI_KEY_REQUIRED',
        message:
          'Please enter your own Gemini API key above before generating a preview. Your key is sent per-request and is never stored on our server.',
      });
      apiKeyInputRef.current?.focus();
      return;
    }

    // Check exact normalized URL duplicate BEFORE calling backend AI (saves quota!)
    const preDupes = detectDuplicates(trimmed, '', articles, submissions);
    const exactDupe = preDupes.find((d) => d.type === 'exact_url');
    if (exactDupe) {
      setErrorBanner({
        code: 'DUPLICATE_URL',
        message: `This URL already exists as "${exactDupe.title}" (${
          exactDupe.targetType === 'published' ? 'already published' : 'currently pending review'
        }). Please submit a different news article.`,
      });
      return;
    }

    setProcessing(true);
    setActiveStep(0);

    const stepTimer = window.setInterval(() => {
      setActiveStep((prev) => (prev < 3 ? prev + 1 : prev));
    }, 900);

    try {
      const result = await extractAndProcessUrl(trimmed, effectiveUserKey || undefined);
      window.clearInterval(stepTimer);

      if (!result.success || !result.article || !result.flashcards) {
        setActiveStep(-1);
        setErrorBanner({
          code: result.code,
          message:
            result.error ||
            'Article extraction or AI processing failed. Please submit another accessible news source.',
        });
        return;
      }

      setActiveStep(4);
      const duplicateWarnings = detectDuplicates(
        result.sourceUrl,
        result.article.title,
        articles,
        submissions
      );

      setPreview({
        sourceUrl: result.sourceUrl,
        normalizedUrl: result.normalizedUrl || normalizeUrl(result.sourceUrl),
        sourceDomain: result.sourceDomain,
        article: result.article,
        flashcards: result.flashcards,
        duplicateWarnings,
        aiModel: result.aiModel,
        wordCount: result.extractedMeta?.wordCount,
      });
      notify('AI preview generated. Review carefully before submitting.', 'success');
    } catch {
      window.clearInterval(stepTimer);
      setErrorBanner({
        code: 'NETWORK_ERROR',
        message: 'Unexpected error while processing the URL. Please try again.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = async () => {
    if (!preview) return;
    if (!currentUser) {
      notify('Please sign in first to submit articles for verification.', 'info');
      return;
    }
    setSubmitting(true);
    try {
      await submitNewsContribution({
        sourceUrl: preview.sourceUrl,
        article: preview.article,
        flashcards: preview.flashcards,
        duplicateWarnings: preview.duplicateWarnings,
        aiModel: preview.aiModel,
      });
      setPreview(null);
      setUrlInput('');
      setActiveStep(-1);
      setTab('mine');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openResubmit = (sub: NewsSubmission) => {
    setEditingSub(sub);
    setEditTitle(sub.article.title);
    setEditWhy(sub.article.whyInNews);
    setEditSummary(sub.article.summary);
    setEditHighlightsText(sub.article.keyHighlights.join('\n'));
  };

  const handleConfirmResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    const updatedArticle: ArticleStructuredContent = {
      ...editingSub.article,
      title: editTitle.trim() || editingSub.article.title,
      whyInNews: editWhy.trim() || editingSub.article.whyInNews,
      summary: editSummary.trim() || editingSub.article.summary,
      keyHighlights: editHighlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };
    await resubmitSubmission(editingSub.id, updatedArticle, editingSub.flashcards);
    setEditingSub(null);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-navy-700 dark:text-sky-400">
            Community Contribution
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Contribute Current Affairs
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Submit a news article URL. AI extracts, structures, categorises, and creates revision
            flashcards automatically for administrator verification.
          </p>
        </div>

        <div className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('submit')}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
              tab === 'submit'
                ? 'bg-navy-900 text-white dark:bg-navy-600'
                : 'text-slate-600 hover:text-navy-900 dark:text-slate-300'
            )}
          >
            Submit URL
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
              tab === 'mine'
                ? 'bg-navy-900 text-white dark:bg-navy-600'
                : 'text-slate-600 hover:text-navy-900 dark:text-slate-300'
            )}
          >
            My Submissions ({mySubmissions.length})
          </button>
        </div>
      </div>

      {/* Truthful Backend & Gemini Status Indicator */}
      {health && (
        <div
          className={cn(
            'flex items-start gap-2.5 rounded-lg border px-4 py-2.5 text-xs',
            health.online && (hasUserKey || health.geminiConfigured)
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200'
          )}
        >
          {health.online && (hasUserKey || health.geminiConfigured) ? (
            <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <ServerCrash className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <div className="leading-relaxed">
            <strong>
              {!health.online
                ? 'Backend Extraction Server Offline'
                : hasUserKey
                  ? `Ready — Using Your Gemini API Key (${health.geminiModel || 'gemini-4-hydrogen'})`
                  : health.geminiConfigured
                    ? `Ready — Server Key Available (${health.geminiModel || 'gemini-4-hydrogen'})`
                    : 'Enter Your Gemini API Key Below'}
            </strong>
            <span className="ml-1.5">
              {!health.online
                ? health.message
                : hasUserKey
                  ? 'Your key is forwarded strictly for this request and never saved on the server.'
                  : health.geminiConfigured
                    ? 'You can optionally enter your own Gemini API key below to use your own quota.'
                    : 'Your key stays in your browser and is used per-request to extract and format articles.'}
            </span>
          </div>
        </div>
      )}

      {tab === 'submit' && (
        <div className="space-y-6">
          {/* Workflow Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { step: '1', label: 'Paste News URL' },
              { step: '2', label: 'AI Formats Brief' },
              { step: '3', label: 'Admin Verifies' },
              { step: '4', label: 'Published Live' },
            ].map((item) => (
              <div
                key={item.step}
                className="ab-card flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-bold text-white dark:bg-navy-600">
                  {item.step}
                </span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          {!currentUser && (
            <div className="ab-card border-navy-200 bg-navy-50/60 p-4 text-xs text-slate-700 dark:border-navy-800 dark:bg-navy-950/50 dark:text-slate-200">
              You can preview the URL extractor right now, or{' '}
              <Link to="/auth" className="font-semibold text-navy-900 underline dark:text-sky-300">
                sign in
              </Link>{' '}
              to submit processed briefs to the admin verification queue and track their status.
            </div>
          )}

          {/* URL + BYOK Submission Form */}
          <form onSubmit={handleGeneratePreview} className="ab-card p-6 space-y-5">
            {/* User's Gemini API Key (BYOK) */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 dark:border-slate-700 dark:bg-slate-900/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="user-gemini-key"
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy-900 dark:text-sky-300"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Your Gemini API Key
                  {!health?.geminiConfigured && (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold normal-case text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      Required
                    </span>
                  )}
                </label>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy-700 hover:underline dark:text-sky-300"
                >
                  Get a key in Google AI Studio <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    ref={apiKeyInputRef}
                    id="user-gemini-key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    value={userApiKey}
                    onChange={(e) => setUserApiKey(e.target.value)}
                    placeholder="Paste your Gemini API key (AIza...)"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {hasUserKey && (
                  <button
                    type="button"
                    onClick={clearUserApiKey}
                    aria-label="Clear saved API key"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={rememberKey}
                    onChange={(e) => setRememberKey(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Remember in this browser (otherwise cleared when tab closes)
                </label>
                <span>Sent per-request via header · Never stored or logged on server</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="article-url"
                className="block text-sm font-semibold text-slate-900 dark:text-white"
              >
                News Article URL
              </label>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Paste a publicly accessible article from PIB, ISRO, The Hindu, Indian Express,
                Livemint, etc. Paywalled links cannot be extracted.
              </p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="article-url"
                    type="url"
                    required
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://pib.gov.in/PressReleasePage.aspx?PRID=..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={processing}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 disabled:opacity-60 dark:bg-navy-600 dark:hover:bg-navy-500"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate Preview
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* AI Processing Progress */}
            {processing && (
              <div className="rounded-lg border border-navy-200 bg-navy-50/60 p-4 dark:border-navy-800 dark:bg-navy-950/50">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-navy-900 dark:text-sky-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Processing article securely on backend...
                </div>
                <ul className="space-y-1.5 text-xs">
                  {PROCESSING_STEPS.map((step, idx) => (
                    <li
                      key={step}
                      className={cn(
                        'flex items-center gap-2',
                        idx < activeStep
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : idx === activeStep
                            ? 'font-semibold text-navy-900 dark:text-white'
                            : 'text-slate-400'
                      )}
                    >
                      <CheckCircle2
                        className={cn('h-3.5 w-3.5', idx > activeStep && 'opacity-30')}
                      />
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Clear Extraction / API Error */}
            {errorBanner && (
              <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div className="space-y-1">
                  <div className="font-semibold">
                    {errorBanner.code ? `Error (${errorBanner.code})` : 'Processing Error'}
                  </div>
                  <p className="leading-relaxed">{errorBanner.message}</p>
                </div>
              </div>
            )}
          </form>

          {/* Generated Preview */}
          {preview && (
            <div className="ab-card overflow-hidden border-navy-300 dark:border-navy-700">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-navy-900 px-6 py-4 text-white dark:bg-navy-950">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                    AI-Generated Study Brief Preview
                  </div>
                  <div className="text-xs text-slate-300">
                    Source: {preview.sourceDomain}
                    {preview.wordCount ? ` · ${preview.wordCount} words extracted` : ''}
                    {preview.aiModel ? ` · Model: ${preview.aiModel}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-bold text-navy-900 hover:bg-sky-50 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Submit for Verification
                </button>
              </div>

              <div className="space-y-5 p-6">
                {/* Duplicate Warnings */}
                {preview.duplicateWarnings.length > 0 && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertTriangle className="h-4 w-4" />
                      Possible Duplicate Content Detected
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5">
                      {preview.duplicateWarnings.map((w, i) => (
                        <li key={i}>
                          {w.type === 'exact_url' ? 'Identical URL' : `Similar title (${Math.round(w.similarityScore * 100)}%)`}:{' '}
                          <strong>{w.title}</strong> ({w.targetType})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* AI Uncertainty Flags */}
                {preview.article.uncertaintyFlags.length > 0 && (
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-4 text-xs text-orange-900 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertTriangle className="h-4 w-4" />
                      Flagged for Administrator Review
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5">
                      {preview.article.uncertaintyFlags.map((flag, i) => (
                        <li key={i}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <CategoryBadge category={preview.article.category} />
                  <span className="text-xs text-slate-500">/ {preview.article.subcategory}</span>
                  <ExamBadge relevance={preview.article.examRelevance} />
                  <span className="font-mono text-xs text-slate-500">
                    Published: {preview.article.publicationDate}
                    {preview.article.eventDate ? ` · Event: ${preview.article.eventDate}` : ''}
                  </span>
                </div>

                <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
                  {preview.article.title}
                </h2>

                <div className="rounded-lg border-l-4 border-l-navy-800 bg-navy-50/60 p-3.5 text-sm dark:bg-navy-950/50">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-navy-900 dark:text-sky-300">
                    Why in News?
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">
                    {preview.article.whyInNews}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Summary
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {preview.article.summary}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Key Highlights
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
                    {preview.article.keyHighlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Important Facts &amp; Figures
                  </h3>
                  <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {preview.article.importantFacts.map((f, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <dt className="font-semibold text-slate-500">{f.label}</dt>
                        <dd className="mt-0.5 text-slate-900 dark:text-slate-100">
                          {f.value}{' '}
                          {f.needsVerification && (
                            <span className="text-amber-700 font-semibold">(verify)</span>
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Related Static GK (Requires Admin Check)
                  </h3>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {preview.article.relatedStaticGK.map((g, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-2">
                        <span>• {g.text}</span>
                        {g.needsVerification && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Verify GK
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Generated Flashcards ({preview.flashcards.length})
                  </h3>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {preview.flashcards.map((fc, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700"
                      >
                        <div className="font-semibold text-slate-900 dark:text-white">
                          Q: {fc.question}
                        </div>
                        <div className="mt-1 text-slate-600 dark:text-slate-300">
                          A: {fc.answer}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* My Submissions Tab */}
      {tab === 'mine' && (
        <div className="space-y-4">
          {!currentUser ? (
            <div className="ab-card p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Sign in to view and track your submitted current affairs.
              </p>
              <Link
                to="/auth"
                className="mt-3 inline-block rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Go to Login
              </Link>
            </div>
          ) : mySubmissions.length === 0 ? (
            <div className="ab-card p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                You haven&apos;t submitted any news articles yet.
              </p>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className="mt-3 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Submit Your First URL
              </button>
            </div>
          ) : (
            mySubmissions.map((sub) => {
              const safeUrl = getSafeExternalUrl(sub.sourceUrl);
              return (
                <div key={sub.id} className="ab-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={sub.status} />
                        <CategoryBadge category={sub.article.category} />
                        <ExamBadge relevance={sub.article.examRelevance} />
                      </div>
                      <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                        {sub.article.title}
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatRelativeDateTime(sub.submittedAt)}
                    </span>
                  </div>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-navy-700 hover:underline dark:text-sky-300"
                    >
                      {sub.sourceDomain || safeUrl} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}

                  {sub.status === 'Rejected' && sub.rejectionReason && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                      <strong>Rejection reason:</strong> {sub.rejectionReason}
                    </div>
                  )}

                  {sub.status === 'Changes Required' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-900 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
                      <div>
                        <strong>Admin requested changes:</strong>{' '}
                        {sub.changeRequestNote || 'Please review and update missing details.'}
                      </div>
                      <button
                        type="button"
                        onClick={() => openResubmit(sub)}
                        className="inline-flex items-center gap-1 rounded-md bg-orange-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit &amp; Resubmit
                      </button>
                    </div>
                  )}

                  {sub.status === 'Approved' && sub.publishedArticleId && (
                    <Link
                      to={`/article/${sub.publishedArticleId}`}
                      className="inline-block text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      View published brief →
                    </Link>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Resubmit Modal */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleConfirmResubmit}
            className="ab-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                Edit &amp; Resubmit Brief
              </h2>
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editingSub.changeRequestNote && (
              <div className="rounded-lg bg-orange-50 p-3 text-xs text-orange-900 dark:bg-orange-950/60 dark:text-orange-200">
                <strong>Admin note:</strong> {editingSub.changeRequestNote}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Why in News?
              </label>
              <textarea
                rows={2}
                required
                value={editWhy}
                onChange={(e) => setEditWhy(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Summary
              </label>
              <textarea
                rows={3}
                required
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Key Highlights (one per line)
              </label>
              <textarea
                rows={4}
                value={editHighlightsText}
                onChange={(e) => setEditHighlightsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
              >
                <Send className="h-3.5 w-3.5" /> Resubmit for Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
