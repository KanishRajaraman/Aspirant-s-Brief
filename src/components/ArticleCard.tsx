import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Calendar } from 'lucide-react';
import type { PublishedArticle } from '../types';
import { useApp } from '../context/AppContext';
import { formatDisplayDate, cn } from '../lib/utils';
import { CategoryBadge, ExamBadge, SampleBadge, VerifiedBadge } from './Badges';

interface ArticleCardProps {
  article: PublishedArticle;
  featured?: boolean;
}

export function ArticleCard({ article, featured = false }: ArticleCardProps) {
  const { isBookmarked, toggleBookmark } = useApp();
  const bookmarked = isBookmarked('article', article.id);

  return (
    <article
      className={cn(
        'ab-card group flex h-full flex-col p-5 transition-colors hover:border-navy-600/40 dark:hover:border-navy-500/60',
        featured && 'border-l-4 border-l-navy-900 dark:border-l-navy-500'
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={article.category} />
          <ExamBadge relevance={article.examRelevance} />
          {article.isSample && <SampleBadge />}
        </div>
        <button
          type="button"
          onClick={() => toggleBookmark('article', article.id)}
          aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark article'}
          className={cn(
            'rounded-md p-1.5 transition-colors',
            bookmarked
              ? 'bg-navy-50 text-navy-900 dark:bg-navy-800 dark:text-amber-300'
              : 'text-slate-400 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          )}
        >
          <Bookmark className={cn('h-4 w-4', bookmarked && 'fill-current')} />
        </button>
      </div>

      <Link to={`/article/${article.id}`} className="block">
        <h3 className="font-serif text-lg font-semibold leading-snug text-slate-900 transition-colors group-hover:text-navy-700 dark:text-slate-50 dark:group-hover:text-sky-300">
          {article.title}
        </h3>
      </Link>

      <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {article.summary}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1 font-mono">
            <Calendar className="h-3.5 w-3.5" />
            {formatDisplayDate(article.publicationDate)}
          </span>
          <VerifiedBadge />
        </div>

        <Link
          to={`/article/${article.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:text-navy-600 dark:text-sky-300 dark:hover:text-sky-200"
        >
          Read brief
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
