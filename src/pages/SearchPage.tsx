import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Layers, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRENT_AFFAIRS_CATEGORIES, MONTH_NAMES } from '../lib/constants';
import type { ExamRelevance } from '../types';
import { ArticleCard } from '../components/ArticleCard';
import { CategoryBadge, ExamBadge } from '../components/Badges';
import { cn } from '../lib/utils';

export function SearchPage() {
  const { articles, staticGkTopics, flashcards } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [tab, setTab] = useState<'all' | 'articles' | 'static_gk' | 'flashcards'>('all');
  const [category, setCategory] = useState('All');
  const [exam, setExam] = useState<'All' | ExamRelevance>('All');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    if (paramQ !== query) setQuery(paramQ);
  }, [searchParams]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim()) setSearchParams({ q: val });
    else {
      searchParams.delete('q');
      setSearchParams(searchParams);
    }
  };

  const q = query.trim().toLowerCase();

  const matchedArticles = useMemo(() => {
    return articles.filter((a) => {
      if (category !== 'All' && a.category !== category) return false;
      if (exam !== 'All' && a.examRelevance !== 'Both' && a.examRelevance !== exam) return false;
      if (date && a.publicationDate !== date) return false;
      if (year && !a.publicationDate.startsWith(year)) return false;
      if (month && a.publicationDate.slice(5, 7) !== month) return false;
      if (!q) return true;
      const hay = [
        a.title,
        a.summary,
        a.whyInNews,
        a.category,
        a.subcategory,
        ...a.keywords,
        ...a.organisations,
        ...a.personalities,
        ...a.countries,
        ...a.keyHighlights,
        ...a.importantFacts.map((f) => `${f.label} ${f.value}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [articles, category, exam, date, month, year, q]);

  const matchedStaticGK = useMemo(() => {
    return staticGkTopics
      .filter((t) => t.isPublished)
      .filter((t) => {
        if (exam !== 'All' && t.examRelevance !== 'Both' && t.examRelevance !== exam) return false;
        if (!q) return true;
        const hay = [
          t.title,
          t.category,
          t.studyNotes,
          ...t.subtopics,
          ...t.importantFacts.map((f) => `${f.label} ${f.value}`),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
  }, [staticGkTopics, exam, q]);

  const matchedFlashcards = useMemo(() => {
    return flashcards
      .filter((f) => f.isPublished)
      .filter((f) => {
        if (category !== 'All' && f.category !== category) return false;
        if (exam !== 'All' && f.examRelevance !== 'Both' && f.examRelevance !== exam) return false;
        if (year && !f.publicationDate.startsWith(year)) return false;
        if (month && f.publicationDate.slice(5, 7) !== month) return false;
        if (!q) return true;
        return `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q);
      });
  }, [flashcards, category, exam, month, year, q]);

  const years = useMemo(
    () =>
      Array.from(new Set(articles.map((a) => a.publicationDate.slice(0, 4)).filter(Boolean))).sort(
        (a, b) => b.localeCompare(a)
      ),
    [articles]
  );

  const totalMatches = matchedArticles.length + matchedStaticGK.length + matchedFlashcards.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
          Global Search
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Search across article titles, keywords, organisations, personalities, countries, Static
          GK notes, and flashcards.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="ab-card p-4 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="e.g. ISRO, Malabar, RBI, Article 32, Ramsar, Param Vir Chakra..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 focus:border-navy-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleQueryChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="All">All Categories</option>
            {CURRENT_AFFAIRS_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={exam}
            onChange={(e) => setExam(e.target.value as 'All' | ExamRelevance)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="All">All Exams</option>
            <option value="AFCAT">AFCAT</option>
            <option value="CDS">CDS</option>
          </select>

          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (e.target.value) {
                setMonth('');
                setYear('');
              }
            }}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />

          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Months</option>
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={String(i + 1).padStart(2, '0')}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {[
          { id: 'all', label: `All (${totalMatches})` },
          { id: 'articles', label: `Current Affairs (${matchedArticles.length})` },
          { id: 'static_gk', label: `Static GK (${matchedStaticGK.length})` },
          { id: 'flashcards', label: `Flashcards (${matchedFlashcards.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              tab === t.id
                ? 'bg-navy-900 text-white dark:bg-navy-600'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Results */}
      {totalMatches === 0 ? (
        <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
          No results found for &ldquo;{query}&rdquo;. Try broader keywords or clear filters.
        </div>
      ) : (
        <div className="space-y-8">
          {(tab === 'all' || tab === 'articles') && matchedArticles.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                Current Affairs ({matchedArticles.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {matchedArticles.map((art) => (
                  <ArticleCard key={art.id} article={art} />
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'static_gk') && matchedStaticGK.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-slate-900 dark:text-white">
                <BookOpen className="h-4 w-4 text-navy-700 dark:text-sky-400" />
                Static GK ({matchedStaticGK.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {matchedStaticGK.map((topic) => (
                  <Link
                    key={topic.id}
                    to={`/static-gk?category=${encodeURIComponent(topic.category)}`}
                    className="ab-card block p-4 transition-colors hover:border-navy-500"
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <CategoryBadge category={topic.category} />
                      <ExamBadge relevance={topic.examRelevance} />
                    </div>
                    <h3 className="font-serif text-base font-bold text-slate-900 dark:text-white">
                      {topic.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {topic.studyNotes}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'flashcards') && matchedFlashcards.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-slate-900 dark:text-white">
                <Layers className="h-4 w-4 text-navy-700 dark:text-sky-400" />
                Flashcards ({matchedFlashcards.length})
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {matchedFlashcards.map((fc) => (
                  <div key={fc.id} className="ab-card p-4 text-xs space-y-1.5">
                    <div className="flex items-center gap-2">
                      <CategoryBadge category={fc.category} />
                      <ExamBadge relevance={fc.examRelevance} />
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Q: {fc.question}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">A: {fc.answer}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
