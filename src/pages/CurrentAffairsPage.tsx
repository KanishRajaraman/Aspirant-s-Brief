import { useMemo, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRENT_AFFAIRS_CATEGORIES, MONTH_NAMES } from '../lib/constants';
import { formatMonthYear, getMonthYearKey, cn } from '../lib/utils';
import type { CurrentAffairsCategory, ExamRelevance } from '../types';
import { ArticleCard } from '../components/ArticleCard';

export function CurrentAffairsPage() {
  const { articles } = useApp();
  const [category, setCategory] = useState<'All' | CurrentAffairsCategory>('All');
  const [exam, setExam] = useState<'All' | ExamRelevance>('All');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [date, setDate] = useState('');
  const [query, setQuery] = useState('');

  const years = useMemo(
    () =>
      Array.from(new Set(articles.map((a) => a.publicationDate.slice(0, 4)).filter(Boolean))).sort(
        (a, b) => b.localeCompare(a)
      ),
    [articles]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...articles]
      .sort((a, b) => b.publicationDate.localeCompare(a.publicationDate))
      .filter((a) => {
        if (category !== 'All' && a.category !== category) return false;
        if (exam !== 'All' && a.examRelevance !== 'Both' && a.examRelevance !== exam) return false;
        if (date && a.publicationDate !== date) return false;
        if (year && !a.publicationDate.startsWith(year)) return false;
        if (month && a.publicationDate.slice(5, 7) !== month) return false;
        if (q) {
          const hay = [
            a.title,
            a.summary,
            a.category,
            ...a.keywords,
            ...a.organisations,
            ...a.countries,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [articles, category, exam, date, month, year, query]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    filtered.forEach((a) => {
      const k = getMonthYearKey(a.publicationDate);
      const list = map.get(k) || [];
      list.push(a);
      map.set(k, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const hasFilters = Boolean(category !== 'All' || exam !== 'All' || month || year || date || query);

  const reset = () => {
    setCategory('All');
    setExam('All');
    setMonth('');
    setYear('');
    setDate('');
    setQuery('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-navy-700 dark:text-sky-400">
          Verified Archive
        </p>
        <h1 className="mt-0.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
          Current Affairs Repository
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Browse all administrator-verified current affairs grouped chronologically by month and year.
        </p>
      </div>

      {/* Filters bar */}
      <div className="ab-card p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, keywords, organisations..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-navy-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'All' | CurrentAffairsCategory)}
            aria-label="Category filter"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="All">All Categories (16)</option>
            {CURRENT_AFFAIRS_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              if (e.target.value) setDate('');
            }}
            aria-label="Month filter"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
            onChange={(e) => {
              setYear(e.target.value);
              if (e.target.value) setDate('');
            }}
            aria-label="Year filter"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">All Years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'AFCAT', 'CDS'] as const).map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setExam(ex)}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors',
                  exam === ex
                    ? 'border-navy-900 bg-navy-900 text-white dark:border-navy-500 dark:bg-navy-600'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                )}
              >
                {ex === 'All' ? 'All Exams' : ex}
              </button>
            ))}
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
              aria-label="Specific date filter"
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            />
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>{filtered.length} result(s)</span>
            {hasFilters && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline dark:text-rose-400"
              >
                <X className="h-3.5 w-3.5" /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grouped Archive */}
      {groupedByMonth.length === 0 ? (
        <div className="ab-card p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No articles found for the selected criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByMonth.map(([monthKey, items]) => (
            <section key={monthKey}>
              <div className="mb-3 flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
                <Calendar className="h-4 w-4 text-navy-700 dark:text-sky-400" />
                <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                  {formatMonthYear(monthKey)}
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {items.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {items.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
