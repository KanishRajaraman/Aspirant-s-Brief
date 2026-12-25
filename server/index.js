import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { extractArticleFromUrl } from './extractor.js';
import {
  getGeminiModelName,
  isGeminiConfigured,
  processArticleWithGemini,
  processNewsPdfWithGemini,
} from './geminiProcessor.js';
import { verifyNewsImportAdmin } from './firebaseAdminAuth.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy.'));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-firebase-api-key',
      'x-gemini-api-key',
    ],
  })
);
// Global basic rate limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: 'RATE_LIMITED', error: 'Too many requests. Please slow down.' },
});
// Stricter rate limit for AI processing & external URL fetching
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // max 20 AI extractions per IP per hour
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'AI_RATE_LIMITED',
    error: 'Hourly AI extraction limit reached (20 requests/hour). Please try again later.',
  },
});

app.use('/api', apiLimiter);
app.use('/api/process-news-pdf', aiLimiter);
app.use('/api/process-news-pdf', express.json({ limit: '12mb' }));
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    online: true,
    geminiConfigured: isGeminiConfigured(),
    geminiModel: getGeminiModelName(),
    message: isGeminiConfigured()
      ? `Backend online — server default key available, or enter your own Gemini API key below.`
      : 'Backend online — enter your Gemini API key below to process articles (never stored on server).',
  });
});

/**
 * Validates URL safely (SSRF protected), extracts readable article text,
 * and processes it with Gemini API into structured JSON + flashcards.
 * Accepts the user's own Gemini API key via the `x-gemini-api-key` header
 * (never logged, persisted, or returned).
 * Never fabricates article content from a URL alone if extraction fails.
 */
app.post('/api/extract-and-process', aiLimiter, async (req, res) => {
  const { url } = req.body || {};
  const userApiKeyRaw = req.get('x-gemini-api-key');
  const userApiKey = typeof userApiKeyRaw === 'string' ? userApiKeyRaw.trim() : '';

  if (userApiKey && (userApiKey.length < 15 || userApiKey.length > 256 || /\s/.test(userApiKey))) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_API_KEY',
      error: 'The provided Gemini API key format looks invalid. Paste the key with no spaces.',
    });
  }

  if (!userApiKey && !isGeminiConfigured()) {
    return res.status(400).json({
      success: false,
      code: 'GEMINI_KEY_REQUIRED',
      error: 'Please enter your Gemini API key to process this article URL.',
    });
  }

  if (!url || typeof url !== 'string') {
    return res.status(400).json({
      success: false,
      code: 'INVALID_URL',
      error: 'Request body must include a valid "url" string.',
    });
  }

  let extracted;
  try {
    extracted = await extractArticleFromUrl(url);
  } catch (err) {
    const code = err?.code || 'EXTRACTION_FAILED';
    const status = ['INVALID_URL', 'INVALID_PROTOCOL', 'BLOCKED_PORT', 'BLOCKED_HOST', 'BLOCKED_IP'].includes(
      code
    )
      ? 400
      : code === 'ACCESS_RESTRICTED' || code === 'PAYWALL_DETECTED'
        ? 422
        : 502;

    return res.status(status).json({
      success: false,
      sourceUrl: url,
      normalizedUrl: url,
      sourceDomain: '',
      code,
      error: err?.message || 'Unable to extract article content from this URL.',
    });
  }

  const extractedMeta = {
    title: extracted.title,
    siteName: extracted.siteName,
    byline: extracted.byline,
    publishedTime: extracted.publishedTime,
    wordCount: extracted.wordCount,
  };

  try {
    const { article, flashcards, aiModel } = await processArticleWithGemini(extracted, {
      apiKey: userApiKey,
    });
    return res.json({
      success: true,
      sourceUrl: extracted.sourceUrl,
      normalizedUrl: extracted.normalizedUrl,
      sourceDomain: extracted.sourceDomain,
      extractedMeta,
      article,
      flashcards,
      aiModel,
    });
  } catch (err) {
    const code = err?.code || 'AI_PROCESSING_FAILED';
    const status =
      code === 'GEMINI_KEY_REQUIRED' || code === 'INVALID_API_KEY'
        ? 401
        : code === 'GEMINI_NOT_CONFIGURED'
          ? 503
          : code === 'AI_QUOTA_EXCEEDED'
            ? 429
            : 502;
    return res.status(status).json({
      success: false,
      sourceUrl: extracted.sourceUrl,
      normalizedUrl: extracted.normalizedUrl,
      sourceDomain: extracted.sourceDomain,
      extractedMeta,
      code,
      error: err?.message || 'AI processing failed.',
    });
  }
});

