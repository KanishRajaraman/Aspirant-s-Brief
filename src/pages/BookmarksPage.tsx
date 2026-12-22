import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ArticleCard } from '../components/ArticleCard';
import { FlashcardView } from '../components/FlashcardView';
import { CategoryBadge, ExamBadge } from '../components/Badges';
import { cn } from '../lib/utils';

export function BookmarksPage() {
  const { currentUser, bookmarks, articles, staticGkTopics, flashcards, toggleBookmark } = useApp();
  const [tab, setTab] = useState<'articles' | 'static_gk' | 'flashcards'>('articles');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  const userBookmarks = useMemo(
    () => (currentUser ? bookmarks.filter((b) => b.userId === currentUser.uid) : []),
    [bookmarks, currentUser]
  );

  const savedArticles = useMemo(() => {
    const ids = new Set(userBookmarks.filter((b) => b.itemType === 'article').map((b) => b.itemId));
    return articles.filter((a) => ids.has(a.id));
  }, [userBookmarks, articles]);

  const savedStatic = useMemo(() => {
    const ids = new Set(
      userBookmarks.filter((b) => b.itemType === 'static_gk').map((b) => b.itemId)
    );
    return staticGkTopics.filter((t) => ids.has(t.id));
  }, [userBookmarks, staticGkTopics]);

  const savedCards = useMemo(() => {
    const ids = new Set(
      userBookmarks.filter((b) => b.itemType === 'flashcard').map((b) => b.itemId)
    );
    return flashcards.filter((f) => ids.has(f.id));
  }, [userBookmarks, flashcards]);

  if (!currentUser) {
    return (
      <div className="ab-card mx-auto max-w-xl p-10 text-center space-y-3">
        <Bookmark className="mx-auto h-8 w-8 text-navy-700 dark:text-sky-400" />
        <h1 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
          Personal Bookmarks
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Sign in to save current affairs briefs, Static GK notes, and revision flashcards to your
          personal study list.
        </p>
        <Link
          to="/auth"
          className="inline-block rounded-lg bg-navy-900 px-5 py-2 text-xs font-semibold text-white hover:bg-navy-700"
        >
          Login / Create Account
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-navy-700 dark:text-sky-400">
          Personal Revision
        </p>
        <h1 className="mt-0.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
          Saved Bookmarks
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Quickly return to your bookmarked current affairs, Static GK topics, and flashcards.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {[
          { id: 'articles', label: `Current Affairs (${savedArticles.length})` },
          { id: 'static_gk', label: `Static GK (${savedStatic.length})` },
          { id: 'flashcards', label: `Flashcards (${savedCards.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              tab === item.id
                ? 'bg-navy-900 text-white dark:bg-navy-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'articles' &&
        (savedArticles.length === 0 ? (
          <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
            No current affairs bookmarked yet. Click the bookmark icon on any brief to save it here.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {savedArticles.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </div>
        ))}

      {tab === 'static_gk' &&
        (savedStatic.length === 0 ? (
          <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
            No Static GK topics saved yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedStatic.map((topic) => (
              <div key={topic.id} className="ab-card p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={topic.category} />
                    <ExamBadge relevance={topic.examRelevance} />
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBookmark('static_gk', topic.id)}
                    className="text-navy-800 hover:text-rose-600 dark:text-sky-300"
                    title="Remove bookmark"
                  >
                    <Bookmark className="h-4 w-4 fill-current" />
                  </button>
                </div>
                <Link
                  to={`/static-gk?category=${encodeURIComponent(topic.category)}`}
                  className="block font-serif text-lg font-bold text-slate-900 hover:text-navy-700 dark:text-white"
                >
                  {topic.title}
                </Link>
                <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {topic.studyNotes}
                </p>
                <Link
                  to={`/static-gk?category=${encodeURIComponent(topic.category)}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:underline dark:text-sky-300"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Read full notes
                </Link>
              </div>
            ))}
          </div>
        ))}

      {tab === 'flashcards' &&
        (savedCards.length === 0 ? (
          <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
            No flashcards saved yet. Click &ldquo;Save Card&rdquo; during revision to keep hard
            cards handy.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {savedCards.map((fc) => (
              <FlashcardView
                key={fc.id}
                card={fc}
                compact
                flipped={Boolean(flippedIds[fc.id])}
                onFlip={() =>
                  setFlippedIds((prev) => ({ ...prev, [fc.id]: !prev[fc.id] }))
                }
              />
            ))}
          </div>
        ))}
    </div>
  );
}
