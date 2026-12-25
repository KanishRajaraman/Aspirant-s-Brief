import type {
  ArticleStructuredContent,
  BackendHealthStatus,
  ExtractAndProcessResult,
  ProcessNewsDocumentResult,
} from '../types';
import { auth } from './firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function checkBackendHealth(): Promise<BackendHealthStatus> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { method: 'GET' });
    if (!res.ok) {
      return {
        online: false,
        geminiConfigured: false,
        message: 'Backend API responded with an error.',
      };
    }
    const data = (await res.json()) as BackendHealthStatus;
    return data;
  } catch {
    return {
      online: false,
      geminiConfigured: false,
      message: 'Backend extraction server is not running. Start it with `npm run dev:server` (or `npm run dev:all`).',
    };
  }
}

export async function extractAndProcessUrl(
  url: string,
  userGeminiApiKey?: string
): Promise<ExtractAndProcessResult> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (userGeminiApiKey && userGeminiApiKey.trim()) {
      headers['x-gemini-api-key'] = userGeminiApiKey.trim();
    }
    const res = await fetch(`${API_BASE}/api/extract-and-process`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ url }),
    });
    const data = (await res.json()) as ExtractAndProcessResult;
    return data;
  } catch {
    return {
      success: false,
      sourceUrl: url,
      normalizedUrl: url,
      sourceDomain: '',
      code: 'BACKEND_OFFLINE',
      error:
        'Could not reach the backend extraction server. Start it with `npm run dev:server` (or `npm run dev:all`) and try again.',
    };
  }
}

export async function processNewsPdf(
  file: File,
  userGeminiApiKey?: string
): Promise<{ articles: ArticleStructuredContent[]; aiModel?: string }> {
  if (
    !file.name.toLowerCase().endsWith('.pdf') ||
    (file.type !== '' && file.type !== 'application/pdf')
  ) {
    throw new Error('Choose a PDF document.');
  }
  if (file.size === 0 || file.size > 8 * 1024 * 1024) {
    throw new Error('The PDF must be smaller than 8 MB.');
  }

  const firebaseUser = auth?.currentUser;
  if (!firebaseUser) {
    throw new Error('Sign in with an administrator Firebase account to import a PDF.');
  }

  const pdfBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Could not read the selected PDF.'));
        return;
      }
      const separator = reader.result.indexOf(',');
      if (separator < 0) {
        reject(new Error('Could not encode the selected PDF.'));
        return;
      }
      resolve(reader.result.slice(separator + 1));
    };
    reader.onerror = () => reject(new Error('Could not read the selected PDF.'));
    reader.readAsDataURL(file);
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${await firebaseUser.getIdToken()}`,
  };
  const firebaseApiKey = auth?.app.options.apiKey;
  if (!firebaseApiKey) {
    throw new Error('Firebase web API configuration is missing.');
  }
  headers['x-firebase-api-key'] = firebaseApiKey;
  if (userGeminiApiKey?.trim()) {
    headers['x-gemini-api-key'] = userGeminiApiKey.trim();
  }

  const response = await fetch(`${API_BASE}/api/process-news-pdf`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ pdfBase64 }),
  });
  const data = (await response.json()) as ProcessNewsDocumentResult;
  if (!response.ok || !data.success || !data.articles?.length) {
    throw new Error(data.error || 'The PDF did not contain any processable news items.');
  }

  return { articles: data.articles, aiModel: data.aiModel };
}
