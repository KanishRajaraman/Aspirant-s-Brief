import type { BackendHealthStatus, ExtractAndProcessResult } from '../types';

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
