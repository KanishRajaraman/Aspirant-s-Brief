import type { Timestamp } from 'firebase/firestore';

export type ExamRelevance = 'AFCAT' | 'CDS' | 'Both';

export type UserRole = 'user' | 'admin';
export type UserDataTimestamp = string | Timestamp;

export type SubmissionStatus =
  | 'Processing'
  | 'Pending Verification'
  | 'Approved'
  | 'Rejected'
  | 'Changes Required'
  | 'Processing Failed';

export type CurrentAffairsCategory =
  | 'Defence'
  | 'National Affairs'
  | 'International Affairs'
  | 'Economy'
  | 'Science and Technology'
  | 'Space'
  | 'Environment'
  | 'Sports'
  | 'Awards and Honours'
  | 'Appointments'
  | 'Government Schemes'
  | 'International Summits'
  | 'Reports and Indexes'
  | 'Important Days'
  | 'Books and Authors'
  | 'Polity';

export type StaticGKCategory =
  | 'Indian History'
  | 'World History'
  | 'Indian Geography'
  | 'World Geography'
  | 'Indian Polity'
  | 'Indian Economy'
  | 'General Science'
  | 'Defence Awareness'
  | 'Art and Culture'
  | 'Environment'
  | 'International Organisations'
  | 'Capitals and Currencies'
  | 'Important Days'
  | 'National and International Institutions';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  createdAt: string;
  isDemo?: boolean;
}

export interface FactFigure {
  label: string;
  value: string;
  needsVerification?: boolean;
}

export interface StaticGKLinkItem {
  text: string;
  category?: StaticGKCategory;
  needsVerification: boolean;
}

export interface FlashcardDraft {
  question: string;
  answer: string;
  category: string;
  examRelevance: ExamRelevance;
}

export interface ArticleStructuredContent {
  title: string;
  category: CurrentAffairsCategory;
  subcategory: string;
  publicationDate: string; // YYYY-MM-DD
  eventDate?: string; // YYYY-MM-DD or ''
  whyInNews: string;
  summary: string;
  keyHighlights: string[];
  importantFacts: FactFigure[];
  relatedStaticGK: StaticGKLinkItem[];
  examRelevance: ExamRelevance;
  keywords: string[];
  organisations: string[];
  personalities: string[];
  countries: string[];
  uncertaintyFlags: string[];
}

export interface PublishedArticle extends ArticleStructuredContent {
  id: string;
  sourceUrl: string;
  normalizedUrl: string;
  sourceDomain: string;
  contributorId: string;
  contributorName: string;
  verificationStatus: 'Approved';
  verifiedBy: string;
  verifiedAt: string;
  createdAt: string;
  updatedAt: string;
  isTodayHighlight?: boolean;
  isSample?: boolean;
  submissionId?: string;
  relatedStaticGKIds?: string[];
}

export interface DuplicateWarning {
  type: 'exact_url' | 'similar_title';
  targetId: string;
  targetType: 'published' | 'submission';
  title: string;
  url: string;
  similarityScore: number;
}

export interface NewsSubmission {
  id: string;
  sourceUrl: string;
  normalizedUrl: string;
  sourceDomain: string;
  contributorId: string;
  contributorName: string;
  contributorEmail: string;
  status: SubmissionStatus;
  article: ArticleStructuredContent;
  flashcards: FlashcardDraft[];
  duplicateWarnings: DuplicateWarning[];
  rejectionReason?: string;
  changeRequestNote?: string;
  errorMessage?: string;
  aiModel?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  publishedArticleId?: string;
  isSample?: boolean;
}

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  category: string;
  examRelevance: ExamRelevance;
  sourceType: 'article' | 'static_gk';
  articleId?: string;
  articleTitle?: string;
  staticGkId?: string;
  staticGkTitle?: string;
  publicationDate: string; // YYYY-MM-DD
  createdAt: string;
  isPublished: boolean;
  isSample?: boolean;
}

export interface UserFlashcardDeck {
  id: string;
  ownerId: string;
  name: string;
  createdAt: UserDataTimestamp;
  updatedAt: UserDataTimestamp;
}

export interface UserFlashcard {
  id: string;
  ownerId: string;
  deckId: string;
  question: string;
  answer: string;
  category: string;
  examRelevance: ExamRelevance;
  createdAt: UserDataTimestamp;
  updatedAt: UserDataTimestamp;
}

export interface UserNewsCollection {
  id: string;
  ownerId: string;
  name: string;
  createdAt: UserDataTimestamp;
  updatedAt: UserDataTimestamp;
}

export interface UserNewsCollectionItem {
  id: string;
  ownerId: string;
  collectionId: string;
  articleId: string;
  addedAt: UserDataTimestamp;
}

export interface StaticGKTopic {
  id: string;
  category: StaticGKCategory;
  title: string;
  subtopics: string[];
  studyNotes: string; // concise structured notes
  importantFacts: { label: string; value: string }[];
  examRelevance: ExamRelevance;
  relatedArticleIds: string[];
  isPublished: boolean;
  needsVerification?: boolean;
  updatedAt: string;
  updatedBy: string;
  isSample?: boolean;
}

export interface BookmarkItem {
  id: string; // `${userId}_${itemType}_${itemId}`
  userId: string;
  itemType: 'article' | 'static_gk' | 'flashcard';
  itemId: string;
  createdAt: string;
}

export type FlashcardReviewStatus = 'learned' | 'needs_revision';

export interface FlashcardProgressItem {
  id: string; // `${userId}_${flashcardId}`
  userId: string;
  flashcardId: string;
  status: FlashcardReviewStatus;
  updatedAt: string;
}

export interface CategoryMeta {
  id: string;
  name: CurrentAffairsCategory;
  description: string;
  enabled: boolean;
  order: number;
}

export interface ModerationLog {
  id: string;
  action:
    | 'approve_submission'
    | 'reject_submission'
    | 'request_changes'
    | 'edit_submission'
    | 'unpublish_article'
    | 'update_article'
    | 'create_article_from_document'
    | 'create_static_gk'
    | 'update_static_gk'
    | 'delete_static_gk'
    | 'update_flashcard'
    | 'delete_flashcard'
    | 'create_flashcard'
    | 'update_category'
    | 'update_user_role';
  targetType: 'submission' | 'article' | 'static_gk' | 'flashcard' | 'category' | 'user';
  targetId: string;
  targetTitle: string;
  actorId: string;
  actorName: string;
  reason?: string;
  timestamp: string;
}

export interface BackendHealthStatus {
  online: boolean;
  geminiConfigured: boolean;
  geminiModel?: string;
  message?: string;
}

export interface ExtractAndProcessResult {
  success: boolean;
  sourceUrl: string;
  normalizedUrl: string;
  sourceDomain: string;
  extractedMeta?: {
    title: string;
    siteName?: string;
    byline?: string;
    publishedTime?: string;
    wordCount: number;
  };
  article?: ArticleStructuredContent;
  flashcards?: FlashcardDraft[];
  aiModel?: string;
  code?: string;
  error?: string;
}

export interface ProcessNewsDocumentResult {
  success: boolean;
  articles?: ArticleStructuredContent[];
  aiModel?: string;
  code?: string;
  error?: string;
}
