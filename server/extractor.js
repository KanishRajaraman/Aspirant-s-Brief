import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';
import { validateSafeExternalUrl, normalizeUrl, extractDomain } from './urlSecurity.js';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
const FETCH_TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 4;

const PAYWALL_MARKERS = [
  'subscribe to continue reading',
  'sign in to read the full article',
  'this article is for subscribers only',
  'exclusive to subscribers',
  'unlock this article',
  'please enable javascript and cookies',
  'you have reached your limit of free articles',
];

async function safeFetchHtml(initialUrl) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validated = await validateSafeExternalUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let res;
    try {
      res = await fetch(validated.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'AspirantsBriefBot/1.0 (+https://aspirantsbrief.local; Educational Current Affairs Extractor)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-IN,en;q=0.9',
        },
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw Object.assign(new Error('The source website timed out. Please try another accessible link.'), {
          code: 'FETCH_TIMEOUT',
        });
      }
      throw Object.assign(
        new Error('Could not reach the source website. It may be offline or blocking automated requests.'),
        { code: 'FETCH_FAILED' }
      );
    } finally {
      clearTimeout(timer);
    }

    // Handle safe manual redirects
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw Object.assign(new Error('Redirect response missing Location header.'), { code: 'FETCH_FAILED' });
      }
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    if (res.status === 401 || res.status === 403 || res.status === 451) {
      throw Object.assign(
        new Error(
          `Access to this article is restricted (HTTP ${res.status}). Respecting website access controls — please submit another publicly accessible news source.`
        ),
        { code: 'ACCESS_RESTRICTED' }
      );
    }
    if (res.status === 429) {
      throw Object.assign(
        new Error('The source website rate-limited requests (HTTP 429). Please try again later or submit an alternate source.'),
        { code: 'SOURCE_RATE_LIMITED' }
      );
    }
    if (!res.ok) {
      throw Object.assign(new Error(`Source returned HTTP ${res.status}. Please check the link or submit another source.`), {
        code: 'FETCH_FAILED',
      });
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      throw Object.assign(
        new Error('The submitted URL does not point to a readable HTML news article.'),
        { code: 'UNSUPPORTED_CONTENT_TYPE' }
      );
    }

    // Stream with size limit
    const reader = res.body?.getReader();
    if (!reader) {
      throw Object.assign(new Error('Unable to read response body from source URL.'), { code: 'FETCH_FAILED' });
    }
    const chunks = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BYTES) {
        await reader.cancel();
        throw Object.assign(new Error('Article page is too large to process safely (>5 MB).'), {
          code: 'CONTENT_TOO_LARGE',
        });
      }
      chunks.push(value);
    }
    const html = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
    return { html, finalUrl: validated.toString() };
  }

  throw Object.assign(new Error('Too many redirects while accessing the article URL.'), {
    code: 'TOO_MANY_REDIRECTS',
  });
}

function extractMeta(document) {
  const get = (selector) => document.querySelector(selector)?.getAttribute('content')?.trim() || '';
  return {
    ogTitle: get('meta[property="og:title"]'),
    siteName: get('meta[property="og:site_name"]'),
    author: get('meta[name="author"]') || get('meta[property="article:author"]'),
    publishedTime:
      get('meta[property="article:published_time"]') ||
      get('meta[name="publish-date"]') ||
      get('meta[name="pubdate"]') ||
      get('meta[itemprop="datePublished"]') ||
      document.querySelector('time[datetime]')?.getAttribute('datetime')?.trim() ||
      '',
    description: get('meta[property="og:description"]') || get('meta[name="description"]'),
  };
}

function cleanText(raw) {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Fetches and extracts clean readable text from a news URL.
 * Removes scripts, styles, nav, headers, footers, ads, and boilerplate.
 */
export async function extractArticleFromUrl(rawUrl) {
  const { html, finalUrl } = await safeFetchHtml(rawUrl);
  const dom = new JSDOM(html, { url: finalUrl });
  const { document } = dom.window;

  const meta = extractMeta(document);

  // Strip known noise, ads, navigation, scripts, forms before Readability
  const noiseSelectors = [
    'script',
    'style',
    'noscript',
    'iframe',
    'svg',
    'canvas',
    'form',
    'nav',
    'footer',
    'aside',
    '[role="navigation"]',
    '[role="complementary"]',
    '[aria-label*="advertisement" i]',
    '.advertisement',
    '.ad-container',
    '.ads',
    '.social-share',
    '.share-buttons',
    '.newsletter-signup',
    '.related-articles',
    '.comments',
    '#comments',
    '.cookie-banner',
  ];
  for (const sel of noiseSelectors) {
    document.querySelectorAll(sel).forEach((el) => el.remove());
  }

  const reader = new Readability(document);
  const parsed = reader.parse();

  const title = cleanText(parsed?.title || meta.ogTitle || document.title || '');
  const content = cleanText(parsed?.textContent || document.body?.textContent || '');
  const wordCount = content ? content.split(/\s+/).length : 0;

  // Guard against paywalls / empty JS-rendered shells
  const lowerContent = content.toLowerCase();
  const hitPaywallMarker = PAYWALL_MARKERS.some((marker) => lowerContent.includes(marker));
  if (hitPaywallMarker && wordCount < 260) {
    throw Object.assign(
      new Error(
        'This article appears to be behind a paywall or subscriber gate. Please submit a freely accessible source.'
      ),
      { code: 'PAYWALL_DETECTED' }
    );
  }

  if (wordCount < 60) {
    throw Object.assign(
      new Error(
        'Could not extract enough article text from this page (it may be paywalled, JS-only, or blocked). Please submit another accessible news article URL.'
      ),
      { code: 'INSUFFICIENT_CONTENT' }
    );
  }

  // Cap article text passed to Gemini to control tokens and latency
  const truncatedContent = content.slice(0, 18000);

  return {
    sourceUrl: finalUrl,
    normalizedUrl: normalizeUrl(finalUrl),
    sourceDomain: extractDomain(finalUrl),
    title,
    siteName: meta.siteName || parsed?.siteName || extractDomain(finalUrl),
    byline: parsed?.byline || meta.author || '',
    publishedTime: meta.publishedTime || '',
    excerpt: parsed?.excerpt || meta.description || '',
    wordCount,
    content: truncatedContent,
  };
}