app.post('/api/process-news-pdf', async (req, res) => {
  const authorization = req.get('authorization') || '';
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) {
    return res.status(401).json({
      success: false,
      code: 'AUTH_REQUIRED',
      error: 'Sign in with an administrator account to import a PDF.',
    });
  }

  try {
    const isAdmin = await verifyNewsImportAdmin(
      tokenMatch[1],
      req.get('x-firebase-api-key') || ''
    );
    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_ACCESS_REQUIRED',
        error: 'Only administrators can process news documents.',
      });
    }
  } catch (err) {
    if (err?.code === 'auth/invalid-id-token') {
      return res.status(401).json({
        success: false,
        code: 'INVALID_AUTH',
        error: 'Your sign-in has expired. Sign in again and retry.',
      });
    }
    if (err?.code === 'admin-auth/configuration') {
      return res.status(503).json({
        success: false,
        code: 'ADMIN_AUTH_UNAVAILABLE',
        error: 'Firebase web configuration is missing from this request.',
      });
    }
    console.error('News document admin authentication failed:', err);
    return res.status(503).json({
      success: false,
      code: 'ADMIN_AUTH_UNAVAILABLE',
      error: 'Admin verification is unavailable. Check the backend Firebase credentials and project configuration.',
    });
  }

  const { pdfBase64 } = req.body || {};
  if (typeof pdfBase64 !== 'string' || pdfBase64.length === 0 || pdfBase64.length > 11_200_000) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_PDF',
      error: 'Upload a PDF smaller than 8 MB.',
    });
  }

  const pdfBytes = Buffer.from(pdfBase64, 'base64');
  if (
    pdfBytes.length === 0 ||
    pdfBytes.length > 8 * 1024 * 1024 ||
    pdfBytes.toString('base64').replace(/=+$/, '') !== pdfBase64.replace(/=+$/, '') ||
    pdfBytes.subarray(0, 5).toString('ascii') !== '%PDF-'
  ) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_PDF',
      error: 'The uploaded file is not a valid PDF under 8 MB.',
    });
  }

  const userApiKeyRaw = req.get('x-gemini-api-key');
  const userApiKey = typeof userApiKeyRaw === 'string' ? userApiKeyRaw.trim() : '';
  if (userApiKey && (userApiKey.length < 15 || userApiKey.length > 256 || /\s/.test(userApiKey))) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_API_KEY',
      error: 'The provided Gemini API key format looks invalid.',
    });
  }
  if (!userApiKey && !isGeminiConfigured()) {
    return res.status(400).json({
      success: false,
      code: 'GEMINI_KEY_REQUIRED',
      error: 'Configure GEMINI_API_KEY on the backend or enter your Gemini API key.',
    });
  }

  try {
    const { articles, aiModel } = await processNewsPdfWithGemini(pdfBase64, {
      apiKey: userApiKey,
    });
    return res.json({ success: true, articles, aiModel });
  } catch (err) {
    const code = err?.code || 'AI_PROCESSING_FAILED';
    const status =
      code === 'GEMINI_KEY_REQUIRED' || code === 'INVALID_API_KEY'
        ? 401
        : code === 'GEMINI_NOT_CONFIGURED'
          ? 503
          : code === 'AI_QUOTA_EXCEEDED'
            ? 429
            : 502;
    return res.status(status).json({
      success: false,
      code,
      error: err?.message || 'Unable to process the PDF.',
    });
  }
});

// Fallback 404
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'API endpoint not found.' });
});

app.listen(PORT, () => {
  console.log(`[Aspirant's Brief API] Running on http://localhost:${PORT}`);
  console.log(
    `[Aspirant's Brief API] Gemini configured: ${isGeminiConfigured() ? `YES (${getGeminiModelName()})` : 'NO — set GEMINI_API_KEY in .env'}`
  );
});
