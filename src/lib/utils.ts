import type { DuplicateWarning, NewsSubmission, PublishedArticle } from '../types';
import { MONTH_NAMES } from './constants';

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'yclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'igshid',
  'si',
  'spm',
]);

export function normalizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return rawUrl.trim();
    }
    parsed.hash = '';
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      const lower = key.toLowerCase();
      if (TRACKING_PARAMS.has(lower) || lower.startsWith('utm_')) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((k) => parsed.searchParams.delete(k));
    parsed.searchParams.sort();
    let pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname) pathname = '/';
    parsed.pathname = pathname;
    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function getSafeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    return (u.protocol === 'http:' || u.protocol === 'https:') && Boolean(u.hostname.includes('.'));
  } catch {
    return false;
  }
}

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'and',
  'or',
  'by',
  'from',
  'is',
  'are',
  'was',
  'were',
  'as',
  'be',
  'its',
  'into',
  'over',
  'new',
  'india',
  'indian',
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

export function computeTitleSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  setA.forEach((w) => {
    if (setB.has(w)) intersection += 1;
  });
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function detectDuplicates(
  sourceUrl: string,
  title: string,
  published: PublishedArticle[],
  submissions: NewsSubmission[],
  excludeSubmissionId?: string
): DuplicateWarning[] {
  const normalized = normalizeUrl(sourceUrl);
  const warnings: DuplicateWarning[] = [];

  for (const art of published) {
    if (art.normalizedUrl === normalized) {
      warnings.push({
        type: 'exact_url',
        targetId: art.id,
        targetType: 'published',
        title: art.title,
        url: art.sourceUrl,
        similarityScore: 1,
      });
    } else if (title) {
      const score = computeTitleSimilarity(title, art.title);
      if (score >= 0.5) {
        warnings.push({
          type: 'similar_title',
          targetId: art.id,
          targetType: 'published',
          title: art.title,
          url: art.sourceUrl,
          similarityScore: Math.round(score * 100) / 100,
        });
      }
    }
  }

  for (const sub of submissions) {
    if (excludeSubmissionId && sub.id === excludeSubmissionId) continue;
    if (sub.status === 'Rejected' || sub.status === 'Processing Failed') continue;
    if (sub.normalizedUrl === normalized) {
      warnings.push({
        type: 'exact_url',
        targetId: sub.id,
        targetType: 'submission',
        title: sub.article.title,
        url: sub.sourceUrl,
        similarityScore: 1,
      });
    } else if (title) {
      const score = computeTitleSimilarity(title, sub.article.title);
      if (score >= 0.55) {
        warnings.push({
          type: 'similar_title',
          targetId: sub.id,
          targetType: 'submission',
          title: sub.article.title,
          url: sub.sourceUrl,
          similarityScore: Math.round(score * 100) / 100,
        });
      }
    }
  }

  return warnings.slice(0, 5);
}

export function formatDisplayDate(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const monthShort = MONTH_NAMES[(m - 1) % 12]?.slice(0, 3) ?? '';
  return `${d} ${monthShort} ${y}`;
}

export function formatFullDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRelativeDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getMonthYearKey(isoDate: string): string {
  return isoDate.slice(0, 7); // YYYY-MM
}

export function formatMonthYear(monthYearKey: string): string {
  const [y, m] = monthYearKey.split('-').map(Number);
  if (!y || !m) return monthYearKey;
  return `${MONTH_NAMES[m - 1] ?? ''} ${y}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
