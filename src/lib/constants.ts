import type { CategoryMeta, CurrentAffairsCategory, StaticGKCategory } from '../types';

export const CURRENT_AFFAIRS_CATEGORIES: CurrentAffairsCategory[] = [
  'Defence',
  'National Affairs',
  'International Affairs',
  'Economy',
  'Science and Technology',
  'Space',
  'Environment',
  'Sports',
  'Awards and Honours',
  'Appointments',
  'Government Schemes',
  'International Summits',
  'Reports and Indexes',
  'Important Days',
  'Books and Authors',
  'Polity',
];

export const HOMEPAGE_QUICK_CATEGORIES: Array<'All' | CurrentAffairsCategory> = [
  'All',
  'Defence',
  'National Affairs',
  'International Affairs',
  'Economy',
  'Science and Technology',
  'Space',
  'Environment',
  'Sports',
  'Awards and Honours',
  'Appointments',
  'Government Schemes',
  'International Summits',
  'Reports and Indexes',
  'Important Days',
  'Books and Authors',
  'Polity',
];

export const STATIC_GK_CATEGORIES: StaticGKCategory[] = [
  'Indian History',
  'World History',
  'Indian Geography',
  'World Geography',
  'Indian Polity',
  'Indian Economy',
  'General Science',
  'Defence Awareness',
  'Art and Culture',
  'Environment',
  'International Organisations',
  'Capitals and Currencies',
  'Important Days',
  'National and International Institutions',
];

export const DEFAULT_CATEGORIES_META: CategoryMeta[] = CURRENT_AFFAIRS_CATEGORIES.map((name, i) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name,
  description: getCategoryDescription(name),
  enabled: true,
  order: i + 1,
}));

function getCategoryDescription(name: CurrentAffairsCategory): string {
  const map: Record<CurrentAffairsCategory, string> = {
    Defence: 'Joint exercises, inductions, missiles, DRDO trials, commands, and defence policy.',
    'National Affairs': 'Major domestic developments, infrastructure, education, and governance.',
    'International Affairs': 'Bilateral ties, treaties, geopolitical events, and global cooperation.',
    Economy: 'RBI policy, budgets, trade, macroeconomic indicators, and banking reforms.',
    'Science and Technology': 'Emerging tech, AI, computing, biotechnology, and research milestones.',
    Space: 'ISRO missions, launch vehicles, satellites, and global space exploration.',
    Environment: 'Conservation, climate agreements, biodiversity, wetlands, and renewable energy.',
    Sports: 'Major tournaments, Indian medalists, venues, trophies, and sports awards.',
    'Awards and Honours': 'National awards, Gallantry honours, Nobel, literature, and global prizes.',
    Appointments: 'Constitutional, defence, diplomatic, and institutional leadership appointments.',
    'Government Schemes': 'Union ministries, flagship missions, eligibility, and targets.',
    'International Summits': 'G20, BRICS, SCO, QUAD, COP, ASEAN, and multilateral summits.',
    'Reports and Indexes': 'Global and national rankings, issuing bodies, and India’s rank.',
    'Important Days': 'National and international observances and official annual themes.',
    'Books and Authors': 'Notable books by Indian and global authors, biographies, and memoirs.',
    Polity: 'Supreme Court verdicts, amendments, bills, acts, and constitutional bodies.',
  };
  return map[name];
}

export const SHORT_CATEGORY_LABELS: Partial<Record<CurrentAffairsCategory, string>> = {
  'National Affairs': 'National',
  'International Affairs': 'International',
  'Science and Technology': 'Science & Tech',
  'Awards and Honours': 'Awards',
  'Government Schemes': 'Schemes',
  'International Summits': 'Summits',
  'Reports and Indexes': 'Reports',
  'Books and Authors': 'Books',
};

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const PLATFORM_TODAY = '2026-12-21';
