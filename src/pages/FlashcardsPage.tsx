import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTH_NAMES } from '../lib/constants';
import { FlashcardView } from '../components/FlashcardView';
import { PersonalFlashcardsPanel } from '../components/PersonalFlashcardsPanel';
import type { ExamRelevance } from '../types';

export function FlashcardsPage() {
  const {
    currentUser,
    flashcards,
    userFlashcards,
    getFlashcardStatus,
    isBookmarked,
  } = useApp();

  const publishedCards = useMemo(() => flashcards.filter((f) => f.isPublished), [flashcards]);
  const personalCardCount = userFlashcards.filter(
    (card) => card.ownerId === currentUser?.uid
  ).length;

  const [tab, setTab] = useState<'shared' | 'personal'>('shared');
  const [category, setCategory] = useState('All');
  const [exam, setExam] = useState<'All' | ExamRelevance>('All');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'unseen' | 'learned' | 'needs_revision' | 'bookmarked'
  >('all');
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const availableCategories = useMemo(
    () => Array.from(new Set(publishedCards.map((c) => c.category))).sort(),
    [publishedCards]
  );

  const availableYears = useMemo(
    () =>
      Array.from(
        new Set(publishedCards.map((c) => c.publicationDate.slice(0, 4)).filter(Boolean))
      ).sort((a, b) => b.localeCompare(a)),
    [publishedCards]
  );

  const filtered = useMemo(() => {
    const base = publishedCards.filter((card) => {
      if (category !== 'All' && card.category !== category) return false;
      if (exam !== 'All' && card.examRelevance !== 'Both' && card.examRelevance !== exam) {
        return false;
      }
      if (year && !card.publicationDate.startsWith(year)) return false;
      if (month && card.publicationDate.slice(5, 7) !== month) return false;

      if (statusFilter === 'bookmarked' && !isBookmarked('flashcard', card.id)) return false;
      if (statusFilter === 'learned' && getFlashcardStatus(card.id) !== 'learned') return false;
      if (statusFilter === 'needs_revision' && getFlashcardStatus(card.id) !== 'needs_revision') {
        return false;
      }
      if (statusFilter === 'unseen' && getFlashcardStatus(card.id)) return false;
      return true;
    });

    if (!shuffledOrder) return base;
    const orderMap = new Map(shuffledOrder.map((id, i) => [id, i]));
    return [...base].sort((a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999));
  }, [publishedCards, category, exam, month, year, statusFilter, shuffledOrder, getFlashcardStatus, isBookmarked]);

  // Clamp index when filters change
  useEffect(() => {
    if (index >= filtered.length) setIndex(0);
    setFlipped(false);
  }, [filtered.length, category, exam, month, year, statusFilter]);

  const currentCard = filtered[index];

  // Progress counts over currently filtered deck
  const learnedCount = filtered.filter((c) => getFlashcardStatus(c.id) === 'learned').length;
  const revisionCount = filtered.filter((c) => getFlashcardStatus(c.id) === 'needs_revision').length;
  const progressPct = filtered.length > 0 ? Math.round((learnedCount / filtered.length) * 100) : 0;

  const goPrev = () => {
    if (filtered.length === 0) return;
    setFlipped(false);
    setIndex((i) => (i - 1 + filtered.length) % filtered.length);
  };

  const goNext = () => {
    if (filtered.length === 0) return;
    setFlipped(false);
    setIndex((i) => (i + 1) % filtered.length);
  };

  const handleShuffle = () => {
    const ids = filtered.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setIndex(0);
    setFlipped(false);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tab !== 'shared') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && filtered.length > 0) {
        setFlipped(false);
        setIndex((i) => (i + 1) % filtered.length);
      } else if (e.key === 'ArrowLeft' && filtered.length > 0) {
        setFlipped(false);
        setIndex((i) => (i - 1 + filtered.length) % filtered.length);
      }
      else if (e.key === ' ') {
        e.preventDefault();
        setFlipped((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, filtered.length]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-navy-700 dark:text-sky-400">
            Active Recall
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
            Revision Flashcards
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {tab === 'shared'
              ? 'Verified question-and-answer cards generated from approved Current Affairs and Static GK.'
              : 'Create your own flashcards and organize them into private decks.'}
          </p>
        </div>

        {tab === 'shared' && <button
          type="button"
          onClick={handleShuffle}
          disabled={filtered.length < 2}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <Shuffle className="h-3.5 w-3.5" /> Shuffle Deck
        </button>}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('shared')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'shared'
              ? 'bg-navy-900 text-white dark:bg-navy-600'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Shared Flashcards ({publishedCards.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('personal')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
            tab === 'personal'
              ? 'bg-navy-900 text-white dark:bg-navy-600'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          My Flashcards ({personalCardCount})
        </button>
      </div>

      {tab === 'personal' ? (
        <PersonalFlashcardsPanel />
      ) : (
        <>
      {/* Filters */}
      <div className="ab-card grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3 lg:grid-cols-5">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Category"
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="All">All Categories</option>
          {availableCategories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={exam}
          onChange={(e) => setExam(e.target.value as 'All' | ExamRelevance)}
          aria-label="Exam"
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="All">All Exams</option>
          <option value="AFCAT">AFCAT</option>
          <option value="CDS">CDS</option>
        </select>

        <select
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          aria-label="Month"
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
          aria-label="Year"
          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All Years</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(
              e.target.value as 'all' | 'unseen' | 'learned' | 'needs_revision' | 'bookmarked'
            )
          }
          aria-label="Progress filter"
          className="col-span-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-1 dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All Status</option>
          <option value="unseen">Unreviewed</option>
          <option value="learned">Learned</option>
          <option value="needs_revision">Needs Revision</option>
          <option value="bookmarked">Bookmarked</option>
        </select>
      </div>

      {/* Progress Bar */}
      <div className="ab-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Deck Progress: {learnedCount} / {filtered.length} Learned ({progressPct}%)
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Needs revision: <strong className="text-amber-600 dark:text-amber-400">{revisionCount}</strong>
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Card Deck */}
      {!currentCard ? (
        <div className="ab-card p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No flashcards match your current filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-center font-mono text-xs font-medium text-slate-500">
            Card {index + 1} of {filtered.length}
          </div>

          <FlashcardView
            card={currentCard}
            flipped={flipped}
            onFlip={() => setFlipped((v) => !v)}
          />

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={goPrev}
              disabled={filtered.length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>

            <span className="hidden text-[11px] text-slate-400 sm:inline">
              Use ← / → arrow keys to navigate
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={filtered.length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 disabled:opacity-40 dark:bg-navy-600 dark:hover:bg-navy-500"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
