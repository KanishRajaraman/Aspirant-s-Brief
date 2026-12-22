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
} from './geminiProcessor.js';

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
    allowedHeaders: ['Content-Type', 'x-gemini-api-key'],
  })
);
app.use(express.json({ limit: '64kb' }));

// Global basic rate limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: 'RATE_LIMITED', error: 'Too many requests. Please slow down.' },
});
app.use('/api', apiLimiter);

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
