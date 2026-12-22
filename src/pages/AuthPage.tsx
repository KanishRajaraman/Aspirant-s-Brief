import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, Shield, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cn } from '../lib/utils';

export function AuthPage() {
  const {
    mode,
    currentUser,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    sendPasswordReset,
    loginDemoRole,
  } = useApp();
  const navigate = useNavigate();

  const [view, setView] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (currentUser) {
    navigate('/profile', { replace: true });
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (view === 'login') {
        await loginWithEmail(email, password);
        navigate('/profile');
      } else if (view === 'register') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters long.');
        }
        await registerWithEmail(name, email, password);
        navigate('/profile');
      } else {
        await sendPasswordReset(email);
        setView('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 py-4">
      <div className="text-center">
        <h1 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
          {view === 'login'
            ? 'Sign in to Aspirant’s Brief'
            : view === 'register'
              ? 'Create Aspirant Account'
              : 'Reset Password'}
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Contribute news URLs, bookmark briefs, and save flashcard revision progress.
        </p>
      </div>

      <div className="ab-card p-6 space-y-5">
        {view !== 'reset' && (
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setView('login');
                setError('');
              }}
              className={cn(
                'rounded-md py-1.5 text-xs font-semibold transition-colors',
                view === 'login'
                  ? 'bg-white text-navy-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500'
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setView('register');
                setError('');
              }}
              className={cn(
                'rounded-md py-1.5 text-xs font-semibold transition-colors',
                view === 'register'
                  ? 'bg-white text-navy-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500'
              )}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {view === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Singh"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          {view !== 'reset' && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                {view === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setView('reset');
                      setError('');
                    }}
                    className="text-[11px] font-medium text-navy-700 hover:underline dark:text-sky-300"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={mode === 'firebase' ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-navy-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-navy-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 disabled:opacity-60 dark:bg-navy-600 dark:hover:bg-navy-500"
          >
            {loading
              ? 'Please wait...'
              : view === 'login'
                ? 'Sign In'
                : view === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        {view === 'reset' && (
          <button
            type="button"
            onClick={() => setView('login')}
            className="w-full text-center text-xs font-medium text-navy-700 hover:underline dark:text-sky-300"
          >
            ← Back to Sign In
          </button>
        )}

        {view !== 'reset' && mode === 'firebase' && (
          <>
            <div className="relative flex items-center justify-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-700" />
              <span className="bg-white px-2 text-[11px] uppercase text-slate-400 dark:bg-[#111c2d]">
                or
              </span>
              <div className="w-full border-t border-slate-200 dark:border-slate-700" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Continue with Google
            </button>
          </>
        )}

        {/* Clearly labelled Local Sample Mode demo accounts — NEVER shown in Firebase mode */}
        {mode === 'local' && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-4 space-y-2.5 dark:border-amber-800/70 dark:bg-amber-950/40">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
              Local Sample Mode — Quick Preview Accounts
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              Firebase Auth is not configured yet. Use these sample accounts to explore both
              aspirant and administrator workflows (hidden automatically in production Firebase
              mode).
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  loginDemoRole('user');
                  navigate('/profile');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <User className="h-3.5 w-3.5" /> Aspirant Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  loginDemoRole('admin');
                  navigate('/admin');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-700"
              >
                <Shield className="h-3.5 w-3.5" /> Admin Demo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
