import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, BookOpen, ChevronRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STATIC_GK_CATEGORIES } from '../lib/constants';
import type { StaticGKCategory } from '../types';
import { ExamBadge, SampleBadge } from '../components/Badges';
import { FlashcardView } from '../components/FlashcardView';
import { cn } from '../lib/utils';

export function StaticGKPage() {
  const { staticGkTopics, articles, flashcards, isBookmarked, toggleBookmark } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = (searchParams.get('category') as StaticGKCategory | null) || 'All';

  const [selectedCategory, setSelectedCategory] = useState<'All' | StaticGKCategory>(
    STATIC_GK_CATEGORIES.includes(initialCat as StaticGKCategory)
      ? (initialCat as StaticGKCategory)
      : 'All'
  );
  const [query, setQuery] = useState('');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  const publishedTopics = useMemo(
    () => staticGkTopics.filter((t) => t.isPublished),
    [staticGkTopics]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedTopics.filter((topic) => {
      if (selectedCategory !== 'All' && topic.category !== selectedCategory) return false;
      if (q) {
        const hay = [
          topic.title,
          topic.category,
          topic.studyNotes,
          ...topic.subtopics,
          ...topic.importantFacts.map((f) => `${f.label} ${f.value}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publishedTopics, selectedCategory, query]);

  const handleSelectCategory = (cat: 'All' | StaticGKCategory) => {
    setSelectedCategory(cat);
    if (cat === 'All') {
      searchParams.delete('category');
      setSearchParams(searchParams);
    } else {
      setSearchParams({ category: cat });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-navy-700 dark:text-sky-400">
          Structured Reference
        </p>
        <h1 className="mt-0.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
          Static GK Repository
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          High-yield AFCAT &amp; CDS revision notes organised across all 14 core subjects, linked
          with related current affairs and flashcards.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Category Sidebar */}
        <aside className="lg:col-span-3">
          <div className="ab-card p-3 space-y-2 lg:sticky lg:top-28">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Static GK..."
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs focus:border-navy-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible no-scrollbar">
              <button
                type="button"
                onClick={() => handleSelectCategory('All')}
                className={cn(
                  'shrink-0 flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                  selectedCategory === 'All'
                    ? 'bg-navy-900 text-white dark:bg-navy-600'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                <span>All Subjects</span>
                <span className="ml-2 font-mono text-[10px] opacity-80">
                  {publishedTopics.length}
                </span>
              </button>
              {STATIC_GK_CATEGORIES.map((cat) => {
                const count = publishedTopics.filter((t) => t.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={cn(
                      'shrink-0 flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                      selectedCategory === cat
                        ? 'bg-navy-900 text-white dark:bg-navy-600'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    )}
                  >
                    <span>{cat}</span>
                    <span className="ml-2 font-mono text-[10px] opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Topics Content */}
        <div className="space-y-5 lg:col-span-9">
          {filtered.length === 0 ? (
            <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
              No Static GK notes found in this category yet. Administrators can publish new topics
              from the Admin Dashboard.
            </div>
          ) : (
            filtered.map((topic) => {
              const bookmarked = isBookmarked('static_gk', topic.id);
              const linkedArticles = articles.filter((a) => topic.relatedArticleIds.includes(a.id));
              const topicCards = flashcards.filter(
                (fc) => fc.isPublished && fc.staticGkId === topic.id
              );

              return (
                <article key={topic.id} className="ab-card p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-900 dark:bg-navy-900/70 dark:text-sky-200">
                          <BookOpen className="h-3 w-3" /> {topic.category}
                        </span>
                        <ExamBadge relevance={topic.examRelevance} />
                        {topic.isSample && <SampleBadge />}
                      </div>
                      <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
                        {topic.title}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleBookmark('static_gk', topic.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors',
                        bookmarked
                          ? 'border-navy-800 bg-navy-50 text-navy-900 dark:border-navy-500 dark:bg-navy-900 dark:text-sky-200'
                          : 'border-slate-200 text-slate-600 hover:text-navy-900 dark:border-slate-700 dark:text-slate-300'
                      )}
                    >
                      <Bookmark className={cn('h-3.5 w-3.5', bookmarked && 'fill-current')} />
                      {bookmarked ? 'Saved' : 'Save'}
                    </button>
                  </div>

                  {/* Subtopics */}
                  {topic.subtopics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {topic.subtopics.map((st) => (
                        <span
                          key={st}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Study Notes */}
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {topic.studyNotes}
                  </p>

                  {/* Important Facts */}
                  {topic.importantFacts.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {topic.importantFacts.map((fact, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900/60"
                        >
                          <div className="font-semibold text-slate-500 dark:text-slate-400">
                            {fact.label}
                          </div>
                          <div className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                            {fact.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Related Current Affairs */}
                  {linkedArticles.length > 0 && (
                    <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Related Current Affairs
                      </div>
                      <ul className="space-y-1">
                        {linkedArticles.map((art) => (
                          <li key={art.id}>
                            <Link
                              to={`/article/${art.id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-navy-800 hover:underline dark:text-sky-300"
                            >
                              <ChevronRight className="h-3.5 w-3.5" /> {art.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Embedded Flashcards */}
                  {topicCards.length > 0 && (
                    <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Revision Flashcards ({topicCards.length})
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {topicCards.map((fc) => (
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
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
