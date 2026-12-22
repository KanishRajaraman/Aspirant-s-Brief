import React from 'react';
import { Database, RotateCcw } from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { ToastContainer } from './ToastContainer';
import { useApp } from '../context/AppContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { mode, resetLocalSampleData } = useApp();

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {mode === 'local' && (
        <div className="no-print border-b border-amber-200/80 bg-amber-50/90 px-4 py-1.5 text-center text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
            <Database className="h-3 w-3 shrink-0" />
            <span>
              <strong>Local Sample Mode</strong> — Firebase credentials not configured yet. Showing
              labelled sample data synced across tabs in real time. Add <code>VITE_FIREBASE_*</code>{' '}
              &amp; optionally a default <code>GEMINI_API_KEY</code> in <code>.env</code> (users
              can also supply their own key on Contribute).
            </span>
            <button
              type="button"
              onClick={resetLocalSampleData}
              className="inline-flex items-center gap-1 underline hover:opacity-80"
            >
              <RotateCcw className="h-2.5 w-2.5" /> Reset sample data
            </button>
          </span>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <Footer />
      <ToastContainer />
    </div>
  );
}
