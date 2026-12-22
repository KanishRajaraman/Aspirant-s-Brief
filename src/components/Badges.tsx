import { CheckCircle2, AlertTriangle, Clock, XCircle, Loader2, ShieldCheck } from 'lucide-react';
import type { ExamRelevance, SubmissionStatus } from '../types';
import { cn } from '../lib/utils';

export function ExamBadge({ relevance, className }: { relevance: ExamRelevance; className?: string }) {
  const styles: Record<ExamRelevance, string> = {
    AFCAT:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    CDS: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    Both: 'bg-navy-50 text-navy-900 border-navy-100 dark:bg-navy-900/60 dark:text-navy-100 dark:border-navy-700',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wide',
        styles[relevance],
        className
      )}
    >
      {relevance === 'Both' ? 'AFCAT & CDS' : relevance}
    </span>
  );
}

export function CategoryBadge({ category, className }: { category: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200',
        className
      )}
    >
      {category}
    </span>
  );
}

export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
      title="Verified by administrator"
    >
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      {!compact && <span>Verified</span>}
    </span>
  );
}

export function SampleBadge() {
  return (
    <span
      className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300"
      title="Clearly labelled sample development content"
    >
      Sample
    </span>
  );
}

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  const map: Record<
    SubmissionStatus,
    { label: string; classes: string; icon: React.ReactNode }
  > = {
    Processing: {
      label: 'Processing',
      classes: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
      icon: <Loader2 className="h-3 w-3 animate-spin" />,
    },
    'Pending Verification': {
      label: 'Pending Verification',
      classes:
        'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      icon: <Clock className="h-3 w-3" />,
    },
    Approved: {
      label: 'Approved',
      classes:
        'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    Rejected: {
      label: 'Rejected',
      classes:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      icon: <XCircle className="h-3 w-3" />,
    },
    'Changes Required': {
      label: 'Changes Required',
      classes:
        'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
      icon: <AlertTriangle className="h-3 w-3" />,
    },
    'Processing Failed': {
      label: 'Processing Failed',
      classes:
        'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      icon: <XCircle className="h-3 w-3" />,
    },
  };

  const entry = map[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        entry.classes
      )}
    >
      {entry.icon}
      {entry.label}
    </span>
  );
}
