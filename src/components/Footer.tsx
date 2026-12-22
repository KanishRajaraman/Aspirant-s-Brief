import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="mt-14 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0d1726]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="font-serif text-base font-bold text-navy-900 dark:text-white">
            Aspirant&apos;s Brief
          </div>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Independent, community-driven Current Affairs and Static GK study platform for AFCAT
            and CDS aspirants. Every contribution is reviewed before publication.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <Link to="/info/about" className="hover:text-navy-900 dark:hover:text-white">
            About
          </Link>
          <Link to="/info/sources" className="hover:text-navy-900 dark:hover:text-white">
            Sources
          </Link>
          <Link to="/info/contact" className="hover:text-navy-900 dark:hover:text-white">
            Contact
          </Link>
          <Link to="/info/disclaimer" className="hover:text-navy-900 dark:hover:text-white">
            Disclaimer
          </Link>
        </nav>
      </div>
      <div className="border-t border-slate-100 py-3 text-center text-[11px] text-slate-400 dark:border-slate-800/70">
        © {new Date().getFullYear()} Aspirant&apos;s Brief · Not affiliated with UPSC, IAF, or
        Ministry of Defence.
      </div>
    </footer>
  );
}
