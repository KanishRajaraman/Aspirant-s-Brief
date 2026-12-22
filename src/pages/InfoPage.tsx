import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export function InfoPage() {
  const { section } = useParams<{ section: string }>();

  const content: Record<string, { title: string; subtitle: string; body: string[] }> = {
    about: {
      title: "About Aspirant's Brief",
      subtitle: 'Focused Current Affairs & Static GK for AFCAT and CDS',
      body: [
        "Aspirant's Brief is a clean, distraction-free study platform designed specifically for AFCAT and CDS written examination aspirants.",
        'Core principle: User submits a news article URL → AI extracts and structures exam-relevant study notes & flashcards → Administrator verifies every fact before publication.',
        'Every article separates current affairs facts from related Static GK background notes and links directly to its original source URL.',
      ],
    },
    sources: {
      title: 'Sources & Editorial Standards',
      subtitle: 'How articles are collected and verified',
      body: [
        'Contributors may submit publicly accessible news URLs from credible outlets such as PIB, ISRO, DRDO, RBI, MEA, The Hindu, Indian Express, and official government portals.',
        'Paywalled or access-restricted sources are skipped automatically — Aspirant’s Brief never bypasses paywalls or fabricates content from a URL alone.',
        'Full copyrighted articles are not reproduced. Only concise, paraphrased, examination-oriented summaries, bullet highlights, and factual flashcards are stored.',
      ],
    },
    contact: {
      title: 'Contact & Corrections',
      subtitle: 'Report factual inaccuracies or contribute feedback',
      body: [
        'Notice a factual error, outdated Static GK note, or broken source link? Administrators review every correction promptly and log moderation actions.',
        'For production deployments, configure your project contact email in this page (e.g., editors@yourdomain.org).',
      ],
    },
    disclaimer: {
      title: 'Disclaimer',
      subtitle: 'Independent educational platform',
      body: [
        "Aspirant's Brief is an independent educational tool and is NOT affiliated with, endorsed by, or officially connected to UPSC, the Indian Air Force (IAF), Indian Army, Indian Navy, or the Ministry of Defence.",
        'Sample entries shown while Firebase credentials are unconfigured are clearly marked with a "Sample" badge for demonstration and format reference.',
        'Aspirants should always cross-verify official examination notifications, dates, and syllabi from upsc.gov.in and afcat.cdac.in.',
      ],
    },
  };

  const entry = content[section || 'about'] || content.about;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900 dark:text-slate-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
      </Link>

      <div className="ab-card p-8 space-y-4">
        <div className="flex items-center gap-2 text-navy-700 dark:text-sky-400">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">{entry.subtitle}</span>
        </div>
        <h1 className="font-serif text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
          {entry.title}
        </h1>
        <div className="space-y-3 pt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {entry.body.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
