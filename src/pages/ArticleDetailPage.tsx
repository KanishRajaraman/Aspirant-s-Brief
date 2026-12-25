import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FolderPlus,
  Link2,
  Plus,
  Printer,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDisplayDate, formatRelativeDateTime, getSafeExternalUrl, cn } from '../lib/utils';
import { CategoryBadge, ExamBadge, SampleBadge, VerifiedBadge } from '../components/Badges';
import { FlashcardView } from '../components/FlashcardView';

export function ArticleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    currentUser,
    articles,
    flashcards,
    staticGkTopics,
    userNewsCollections,
    userNewsCollectionItems,
    saveUserNewsCollection,
    setNewsCollectionArticle,
    isBookmarked,
    toggleBookmark,
    notify,
  } = useApp();
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [selectedNewsGroupId, setSelectedNewsGroupId] = useState('');
  const [newNewsGroupName, setNewNewsGroupName] = useState('');
  const [showNewNewsGroup, setShowNewNewsGroup] = useState(false);
  const [updatingNewsGroup, setUpdatingNewsGroup] = useState(false);

  const article = useMemo(() => articles.find((a) => a.id === id), [articles, id]);

  const relatedCards = useMemo(
    () => flashcards.filter((fc) => fc.isPublished && fc.articleId === id),
    [flashcards, id]
  );

  const linkedStaticTopics = useMemo(() => {
    if (!article?.relatedStaticGKIds?.length) return [];
    return staticGkTopics.filter(
      (t) => t.isPublished && article.relatedStaticGKIds?.includes(t.id)
    );
  }, [article, staticGkTopics]);

  const myNewsGroups = useMemo(
    () =>
      currentUser
        ? userNewsCollections.filter((group) => group.ownerId === currentUser.uid)
        : [],
    [currentUser, userNewsCollections]
  );
  const isArticleInSelectedGroup = userNewsCollectionItems.some(
    (item) =>
      item.ownerId === currentUser?.uid &&
      item.collectionId === selectedNewsGroupId &&
      item.articleId === article?.id
  );

  useEffect(() => {
    if (!myNewsGroups.some((group) => group.id === selectedNewsGroupId)) {
      setSelectedNewsGroupId(myNewsGroups[0]?.id || '');
    }
  }, [myNewsGroups, selectedNewsGroupId]);

  if (!article) {
    return (
      <div className="ab-card mx-auto max-w-2xl p-10 text-center">
        <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
          Article Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          This brief may have been unpublished or the link is invalid.
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Homepage
        </Link>
      </div>
    );
  }

  const bookmarked = isBookmarked('article', article.id);
  const safeSourceUrl = getSafeExternalUrl(article.sourceUrl);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify('Article link copied to clipboard.', 'success');
    } catch {
      notify('Could not copy link automatically.', 'info');
    }
  };

  const handleCreateNewsGroup = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!article) return;
    try {
      const collectionId = await saveUserNewsCollection(newNewsGroupName);
      setSelectedNewsGroupId(collectionId);
      setNewNewsGroupName('');
      setShowNewNewsGroup(false);
      await setNewsCollectionArticle(collectionId, article.id, true);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not create this news group.', 'error');
    }
  };

  const handleToggleNewsGroupArticle = async () => {
    if (updatingNewsGroup || !selectedNewsGroupId) return;
    setUpdatingNewsGroup(true);
    try {
      await setNewsCollectionArticle(
        selectedNewsGroupId,
        article.id,
        !isArticleInSelectedGroup
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not update this group.', 'error');
    } finally {
      setUpdatingNewsGroup(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Breadcrumb & Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900 dark:text-slate-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Current Affairs
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => toggleBookmark('article', article.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
              bookmarked
                ? 'border-navy-900 bg-navy-50 text-navy-900 dark:border-navy-500 dark:bg-navy-900 dark:text-sky-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            )}
          >
            <Bookmark className={cn('h-3.5 w-3.5', bookmarked && 'fill-current')} />
            {bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Link2 className="h-3.5 w-3.5" /> Copy Link
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Print Sheet
          </button>
        </div>
      </div>

      <section className="no-print ab-card flex flex-wrap items-center gap-2 p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <FolderPlus className="h-4 w-4 text-navy-700 dark:text-sky-400" />
          Add to News Group
        </span>
        {currentUser ? (
          <>
            {myNewsGroups.length > 0 && (
              <>
                <select
                  value={selectedNewsGroupId}
                  onChange={(event) => setSelectedNewsGroupId(event.target.value)}
                  aria-label="Select a news group"
                  className="min-w-[150px] rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {myNewsGroups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleToggleNewsGroupArticle}
                  disabled={updatingNewsGroup}
                  className="rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-700 disabled:opacity-50 dark:bg-navy-600"
                >
                  {updatingNewsGroup
                    ? 'Saving…'
                    : isArticleInSelectedGroup
                      ? 'Remove from Group'
                      : 'Add Article'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowNewNewsGroup((shown) => !shown)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> New Group
            </button>
            <Link
              to="/bookmarks?tab=news_groups"
              className="text-xs font-semibold text-navy-800 hover:underline dark:text-sky-300"
            >
              Manage Groups
            </Link>
            {showNewNewsGroup && (
              <form onSubmit={handleCreateNewsGroup} className="flex min-w-[240px] flex-1 gap-2">
                <input
                  value={newNewsGroupName}
                  onChange={(event) => setNewNewsGroupName(event.target.value)}
                  maxLength={60}
                  required
                  aria-label="New news group name"
                  placeholder="Name your group"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white dark:bg-navy-600"
                >
                  Create &amp; Add
                </button>
              </form>
            )}
          </>
        ) : (
          <Link to="/auth" className="text-xs font-semibold text-navy-800 hover:underline dark:text-sky-300">
            Sign in to organize news privately
          </Link>
        )}
      </section>

      {/* Main Structured Article */}
      <article className="ab-card overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-6 sm:px-8 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <CategoryBadge category={article.category} />
            {article.subcategory && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                / {article.subcategory}
              </span>
            )}
            <ExamBadge relevance={article.examRelevance} />
            <VerifiedBadge />
            {article.isSample && <SampleBadge />}
          </div>

          <h1 className="font-serif text-2xl font-bold leading-tight text-slate-900 sm:text-3xl dark:text-white">
            {article.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Published: {formatDisplayDate(article.publicationDate)}
            </span>
            {article.eventDate && (
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Calendar className="h-3.5 w-3.5 text-navy-600 dark:text-sky-400" />
                Event Date: {formatDisplayDate(article.eventDate)}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-slate-400" />
              Contributor: {article.contributorName}
            </span>
          </div>
        </div>

        <div className="space-y-7 px-6 py-6 sm:px-8 sm:py-8">
          {/* Why in News */}
          <section className="rounded-lg border-l-4 border-l-navy-900 bg-navy-50/70 p-4 dark:border-l-sky-400 dark:bg-navy-950/60">
            <h2 className="text-xs font-bold uppercase tracking-wider text-navy-900 dark:text-sky-300">
              Why in News?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {article.whyInNews}
            </p>
          </section>

          {/* Concise Summary */}
          <section>
            <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
              Summary
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {article.summary}
            </p>
          </section>

          {/* Key Highlights */}
          <section>
            <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
              Key Highlights
            </h2>
            <ul className="mt-3 space-y-2">
              {article.keyHighlights.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700 dark:text-sky-400" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Important Facts and Figures */}
          {article.importantFacts.length > 0 && (
            <section>
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                Important Facts &amp; Figures
              </h2>
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {article.importantFacts.map((fact, idx) => (
                      <tr
                        key={idx}
                        className="odd:bg-slate-50/70 even:bg-white dark:odd:bg-slate-900/60 dark:even:bg-slate-900/20"
                      >
                        <th
                          scope="row"
                          className="w-2/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                        >
                          {fact.label}
                        </th>
                        <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">
                          {fact.value}
                          {fact.needsVerification && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              <AlertTriangle className="h-2.5 w-2.5" /> Check source
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Related Static GK */}
          {article.relatedStaticGK.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-700 dark:bg-slate-900/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-slate-900 dark:text-white">
                  <BookOpen className="h-4 w-4 text-navy-700 dark:text-sky-400" />
                  Related Static GK
                </h2>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Background context (separate from article text)
                </span>
              </div>
              <ul className="mt-3 space-y-2.5">
                {article.relatedStaticGK.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex flex-wrap items-start gap-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-700 dark:bg-sky-400" />
                    <span className="flex-1">{item.text}</span>
                    {item.category && (
                      <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
                        {item.category}
                      </span>
                    )}
                    {item.needsVerification && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        <AlertTriangle className="h-2.5 w-2.5" /> Verify GK
                      </span>
                    )}
                  </li>
                ))}
              </ul>

              {linkedStaticTopics.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <span className="text-[11px] font-semibold text-slate-500">Full Repository Notes:</span>
                  {linkedStaticTopics.map((topic) => (
                    <Link
                      key={topic.id}
                      to={`/static-gk?category=${encodeURIComponent(topic.category)}`}
                      className="text-xs font-semibold text-navy-800 hover:underline dark:text-sky-300"
                    >
                      {topic.title}
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Exam Relevance, Source & Verification Footer */}
          <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-700">
            <div className="space-y-2 text-xs">
              <div>
                <span className="font-semibold text-slate-500 dark:text-slate-400">Exam Relevance: </span>
                <ExamBadge relevance={article.examRelevance} className="ml-1" />
              </div>
              <div>
                <span className="font-semibold text-slate-500 dark:text-slate-400">Original Source: </span>
                {safeSourceUrl ? (
                  <a
                    href={safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-navy-800 hover:underline dark:text-sky-300"
                  >
                    {article.sourceDomain || safeSourceUrl}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-slate-500">Unavailable</span>
                )}
              </div>
              <div>
                <span className="font-semibold text-slate-500 dark:text-slate-400">Contributor: </span>
                <span className="text-slate-800 dark:text-slate-200">{article.contributorName}</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                Verified by Administrator
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                Reviewer: <span className="font-medium">{article.verifiedBy}</span>
              </p>
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {formatRelativeDateTime(article.verifiedAt)}
              </p>
            </div>
          </section>

          {/* Keywords */}
          {article.keywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                Tags:
              </span>
              {article.keywords.map((kw) => (
                <Link
                  key={kw}
                  to={`/search?q=${encodeURIComponent(kw)}`}
                  className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:border-navy-400 hover:text-navy-900 dark:border-slate-700 dark:text-slate-300 dark:hover:text-white"
                >
                  {kw}
                </Link>
              ))}
            </div>
          )}
        </div>
      </article>

      {/* Related Flashcards */}
      {relatedCards.length > 0 && (
        <section className="no-print space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
              Revision Flashcards ({relatedCards.length})
            </h2>
            <Link
              to="/flashcards"
              className="text-xs font-semibold text-navy-800 hover:underline dark:text-sky-300"
            >
              Open full flashcard deck →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {relatedCards.map((card) => (
              <FlashcardView
                key={card.id}
                card={card}
                compact
                flipped={Boolean(flippedIds[card.id])}
                onFlip={() =>
                  setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
