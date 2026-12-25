import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  History,
  Layers,
  Loader2,
  Lock,
  MessageSquareWarning,
  Plus,
  Shield,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRENT_AFFAIRS_CATEGORIES, STATIC_GK_CATEGORIES } from '../lib/constants';
import { formatDisplayDate, formatRelativeDateTime, getSafeExternalUrl, cn } from '../lib/utils';
import type {
  ArticleStructuredContent,
  CurrentAffairsCategory,
  ExamRelevance,
  FlashcardDraft,
  NewsSubmission,
  StaticGKCategory,
} from '../types';
import { CategoryBadge, ExamBadge, SampleBadge, StatusBadge } from '../components/Badges';
import { processNewsPdf } from '../services/api';

type AdminTab =
  | 'queue'
  | 'document'
  | 'articles'
  | 'static_gk'
  | 'flashcards'
  | 'categories'
  | 'users'
  | 'logs';

export function AdminDashboardPage() {
  const {
    currentUser,
    mode,
    isAdmin,
    articles,
    submissions,
    staticGkTopics,
    flashcards,
    categories,
    users,
    moderationLogs,
    approveSubmission,
    rejectSubmission,
    requestChangesSubmission,
    updatePublishedArticle,
    publishArticleFromDocument,
    unpublishArticle,
    saveStaticGKTopic,
    deleteStaticGKTopic,
    saveFlashcard,
    deleteFlashcard,
    updateCategoryMeta,
    updateUserRole,
    notify,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('queue');
  const [documentDrafts, setDocumentDrafts] = useState<
    Array<{ id: string; article: ArticleStructuredContent }>
  >([]);
  const [documentName, setDocumentName] = useState('');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [processingDocument, setProcessingDocument] = useState(false);
  const [publishingDocumentDraftId, setPublishingDocumentDraftId] = useState<string | null>(null);

  // Review modal state
  const [reviewSub, setReviewSub] = useState<NewsSubmission | null>(null);
  const [editArticle, setEditArticle] = useState<ArticleStructuredContent | null>(null);
  const [editHighlights, setEditHighlights] = useState('');
  const [editCards, setEditCards] = useState<FlashcardDraft[]>([]);
  const [markHighlight, setMarkHighlight] = useState(false);
  const [modReason, setModReason] = useState('');
  const [isModerating, setIsModerating] = useState(false);

  // Static GK form state
  const [gkModalOpen, setGkModalOpen] = useState(false);
  const [gkEditId, setGkEditId] = useState<string | undefined>(undefined);
  const [gkTitle, setGkTitle] = useState('');
  const [gkCategory, setGkCategory] = useState<StaticGKCategory>('Indian Polity');
  const [gkSubtopics, setGkSubtopics] = useState('');
  const [gkNotes, setGkNotes] = useState('');
  const [gkFactsText, setGkFactsText] = useState('');
  const [gkExam, setGkExam] = useState<ExamRelevance>('Both');
  const [gkPublished, setGkPublished] = useState(true);

  // Flashcard form state
  const [fcModalOpen, setFcModalOpen] = useState(false);
  const [fcEditId, setFcEditId] = useState<string | undefined>(undefined);
  const [fcQuestion, setFcQuestion] = useState('');
  const [fcAnswer, setFcAnswer] = useState('');
  const [fcCategory, setFcCategory] = useState('Defence');
  const [fcExam, setFcExam] = useState<ExamRelevance>('Both');

  // Protected access check
  if (!currentUser || !isAdmin) {
    return (
      <div className="ab-card mx-auto max-w-lg p-10 text-center space-y-3">
        <Lock className="mx-auto h-9 w-9 text-navy-700 dark:text-sky-400" />
        <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This dashboard is restricted strictly to verified administrators. Role permissions are
          enforced both in the UI and via Firestore security rules.
        </p>
        <Link
          to={currentUser ? '/' : '/auth'}
          className="inline-block rounded-lg bg-navy-900 px-5 py-2 text-xs font-semibold text-white hover:bg-navy-700"
        >
          {currentUser ? 'Return to Homepage' : 'Sign In'}
        </Link>
      </div>
    );
  }

  const pendingSubs = useMemo(
    () =>
      submissions
        .filter((s) => s.status === 'Pending Verification' || s.status === 'Changes Required')
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [submissions]
  );

  const stats = useMemo(() => {
    const approved = submissions.filter((s) => s.status === 'Approved').length;
    const rejected = submissions.filter((s) => s.status === 'Rejected').length;
    const pending = submissions.filter((s) => s.status === 'Pending Verification').length;
    const contributors = new Set(
      [...submissions.map((s) => s.contributorId), ...articles.map((a) => a.contributorId)].filter(
        Boolean
      )
    ).size;
    return {
      published: articles.length,
      pending,
      approved,
      rejected,
      contributors,
      flashcards: flashcards.length,
    };
  }, [articles, submissions, flashcards]);

  const openReview = (sub: NewsSubmission) => {
    setReviewSub(sub);
    setEditArticle({ ...sub.article });
    setEditHighlights(sub.article.keyHighlights.join('\n'));
    setEditCards(sub.flashcards.map((f) => ({ ...f })));
    setMarkHighlight(false);
    setModReason('');
    setIsModerating(false);
  };

  const handleApprove = async () => {
    if (!reviewSub || !editArticle) return;

    setIsModerating(true);
    try {
      const finalArticle: ArticleStructuredContent = {
        ...editArticle,
        keyHighlights: editHighlights
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      };

      await approveSubmission(
        reviewSub.id,
        finalArticle,
        editCards,
        markHighlight
      );

      setReviewSub(null);
    } catch (error) {
      console.error('APPROVE ERROR:', error);
      notify(
        error instanceof Error ? error.message : 'Approval failed. Check console.',
        'error'
      );
    } finally {
      setIsModerating(false);
    }
  };

  const handleReject = async () => {
    if (!reviewSub) return;

    if (!modReason.trim()) {
      notify('Please provide a rejection reason for the contributor.', 'error');
      return;
    }

    setIsModerating(true);
    try {
      await rejectSubmission(reviewSub.id, modReason);
      setReviewSub(null);
    } catch (error) {
      console.error('REJECT ERROR:', error);
      notify(
        error instanceof Error ? error.message : 'Rejection failed. Check console.',
        'error'
      );
    } finally {
      setIsModerating(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!reviewSub) return;

    if (!modReason.trim()) {
      notify('Please specify what changes are required.', 'error');
      return;
    }

    setIsModerating(true);
    try {
      await requestChangesSubmission(reviewSub.id, modReason);
      setReviewSub(null);
    } catch (error) {
      console.error('REQUEST CHANGES ERROR:', error);
      notify(
        error instanceof Error ? error.message : 'Request changes failed. Check console.',
        'error'
      );
    } finally {
      setIsModerating(false);
    }
  };

  const handleImportPdf = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (
      documentDrafts.length > 0 &&
      !window.confirm('Replace the current drafts after the new PDF is processed?')
    ) {
      return;
    }
    if (mode !== 'firebase') {
      notify('PDF import requires Firebase sign-in so the backend can verify your admin role.', 'error');
      return;
    }

    setProcessingDocument(true);
    try {
      const result = await processNewsPdf(file, geminiApiKey);
      setDocumentDrafts(
        result.articles.map((article, index) => ({
          id: `${Date.now()}-${index}`,
          article,
        }))
      );
      setDocumentName(file.name);
      notify(`Created ${result.articles.length} editable news draft(s). Review before publishing.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'PDF processing failed.', 'error');
    } finally {
      setProcessingDocument(false);
    }
  };

  const updateDocumentDraft = (id: string, patch: Partial<ArticleStructuredContent>) => {
    setDocumentDrafts((drafts) =>
      drafts.map((draft) =>
        draft.id === id ? { ...draft, article: { ...draft.article, ...patch } } : draft
      )
    );
  };

  const handlePublishDocumentDraft = async (id: string) => {
    const draft = documentDrafts.find((item) => item.id === id);
    if (!draft) return;
    if (!draft.article.title.trim() || !draft.article.summary.trim()) {
      notify('Each article needs a title and summary before publishing.', 'error');
      return;
    }

    setPublishingDocumentDraftId(id);
    try {
      await publishArticleFromDocument(draft.article);
      setDocumentDrafts((drafts) => drafts.filter((item) => item.id !== id));
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not publish this news article.', 'error');
    } finally {
      setPublishingDocumentDraftId(null);
    }
  };

  const openNewGK = () => {
    setGkEditId(undefined);
    setGkTitle('');
    setGkCategory('Indian Polity');
    setGkSubtopics('');
    setGkNotes('');
    setGkFactsText('');
    setGkExam('Both');
    setGkPublished(true);
    setGkModalOpen(true);
  };

  const openEditGK = (t: (typeof staticGkTopics)[number]) => {
    setGkEditId(t.id);
    setGkTitle(t.title);
    setGkCategory(t.category);
    setGkSubtopics(t.subtopics.join(', '));
    setGkNotes(t.studyNotes);
    setGkFactsText(t.importantFacts.map((f) => `${f.label}: ${f.value}`).join('\n'));
    setGkExam(t.examRelevance);
    setGkPublished(t.isPublished);
    setGkModalOpen(true);
  };

  const handleSaveGK = async (e: React.FormEvent) => {
    e.preventDefault();
    const importantFacts = gkFactsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const idx = line.indexOf(':');
        if (idx === -1) return { label: 'Fact', value: line };
        return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
      });

    await saveStaticGKTopic(
      {
        title: gkTitle.trim(),
        category: gkCategory,
        subtopics: gkSubtopics
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        studyNotes: gkNotes.trim(),
        importantFacts,
        examRelevance: gkExam,
        relatedArticleIds: gkEditId
          ? staticGkTopics.find((t) => t.id === gkEditId)?.relatedArticleIds || []
          : [],
        isPublished: gkPublished,
      },
      gkEditId
    );
    setGkModalOpen(false);
  };

  const openNewFC = () => {
    setFcEditId(undefined);
    setFcQuestion('');
    setFcAnswer('');
    setFcCategory('Defence');
    setFcExam('Both');
    setFcModalOpen(true);
  };

  const openEditFC = (card: (typeof flashcards)[number]) => {
    setFcEditId(card.id);
    setFcQuestion(card.question);
    setFcAnswer(card.answer);
    setFcCategory(card.category);
    setFcExam(card.examRelevance);
    setFcModalOpen(true);
  };

  const handleSaveFC = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveFlashcard(
      {
        question: fcQuestion.trim(),
        answer: fcAnswer.trim(),
        category: fcCategory,
        examRelevance: fcExam,
        sourceType: 'static_gk',
        publicationDate: new Date().toISOString().slice(0, 10),
        isPublished: true,
      },
      fcEditId
    );
    setFcModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-300">
            <Shield className="h-3.5 w-3.5" /> Protected Administrator Panel
          </div>
          <h1 className="mt-0.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Verification &amp; Content Dashboard
          </h1>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Signed in as <strong className="text-slate-900 dark:text-white">{currentUser.displayName}</strong>
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Published', value: stats.published, cls: 'text-navy-900 dark:text-sky-300' },
          { label: 'Pending', value: stats.pending, cls: 'text-amber-600 dark:text-amber-400' },
          { label: 'Approved', value: stats.approved, cls: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'Rejected', value: stats.rejected, cls: 'text-rose-600 dark:text-rose-400' },
          { label: 'Contributors', value: stats.contributors, cls: 'text-slate-800 dark:text-slate-100' },
          { label: 'Flashcards', value: stats.flashcards, cls: 'text-indigo-700 dark:text-indigo-300' },
        ].map((kpi) => (
          <div key={kpi.label} className="ab-card p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {kpi.label}
            </div>
            <div className={cn('mt-1 font-mono text-2xl font-bold', kpi.cls)}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-800">
        {(
          [
            { id: 'queue', label: `Verification Queue (${pendingSubs.length})` },
            { id: 'document', label: 'Import PDF' },
            { id: 'articles', label: `Published (${articles.length})` },
            { id: 'static_gk', label: `Static GK (${staticGkTopics.length})` },
            { id: 'flashcards', label: `Flashcards (${flashcards.length})` },
            { id: 'categories', label: 'Categories' },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'logs', label: `Moderation Logs (${moderationLogs.length})` },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
              tab === t.id
                ? 'bg-navy-900 text-white dark:bg-navy-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: Verification Queue */}
      {tab === 'document' && (
        <div className="space-y-4">
          <div className="ab-card space-y-4 p-5">
            <div>
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                Add news from a daily PDF
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Gemini will extract separate news items as drafts. Review and publish each one
                individually. PDFs are processed for extraction and are not saved by this app.
              </p>
            </div>
            {mode !== 'firebase' && (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                PDF import is available in Firebase mode, where the backend can verify your
                administrator account.
              </p>
            )}
            <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Gemini API key (optional)
                <input
                  type="password"
                  autoComplete="off"
                  value={geminiApiKey}
                  onChange={(event) => setGeminiApiKey(event.target.value)}
                  placeholder="Only needed if the backend has no key configured"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-4 text-sm font-semibold text-navy-800 hover:bg-slate-50 dark:border-slate-700 dark:text-sky-300 dark:hover:bg-slate-800/50">
                {processingDocument ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {processingDocument ? 'Processing PDF…' : 'Choose daily news PDF'}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleImportPdf}
                  disabled={processingDocument || mode !== 'firebase'}
                  className="sr-only"
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              PDF only, maximum 8 MB. Check AI-extracted names, dates, and figures before publishing.
            </p>
          </div>

          {documentDrafts.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {documentDrafts.length} draft(s) from {documentName}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Discard all remaining document drafts?')) {
                      setDocumentDrafts([]);
                      setDocumentName('');
                    }
                  }}
                  className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                >
                  Discard all drafts
                </button>
              </div>
              {documentDrafts.map(({ id, article }) => (
                <article key={id} className="ab-card space-y-3 p-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Headline
                      <input
                        value={article.title}
                        onChange={(event) => updateDocumentDraft(id, { title: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Category
                      <select
                        value={article.category}
                        onChange={(event) =>
                          updateDocumentDraft(id, {
                            category: event.target.value as CurrentAffairsCategory,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                      >
                        {CURRENT_AFFAIRS_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Subcategory
                      <input
                        value={article.subcategory}
                        onChange={(event) =>
                          updateDocumentDraft(id, { subcategory: event.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Exam relevance
                      <select
                        value={article.examRelevance}
                        onChange={(event) =>
                          updateDocumentDraft(id, {
                            examRelevance: event.target.value as ExamRelevance,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="Both">Both</option>
                        <option value="AFCAT">AFCAT</option>
                        <option value="CDS">CDS</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Publication date
                      <input
                        type="date"
                        value={article.publicationDate}
                        onChange={(event) =>
                          updateDocumentDraft(id, { publicationDate: event.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Why in the news?
                    <textarea
                      rows={2}
                      value={article.whyInNews}
                      onChange={(event) =>
                        updateDocumentDraft(id, { whyInNews: event.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Summary
                    <textarea
                      rows={3}
                      value={article.summary}
                      onChange={(event) => updateDocumentDraft(id, { summary: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Key highlights (one per line)
                    <textarea
                      rows={4}
                      value={article.keyHighlights.join('\n')}
                      onChange={(event) =>
                        updateDocumentDraft(id, {
                          keyHighlights: event.target.value
                            .split('\n')
                            .map((line) => line.trim())
                            .filter(Boolean),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <details className="text-xs">
                    <summary className="cursor-pointer font-semibold text-navy-800 dark:text-sky-300">
                      Review facts and background
                    </summary>
                    <label className="mt-3 block font-medium text-slate-700 dark:text-slate-200">
                      Important facts (one “label: value” per line)
                      <textarea
                        rows={4}
                        value={article.importantFacts.map((fact) => `${fact.label}: ${fact.value}`).join('\n')}
                        onChange={(event) =>
                          updateDocumentDraft(id, {
                            importantFacts: event.target.value
                              .split('\n')
                              .map((line) => line.trim())
                              .filter(Boolean)
                              .map((line) => {
                                const separator = line.indexOf(':');
                                return separator < 0
                                  ? { label: 'Fact', value: line }
                                  : {
                                      label: line.slice(0, separator).trim(),
                                      value: line.slice(separator + 1).trim(),
                                    };
                              }),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                    <label className="mt-3 block font-medium text-slate-700 dark:text-slate-200">
                      Related static GK (one per line)
                      <textarea
                        rows={3}
                        value={article.relatedStaticGK.map((item) => item.text).join('\n')}
                        onChange={(event) =>
                          updateDocumentDraft(id, {
                            relatedStaticGK: event.target.value
                              .split('\n')
                              .map((line) => line.trim())
                              .filter(Boolean)
                              .map((text) => ({ text, needsVerification: true })),
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                    {article.uncertaintyFlags.length > 0 && (
                      <p className="mt-3 rounded bg-amber-50 p-2 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        AI checks needed: {article.uncertaintyFlags.join(' · ')}
                      </p>
                    )}
                  </details>
                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setDocumentDrafts((drafts) => drafts.filter((item) => item.id !== id))}
                      className="rounded border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      disabled={publishingDocumentDraftId === id}
                      onClick={() => handlePublishDocumentDraft(id)}
                      className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 disabled:opacity-50"
                    >
                      {publishingDocumentDraftId === id ? 'Publishing…' : 'Publish this news'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: Verification Queue */}
      {tab === 'queue' && (
        <div className="space-y-4">
          {pendingSubs.length === 0 ? (
            <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
              Verification queue is clear. All community submissions have been reviewed.
            </div>
          ) : (
            pendingSubs.map((sub) => {
              const safeUrl = getSafeExternalUrl(sub.sourceUrl);
              return (
                <div key={sub.id} className="ab-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={sub.status} />
                        <CategoryBadge category={sub.article.category} />
                        <ExamBadge relevance={sub.article.examRelevance} />
                        {sub.isSample && <SampleBadge />}
                      </div>
                      <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                        {sub.article.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span>By: {sub.contributorName}</span>
                        <span className="font-mono">{formatRelativeDateTime(sub.submittedAt)}</span>
                        <span>{sub.flashcards.length} flashcards</span>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-navy-700 hover:underline dark:text-sky-300"
                          >
                            Open source <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openReview(sub)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Review &amp; Verify
                    </button>
                  </div>

                  {sub.duplicateWarnings.length > 0 && (
                    <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        <strong>Duplicate warning:</strong> {sub.duplicateWarnings.length} similar
                        item(s) found.
                      </span>
                    </div>
                  )}

                  {sub.article.uncertaintyFlags.length > 0 && (
                    <div className="flex items-start gap-2 rounded-lg bg-orange-50 px-3 py-2 text-xs text-orange-900 dark:bg-orange-950/50 dark:text-orange-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>AI Uncertainty Flag:</strong> {sub.article.uncertaintyFlags[0]}
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: Published Articles */}
      {tab === 'articles' && (
        <div className="ab-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-900/50">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Today&apos;s Pick</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {articles.map((art) => (
                <tr key={art.id}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                    <Link to={`/article/${art.id}`} className="hover:underline">
                      {art.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{art.category}</td>
                  <td className="px-4 py-3 font-mono">{formatDisplayDate(art.publicationDate)}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        updatePublishedArticle(art.id, { isTodayHighlight: !art.isTodayHighlight })
                      }
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        art.isTodayHighlight
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      )}
                    >
                      {art.isTodayHighlight ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove "${art.title}" and its flashcards from public platform?`)) {
                          unpublishArticle(art.id, 'Removed by administrator');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" /> Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: Static GK */}
      {tab === 'static_gk' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewGK}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Static GK Topic
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {staticGkTopics.map((topic) => (
              <div key={topic.id} className="ab-card flex flex-col justify-between p-4 gap-3">
                <div>
                  <div className="mb-1.5 flex items-center gap-2">
                    <CategoryBadge category={topic.category} />
                    <ExamBadge relevance={topic.examRelevance} />
                    {!topic.isPublished && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold">
                        Draft
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-base font-bold text-slate-900 dark:text-white">
                    {topic.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {topic.studyNotes}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditGK(topic)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete "${topic.title}"?`)) deleteStaticGKTopic(topic.id);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Flashcards */}
      {tab === 'flashcards' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewFC}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Flashcard
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {flashcards.map((fc) => (
              <div key={fc.id} className="ab-card p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-navy-700 dark:text-sky-400" />
                    <CategoryBadge category={fc.category} />
                    <ExamBadge relevance={fc.examRelevance} />
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditFC(fc)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFlashcard(fc.id)}
                      className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">Q: {fc.question}</div>
                <div className="text-slate-600 dark:text-slate-300">A: {fc.answer}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Categories */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {categories.map((cat) => (
            <div key={cat.id} className="ab-card flex items-start justify-between gap-3 p-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{cat.name}</h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {cat.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateCategoryMeta({ ...cat, enabled: !cat.enabled })}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold',
                  cat.enabled
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                )}
              >
                {cat.enabled ? 'Enabled' : 'Hidden'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB: Users */}
      {tab === 'users' && (
        <div className="ab-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-900/50">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                    {u.displayName}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        u.role === 'admin'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      )}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={u.uid === currentUser.uid}
                      onClick={() => updateUserRole(u.uid, u.role === 'admin' ? 'user' : 'admin')}
                      className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700"
                    >
                      {u.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: Moderation Logs */}
      {tab === 'logs' && (
        <div className="ab-card divide-y divide-slate-100 dark:divide-slate-800">
          {moderationLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No moderation logs yet.</div>
          ) : (
            moderationLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-start justify-between gap-2 p-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <History className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {log.actorName}
                    </span>{' '}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-slate-800">
                      {log.action}
                    </span>{' '}
                    on <strong>{log.targetTitle}</strong>
                    {log.reason && (
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        Note: {log.reason}
                      </div>
                    )}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {formatRelativeDateTime(log.timestamp)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* REVIEW & EDIT SUBMISSION MODAL */}
      {reviewSub && editArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="ab-card max-h-[92vh] w-full max-w-4xl overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">
              <div>
                <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
                  Review Submission
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span>Contributor: {reviewSub.contributorName}</span>
                  {getSafeExternalUrl(reviewSub.sourceUrl) && (
                    <a
                      href={getSafeExternalUrl(reviewSub.sourceUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-navy-700 hover:underline dark:text-sky-300"
                    >
                      Verify original source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewSub(null)}
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reviewSub.article.uncertaintyFlags.length > 0 && (
              <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-200">
                <strong>AI Uncertainty Flags:</strong>
                <ul className="mt-1 list-disc pl-5">
                  {reviewSub.article.uncertaintyFlags.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Title</label>
                <input
                  type="text"
                  value={editArticle.title}
                  onChange={(e) => setEditArticle({ ...editArticle, title: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-semibold">Category</label>
                <select
                  value={editArticle.category}
                  onChange={(e) =>
                    setEditArticle({
                      ...editArticle,
                      category: e.target.value as CurrentAffairsCategory,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {CURRENT_AFFAIRS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold">Exam Relevance</label>
                <select
                  value={editArticle.examRelevance}
                  onChange={(e) =>
                    setEditArticle({ ...editArticle, examRelevance: e.target.value as ExamRelevance })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="Both">Both (AFCAT &amp; CDS)</option>
                  <option value="AFCAT">AFCAT</option>
                  <option value="CDS">CDS</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Why in News?</label>
                <textarea
                  rows={2}
                  value={editArticle.whyInNews}
                  onChange={(e) => setEditArticle({ ...editArticle, whyInNews: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Summary</label>
                <textarea
                  rows={3}
                  value={editArticle.summary}
                  onChange={(e) => setEditArticle({ ...editArticle, summary: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Key Highlights (one per line)</label>
                <textarea
                  rows={4}
                  value={editHighlights}
                  onChange={(e) => setEditHighlights(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            {/* Editable Flashcards */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Generated Flashcards ({editCards.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setEditCards((prev) => [
                      ...prev,
                      {
                        question: '',
                        answer: '',
                        category: editArticle.category,
                        examRelevance: editArticle.examRelevance,
                      },
                    ])
                  }
                  className="text-xs font-semibold text-navy-700 hover:underline dark:text-sky-300"
                >
                  + Add Card
                </button>
              </div>
              {editCards.map((fc, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-12 dark:border-slate-700"
                >
                  <input
                    type="text"
                    placeholder="Question"
                    value={fc.question}
                    onChange={(e) => {
                      const next = [...editCards];
                      next[idx] = { ...fc, question: e.target.value };
                      setEditCards(next);
                    }}
                    className="sm:col-span-5 rounded border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Answer"
                    value={fc.answer}
                    onChange={(e) => {
                      const next = [...editCards];
                      next[idx] = { ...fc, answer: e.target.value };
                      setEditCards(next);
                    }}
                    className="sm:col-span-6 rounded border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setEditCards((prev) => prev.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 flex items-center justify-center rounded text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Moderation Note / Rejection Reason */}
            <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-700">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={markHighlight}
                  onChange={(e) => setMarkHighlight(e.target.checked)}
                />
                Feature in &ldquo;Today&apos;s Important Current Affairs&rdquo;
              </label>

              <textarea
                rows={2}
                value={modReason}
                onChange={(e) => setModReason(e.target.value)}
                placeholder="Reason (required when rejecting or requesting changes)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={isModerating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" /> {isModerating ? 'Working...' : 'Reject'}
                </button>
                <button
                  type="button"
                  onClick={handleRequestChanges}
                  disabled={isModerating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <MessageSquareWarning className="h-3.5 w-3.5" /> {isModerating ? 'Working...' : 'Request Changes'}
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={isModerating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> {isModerating ? 'Working...' : 'Approve & Publish Live'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STATIC GK MODAL */}
      {gkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSaveGK}
            className="ab-card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                {gkEditId ? 'Edit Static GK Topic' : 'Create Static GK Topic'}
              </h2>
              <button type="button" onClick={() => setGkModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Title</label>
                <input
                  required
                  value={gkTitle}
                  onChange={(e) => setGkTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Category</label>
                <select
                  value={gkCategory}
                  onChange={(e) => setGkCategory(e.target.value as StaticGKCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {STATIC_GK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Exam Relevance</label>
                <select
                  value={gkExam}
                  onChange={(e) => setGkExam(e.target.value as ExamRelevance)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="Both">Both</option>
                  <option value="AFCAT">AFCAT</option>
                  <option value="CDS">CDS</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Subtopics (comma-separated)</label>
                <input
                  value={gkSubtopics}
                  onChange={(e) => setGkSubtopics(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">Study Notes</label>
                <textarea
                  rows={4}
                  required
                  value={gkNotes}
                  onChange={(e) => setGkNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold">
                  Important Facts (one per line, format: Label: Value)
                </label>
                <textarea
                  rows={3}
                  value={gkFactsText}
                  onChange={(e) => setGkFactsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={gkPublished}
                onChange={(e) => setGkPublished(e.target.checked)}
              />
              Published publicly
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGkModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Topic
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FLASHCARD MODAL */}
      {fcModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSaveFC} className="ab-card w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                {fcEditId ? 'Edit Flashcard' : 'Create Flashcard'}
              </h2>
              <button type="button" onClick={() => setFcModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold">Front (Question)</label>
              <textarea
                rows={2}
                required
                value={fcQuestion}
                onChange={(e) => setFcQuestion(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Back (Answer)</label>
              <textarea
                rows={2}
                required
                value={fcAnswer}
                onChange={(e) => setFcAnswer(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold">Category</label>
                <select
                  value={fcCategory}
                  onChange={(e) => setFcCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {Array.from(new Set([...CURRENT_AFFAIRS_CATEGORIES, ...STATIC_GK_CATEGORIES])).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Exam Relevance</label>
                <select
                  value={fcExam}
                  onChange={(e) => setFcExam(e.target.value as ExamRelevance)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="Both">Both</option>
                  <option value="AFCAT">AFCAT</option>
                  <option value="CDS">CDS</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFcModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Flashcard
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
