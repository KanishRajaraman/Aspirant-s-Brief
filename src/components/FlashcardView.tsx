import { Link } from 'react-router-dom';
import { Bookmark, Check, RotateCcw, ExternalLink } from 'lucide-react';
import type { Flashcard } from '../types';
import { useApp } from '../context/AppContext';
import { CategoryBadge, ExamBadge, SampleBadge } from './Badges';
import { cn } from '../lib/utils';

interface FlashcardViewProps {
  card: Pick<Flashcard, 'id' | 'question' | 'answer' | 'category' | 'examRelevance'> &
    Partial<Pick<Flashcard, 'sourceType' | 'articleId' | 'isSample'>>;
  flipped: boolean;
  onFlip: () => void;
  showActions?: boolean;
  compact?: boolean;
}

export function FlashcardView({
  card,
  flipped,
  onFlip,
  showActions = true,
  compact = false,
}: FlashcardViewProps) {
  const { isBookmarked, toggleBookmark, getFlashcardStatus, setFlashcardStatus } = useApp();
  const bookmarked = isBookmarked('flashcard', card.id);
  const status = getFlashcardStatus(card.id);

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={0}
        onClick={onFlip}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onFlip();
          }
        }}
        aria-label={flipped ? 'Show question' : 'Reveal answer'}
        className={cn(
          'perspective-1000 w-full cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-600 rounded-xl',
          compact ? 'h-56' : 'h-72 sm:h-80'
        )}
      >
        <div
          className={cn(
            'transform-style-3d relative h-full w-full transition-transform duration-300',
            flipped && 'rotate-y-180'
          )}
        >
          {/* Front */}
          <div className="ab-card backface-hidden absolute inset-0 flex flex-col justify-between p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Question
                </span>
                <CategoryBadge category={card.category} />
                <ExamBadge relevance={card.examRelevance} />
                {card.isSample && <SampleBadge />}
              </div>
              {status === 'learned' && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Learned
                </span>
              )}
              {status === 'needs_revision' && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  Needs Revision
                </span>
              )}
            </div>

            <div className="flex flex-1 items-center justify-center px-2 py-4 text-center">
              <p
                className={cn(
                  'font-serif font-semibold leading-snug text-slate-900 dark:text-slate-50',
                  compact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
                )}
              >
                {card.question}
              </p>
            </div>

            <div className="text-center text-xs text-slate-400">
              Click card or press <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-600">Space</kbd> to flip
            </div>
          </div>

          {/* Back */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-xl border border-navy-800 bg-navy-900 p-6 text-white shadow-sm dark:border-navy-600 dark:bg-navy-950">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                Answer
              </span>
              <span className="text-[11px] text-slate-300">{card.category}</span>
            </div>

            <div className="flex flex-1 items-center justify-center px-2 py-4 text-center">
              <p
                className={cn(
                  'font-medium leading-relaxed text-white',
                  compact ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
                )}
              >
                {card.answer}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Click to flip back</span>
              {card.sourceType === 'article' && card.articleId ? (
                <Link
                  to={`/article/${card.articleId}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 hover:underline"
                >
                  Open source brief
                  <ExternalLink className="h-3 w-3" />
                </Link>
              ) : card.sourceType === 'static_gk' ? (
                <Link
                  to="/static-gk"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 hover:underline"
                >
                  Static GK notes
                  <ExternalLink className="h-3 w-3" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {showActions && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFlashcardStatus(card.id, status === 'learned' ? null : 'learned')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                status === 'learned'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              )}
            >
              <Check className="h-3.5 w-3.5" />
              {status === 'learned' ? 'Learned' : 'Mark Learned'}
            </button>
            <button
              type="button"
              onClick={() =>
                setFlashcardStatus(card.id, status === 'needs_revision' ? null : 'needs_revision')
              }
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                status === 'needs_revision'
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              )}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Needs Revision
            </button>
          </div>

          <button
            type="button"
            onClick={() => toggleBookmark('flashcard', card.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
              bookmarked
                ? 'border-navy-800 bg-navy-50 text-navy-900 dark:border-navy-500 dark:bg-navy-900 dark:text-sky-200'
                : 'border-slate-200 bg-white text-slate-600 hover:text-navy-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            )}
          >
            <Bookmark className={cn('h-3.5 w-3.5', bookmarked && 'fill-current')} />
            {bookmarked ? 'Saved' : 'Save Card'}
          </button>
        </div>
      )}
    </div>
  );
}
