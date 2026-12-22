import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  Calendar,
  Layers,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  CURRENT_AFFAIRS_CATEGORIES,
  MONTH_NAMES,
  PLATFORM_TODAY,
  SHORT_CATEGORY_LABELS,
} from '../lib/constants';
import { formatDisplayDate, formatMonthYear, getMonthYearKey, cn } from '../lib/utils';
import type { CurrentAffairsCategory, ExamRelevance } from '../types';
import { ArticleCard } from '../components/ArticleCard';

export function HomePage() {
  const { articles, flashcards, categories } = useApp();
  const navigate = useNavigate();

  const [selectedCategory, setSelectedCategory] = useState<'All' | CurrentAffairsCategory>('All');
  const [selectedExam, setSelectedExam] = useState<'All' | ExamRelevance>('All');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [quickQuery, setQuickQuery] = useState('');

  const enabledCategories = useMemo(() => {
    const enabledSet = new Set(categories.filter((c) => c.enabled).map((c) => c.name));
    return CURRENT_AFFAIRS_CATEGORIES.filter((c) => enabledSet.has(c));
  }, [categories]);

  const sortedArticles = useMemo(
    () =>
      [...articles].sort((a, b) =>
        b.publicationDate.localeCompare(a.publicationDate) || b.verifiedAt.localeCompare(a.verifiedAt)
      ),
    [articles]
  );

  const todayHighlights = useMemo(() => {
    const explicit = sortedArticles.filter(
      (a) => a.isTodayHighlight || a.publicationDate === PLATFORM_TODAY
    );
    return (explicit.length > 0 ? explicit : sortedArticles).slice(0, 3);
  }, [sortedArticles]);

  const availableYears = useMemo(() => {
    const years = new Set(sortedArticles.map((a) => a.publicationDate.slice(0, 4)).filter(Boolean));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [sortedArticles]);

  const archiveBuckets = useMemo(() => {
    const counts = new Map<string, number>();
    sortedArticles.forEach((a) => {
      const key = getMonthYearKey(a.publicationDate);
      if (key.length === 7) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, count]) => ({ key, label: formatMonthYear(key), count }));
  }, [sortedArticles]);

  const filteredArticles = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    return sortedArticles.filter((a) => {
      if (selectedCategory !== 'All' && a.category !== selectedCategory) return false;
      if (selectedExam !== 'All' && a.examRelevance !== 'Both' && a.examRelevance !== selectedExam) {
        return false;
      }
      if (selectedDate && a.publicationDate !== selectedDate) return false;
      if (selectedYear && !a.publicationDate.startsWith(selectedYear)) return false;
      if (selectedMonth) {
        const monthPart = a.publicationDate.slice(5, 7);
        if (monthPart !== selectedMonth) return false;
      }
      if (q) {
        const haystack = [
          a.title,
          a.summary,
          a.category,
          a.subcategory,
          ...a.keywords,
          ...a.organisations,
          ...a.countries,
          ...a.personalities,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [sortedArticles, selectedCategory, selectedExam, selectedDate, selectedMonth, selectedYear, quickQuery]);

  const hasFilters = Boolean(
    selectedCategory !== 'All' ||
      selectedExam !== 'All' ||
      selectedDate ||
      selectedMonth ||
      selectedYear ||
      quickQuery.trim()
  );

  const clearFilters = () => {
    setSelectedCategory('All');
    setSelectedExam('All');
    setSelectedDate('');
    setSelectedMonth('');
    setSelectedYear('');
    setQuickQuery('');
  };

  const handleSelectArchive = (monthYearKey: string) => {
    const [y, m] = monthYearKey.split('-');
    setSelectedYear(y || '');
    setSelectedMonth(m || '');
    setSelectedDate('');
    document.getElementById('latest-briefs')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-8">
      {/* Compact Header Strip — Today's Current Affairs */}
      <section aria-labelledby="today-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-navy-700 dark:text-sky-400">
              Daily Defence &amp; GS Briefing
            </p>
            <h1
              id="today-heading"
              className="mt-0.5 font-serif text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white"
            >
              Today&apos;s Important Current Affairs
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            <span className="font-mono">{formatDisplayDate(PLATFORM_TODAY)}</span>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span>{sortedArticles.length} verified briefs</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {todayHighlights.map((article) => (
            <ArticleCard key={article.id} article={article} featured />
          ))}
        </div>
      </section>

      {/* Main Content + Sidebar */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div id="latest-briefs" className="lg:col-span-8 xl:col-span-9 space-y-5">
          {/* Search + Filters */}
          <div className="ab-card p-4 space-y-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && quickQuery.trim()) {
                      navigate(`/search?q=${encodeURIComponent(quickQuery.trim())}`);
                    }
                  }}
                  placeholder="Filter briefs by title, keyword, organisation, or country..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-navy-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['All', 'AFCAT', 'CDS'] as const).map((exam) => (
                  <button
                    key={exam}
                    type="button"
                    onClick={() => setSelectedExam(exam)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                      selectedExam === exam
                        ? 'border-navy-900 bg-navy-900 text-white dark:border-navy-500 dark:bg-navy-600'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    )}
                  >
                    {exam === 'All' ? 'All Exams' : exam}
                  </button>
                ))}
              </div>
            </div>

            {/* Horizontal Category Strip */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  selectedCategory === 'All'
                    ? 'bg-navy-900 text-white dark:bg-sky-500 dark:text-navy-950'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                )}
              >
                All
              </button>
              {enabledCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    selectedCategory === cat
                      ? 'bg-navy-900 text-white dark:bg-sky-500 dark:text-navy-950'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  )}
                >
                  {SHORT_CATEGORY_LABELS[cat] || cat}
                </button>
              ))}
            </div>

            {/* Date / Month / Year filters */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Date Filter:
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  if (e.target.value) {
                    setSelectedMonth('');
                    setSelectedYear('');
                  }
                }}
                aria-label="Filter by exact date"
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              />

              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  if (e.target.value) setSelectedDate('');
                }}
                aria-label="Filter by month"
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="">All Months</option>
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={String(idx + 1).padStart(2, '0')}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value);
                  if (e.target.value) setSelectedDate('');
                }}
                aria-label="Filter by year"
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="">All Years</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Latest Verified Grid */}
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
              {selectedCategory === 'All' ? 'Latest Verified Briefs' : selectedCategory}
              <span className="ml-2 font-sans text-xs font-medium text-slate-500">
                ({filteredArticles.length})
              </span>
            </h2>
            <Link
              to="/current-affairs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:text-navy-600 dark:text-sky-300"
            >
              Full archive
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="ab-card p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No verified articles match your current filters.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-navy-600"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredArticles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <aside className="space-y-5 lg:col-span-4 xl:col-span-3">
          {/* Quick Flashcards Access */}
          <div className="ab-card p-5">
            <div className="flex items-center gap-2 text-navy-900 dark:text-sky-300">
              <Layers className="h-4 w-4" />
              <h3 className="text-sm font-bold">Quick Flashcard Revision</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Revise key dates, exercises, organisations, and Static GK with{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {flashcards.filter((f) => f.isPublished).length} verified flashcards
              </span>
              .
            </p>
            <Link
              to="/flashcards"
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-700 dark:bg-navy-600 dark:hover:bg-navy-500"
            >
              Start Revision
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Monthly Archive */}
          <div className="ab-card p-5">
            <div className="mb-3 flex items-center gap-2 text-navy-900 dark:text-sky-300">
              <Archive className="h-4 w-4" />
              <h3 className="text-sm font-bold">Monthly Archive</h3>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {archiveBuckets.map((bucket) => {
                const isActive =
                  selectedYear === bucket.key.slice(0, 4) &&
                  selectedMonth === bucket.key.slice(5, 7);
                return (
                  <li key={bucket.key}>
                    <button
                      type="button"
                      onClick={() => handleSelectArchive(bucket.key)}
                      className={cn(
                        'flex w-full items-center justify-between py-2 text-left text-xs transition-colors',
                        isActive
                          ? 'font-semibold text-navy-900 dark:text-sky-300'
                          : 'text-slate-600 hover:text-navy-900 dark:text-slate-300 dark:hover:text-white'
                      )}
                    >
                      <span>{bucket.label}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {bucket.count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Contribute URL Box */}
          <div className="ab-card border-navy-200/70 bg-navy-50/60 p-5 dark:border-navy-800 dark:bg-navy-950/50">
            <h3 className="text-sm font-bold text-navy-900 dark:text-white">
              Spotted Exam-Relevant News?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Submit just the article URL. AI structures the brief and flashcards; an admin verifies
              before publishing.
            </p>
            <Link
              to="/contribute"
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-navy-900 bg-white px-3 py-2 text-xs font-semibold text-navy-900 transition-colors hover:bg-navy-900 hover:text-white dark:border-navy-500 dark:bg-slate-900 dark:text-sky-200 dark:hover:bg-navy-600 dark:hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Contribute News URL
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
