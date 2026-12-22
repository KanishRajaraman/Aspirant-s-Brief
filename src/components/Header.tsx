import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Menu,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { cn, formatFullDate } from '../lib/utils';

export function Header() {
  const { currentUser, isAdmin, submissions } = useApp();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const pendingCount = isAdmin
    ? submissions.filter((s) => s.status === 'Pending Verification').length
    : 0;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setMobileOpen(false);
  };

  const navItems = [
    { to: '/', label: 'Home', end: true },
    { to: '/current-affairs', label: 'Current Affairs' },
    { to: '/static-gk', label: 'Static GK' },
    { to: '/flashcards', label: 'Flashcards' },
    { to: '/contribute', label: 'Contribute' },
    { to: '/bookmarks', label: 'Bookmarks' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0d1726]/95">
      {/* Top bar: Brand, Search, Date, Theme, Contribute, Profile */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white shadow-xs dark:bg-navy-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 3L4 6.5V12c0 4.5 3.4 8.4 8 9.5 4.6-1.1 8-5 8-9.5V6.5L12 3z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M8.5 11.5L11 14l4.5-4.5"
                stroke="#93c5fd"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="font-serif text-lg font-bold tracking-tight text-navy-900 dark:text-white">
              Aspirant&apos;s Brief
            </div>
            <div className="hidden text-[10px] font-medium uppercase tracking-widest text-slate-500 sm:block dark:text-slate-400">
              AFCAT &amp; CDS Current Affairs
            </div>
          </div>
        </Link>

        {/* Global Search Bar */}
        <form onSubmit={handleSearch} className="hidden max-w-md flex-1 md:flex">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search articles, Static GK, organisations, countries..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-navy-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-navy-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900"
            />
          </div>
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <span className="hidden text-xs font-medium text-slate-500 xl:inline dark:text-slate-400">
            {formatFullDate()}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            to="/contribute"
            className="hidden items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-700 sm:inline-flex dark:bg-navy-600 dark:hover:bg-navy-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Contribute
          </Link>

          <Link
            to={currentUser ? '/profile' : '/auth'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <User className="h-3.5 w-3.5" />
            <span className="hidden max-w-[110px] truncate sm:inline">
              {currentUser ? (currentUser.displayName || currentUser.email || 'User').split(' ')[0] : 'Login'}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Desktop Sub-navigation bar */}
      <nav
        aria-label="Primary navigation"
        className="hidden border-t border-slate-100 bg-slate-50/70 lg:block dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'text-navy-900 dark:text-sky-300'
                      : 'text-slate-600 hover:text-navy-900 dark:text-slate-300 dark:hover:text-white'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {item.to === '/bookmarks' && <Bookmark className="h-3.5 w-3.5" />}
                    {item.label}
                    {isActive && (
                      <span className="absolute bottom-0 left-3.5 right-3.5 h-0.5 rounded-full bg-navy-900 dark:bg-sky-400" />
                    )}
                  </>
                )}
              </NavLink>
            ))}

            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(
                    'relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'text-navy-900 dark:text-sky-300'
                      : 'text-amber-700 hover:text-navy-900 dark:text-amber-300 dark:hover:text-white'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Shield className="h-3.5 w-3.5" />
                    Admin
                    {pendingCount > 0 && (
                      <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
                        {pendingCount}
                      </span>
                    )}
                    {isActive && (
                      <span className="absolute bottom-0 left-3.5 right-3.5 h-0.5 rounded-full bg-navy-900 dark:bg-sky-400" />
                    )}
                  </>
                )}
              </NavLink>
            )}
          </div>

          <span className="text-[11px] text-slate-500 xl:hidden dark:text-slate-400">
            {formatFullDate()}
          </span>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 lg:hidden dark:border-slate-800 dark:bg-[#0d1726]">
          <form onSubmit={handleSearch} className="mb-3 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search current affairs & Static GK..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </form>
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-medium',
                    isActive
                      ? 'bg-navy-50 text-navy-900 dark:bg-navy-900/70 dark:text-sky-200'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
              >
                <span className="inline-flex items-center gap-2">
                  <Shield className="h-4 w-4" /> Admin Dashboard
                </span>
                {pendingCount > 0 && (
                  <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </NavLink>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
