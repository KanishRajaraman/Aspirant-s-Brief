import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  getDocs,
} from 'firebase/firestore';
import { auth, db, isFirebaseEnabled } from '../services/firebase';
import type {
  ArticleStructuredContent,
  BookmarkItem,
  CategoryMeta,
  DuplicateWarning,
  Flashcard,
  FlashcardDraft,
  FlashcardProgressItem,
  FlashcardReviewStatus,
  ModerationLog,
  NewsSubmission,
  PublishedArticle,
  StaticGKTopic,
  UserProfile,
  UserRole,
  UserFlashcard,
  UserFlashcardDeck,
  UserNewsCollection,
  UserNewsCollectionItem,
} from '../types';
import { DEFAULT_CATEGORIES_META } from '../lib/constants';
import {
  SAMPLE_ARTICLES,
  SAMPLE_FLASHCARDS,
  SAMPLE_MODERATION_LOGS,
  SAMPLE_STATIC_GK,
  SAMPLE_SUBMISSIONS,
  SAMPLE_USERS,
} from '../data/sampleData';
import { extractDomain, generateId, normalizeUrl } from '../lib/utils';

const STORAGE_KEYS = {
  articles: 'ab_local_articles_v1',
  submissions: 'ab_local_submissions_v1',
  staticGk: 'ab_local_static_gk_v1',
  flashcards: 'ab_local_flashcards_v1',
  userFlashcardDecks: 'ab_local_user_flashcard_decks_v1',
  userFlashcards: 'ab_local_user_flashcards_v1',
  userNewsCollections: 'ab_local_user_news_collections_v1',
  userNewsCollectionItems: 'ab_local_user_news_collection_items_v1',
  bookmarks: 'ab_local_bookmarks_v1',
  progress: 'ab_local_progress_v1',
  categories: 'ab_local_categories_v1',
  logs: 'ab_local_logs_v1',
  users: 'ab_local_users_v1',
  currentUser: 'ab_local_current_user_v1',
};

const BC_CHANNEL = 'aspirants_brief_realtime_sync';

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T, channel?: BroadcastChannel | null) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    channel?.postMessage({ key, ts: Date.now() });
  } catch {
    // ignore storage quota errors
  }
}

interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  mode: 'firebase' | 'local';
  currentUser: UserProfile | null;
  authLoading: boolean;
  isAdmin: boolean;

  articles: PublishedArticle[];
  submissions: NewsSubmission[];
  staticGkTopics: StaticGKTopic[];
  flashcards: Flashcard[];
  userFlashcardDecks: UserFlashcardDeck[];
  userFlashcards: UserFlashcard[];
  userNewsCollections: UserNewsCollection[];
  userNewsCollectionItems: UserNewsCollectionItem[];
  bookmarks: BookmarkItem[];
  flashcardProgress: FlashcardProgressItem[];
  categories: CategoryMeta[];
  moderationLogs: ModerationLog[];
  users: UserProfile[];

  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Auth actions
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  loginDemoRole: (role: UserRole) => void; // ONLY works in local mode

  // Contribution & Submissions
  submitNewsContribution: (input: {
    sourceUrl: string;
    article: ArticleStructuredContent;
    flashcards: FlashcardDraft[];
    duplicateWarnings: DuplicateWarning[];
    aiModel?: string;
  }) => Promise<NewsSubmission>;
  resubmitSubmission: (
    submissionId: string,
    article: ArticleStructuredContent,
    flashcards: FlashcardDraft[]
  ) => Promise<void>;

  // Admin moderation
  approveSubmission: (
    submissionId: string,
    editedArticle: ArticleStructuredContent,
    editedFlashcards: FlashcardDraft[],
    isTodayHighlight?: boolean
  ) => Promise<void>;
  rejectSubmission: (submissionId: string, reason: string) => Promise<void>;
  requestChangesSubmission: (submissionId: string, note: string) => Promise<void>;
  updatePublishedArticle: (articleId: string, patch: Partial<PublishedArticle>) => Promise<void>;
  publishArticleFromDocument: (article: ArticleStructuredContent) => Promise<void>;
  unpublishArticle: (articleId: string, reason: string) => Promise<void>;

  // Static GK
  saveStaticGKTopic: (topic: Omit<StaticGKTopic, 'id' | 'updatedAt' | 'updatedBy'>, existingId?: string) => Promise<void>;
  deleteStaticGKTopic: (topicId: string) => Promise<void>;

  // Flashcards
  saveFlashcard: (card: Omit<Flashcard, 'id' | 'createdAt'>, existingId?: string) => Promise<void>;
  deleteFlashcard: (cardId: string) => Promise<void>;
  saveUserFlashcardDeck: (name: string, existingId?: string) => Promise<string>;
  deleteUserFlashcardDeck: (deckId: string) => Promise<void>;
  saveUserFlashcard: (
    card: Omit<UserFlashcard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  deleteUserFlashcard: (cardId: string) => Promise<void>;
  saveUserNewsCollection: (name: string, existingId?: string) => Promise<string>;
  deleteUserNewsCollection: (collectionId: string) => Promise<void>;
  setNewsCollectionArticle: (
    collectionId: string,
    articleId: string,
    included: boolean
  ) => Promise<void>;

  // Categories & Users
  updateCategoryMeta: (category: CategoryMeta) => Promise<void>;
  updateUserRole: (uid: string, role: UserRole) => Promise<void>;

  // Personal Bookmarks & Flashcard Progress
  isBookmarked: (itemType: BookmarkItem['itemType'], itemId: string) => boolean;
  toggleBookmark: (itemType: BookmarkItem['itemType'], itemId: string) => Promise<void>;
  getFlashcardStatus: (flashcardId: string) => FlashcardReviewStatus | undefined;
  setFlashcardStatus: (flashcardId: string, status: FlashcardReviewStatus | null) => Promise<void>;

  // Utility
  resetLocalSampleData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const mode: 'firebase' | 'local' = isFirebaseEnabled ? 'firebase' : 'local';
  const bcRef = useRef<BroadcastChannel | null>(null);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() =>
    mode === 'local' ? loadLocal<UserProfile | null>(STORAGE_KEYS.currentUser, null) : null
  );
  const [authLoading, setAuthLoading] = useState(mode === 'firebase');

  const [articles, setArticles] = useState<PublishedArticle[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.articles, SAMPLE_ARTICLES) : []
  );
  const [submissions, setSubmissions] = useState<NewsSubmission[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.submissions, SAMPLE_SUBMISSIONS) : []
  );
  const [staticGkTopics, setStaticGkTopics] = useState<StaticGKTopic[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.staticGk, SAMPLE_STATIC_GK) : []
  );
  const [flashcards, setFlashcards] = useState<Flashcard[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.flashcards, SAMPLE_FLASHCARDS) : []
  );
  const [userFlashcardDecks, setUserFlashcardDecks] = useState<UserFlashcardDeck[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.userFlashcardDecks, []) : []
  );
  const [userFlashcards, setUserFlashcards] = useState<UserFlashcard[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.userFlashcards, []) : []
  );
  const [userNewsCollections, setUserNewsCollections] = useState<UserNewsCollection[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.userNewsCollections, []) : []
  );
  const [userNewsCollectionItems, setUserNewsCollectionItems] = useState<UserNewsCollectionItem[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.userNewsCollectionItems, []) : []
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.bookmarks, []) : []
  );
  const [flashcardProgress, setFlashcardProgress] = useState<FlashcardProgressItem[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.progress, []) : []
  );
  const [categories, setCategories] = useState<CategoryMeta[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.categories, DEFAULT_CATEGORIES_META) : DEFAULT_CATEGORIES_META
  );
  const [moderationLogs, setModerationLogs] = useState<ModerationLog[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.logs, SAMPLE_MODERATION_LOGS) : []
  );
  const [users, setUsers] = useState<UserProfile[]>(() =>
    mode === 'local' ? loadLocal(STORAGE_KEYS.users, SAMPLE_USERS) : []
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const isAdmin = currentUser?.role === 'admin';

  // ---- Real-time sync in Local Sample Mode (cross-tab BroadcastChannel + storage) ----
  useEffect(() => {
    if (mode !== 'local') return;

    const reloadKey = (key: string) => {
      switch (key) {
        case STORAGE_KEYS.articles:
          setArticles(loadLocal(STORAGE_KEYS.articles, SAMPLE_ARTICLES));
          break;
        case STORAGE_KEYS.submissions:
          setSubmissions(loadLocal(STORAGE_KEYS.submissions, SAMPLE_SUBMISSIONS));
          break;
        case STORAGE_KEYS.staticGk:
          setStaticGkTopics(loadLocal(STORAGE_KEYS.staticGk, SAMPLE_STATIC_GK));
          break;
        case STORAGE_KEYS.flashcards:
          setFlashcards(loadLocal(STORAGE_KEYS.flashcards, SAMPLE_FLASHCARDS));
          break;
        case STORAGE_KEYS.userFlashcardDecks:
          setUserFlashcardDecks(loadLocal(STORAGE_KEYS.userFlashcardDecks, []));
          break;
        case STORAGE_KEYS.userFlashcards:
          setUserFlashcards(loadLocal(STORAGE_KEYS.userFlashcards, []));
          break;
        case STORAGE_KEYS.userNewsCollections:
          setUserNewsCollections(loadLocal(STORAGE_KEYS.userNewsCollections, []));
          break;
        case STORAGE_KEYS.userNewsCollectionItems:
          setUserNewsCollectionItems(loadLocal(STORAGE_KEYS.userNewsCollectionItems, []));
          break;
        case STORAGE_KEYS.bookmarks:
          setBookmarks(loadLocal(STORAGE_KEYS.bookmarks, []));
          break;
        case STORAGE_KEYS.progress:
          setFlashcardProgress(loadLocal(STORAGE_KEYS.progress, []));
          break;
        case STORAGE_KEYS.categories:
          setCategories(loadLocal(STORAGE_KEYS.categories, DEFAULT_CATEGORIES_META));
          break;
        case STORAGE_KEYS.logs:
          setModerationLogs(loadLocal(STORAGE_KEYS.logs, SAMPLE_MODERATION_LOGS));
          break;
        case STORAGE_KEYS.users:
          setUsers(loadLocal(STORAGE_KEYS.users, SAMPLE_USERS));
          break;
        case STORAGE_KEYS.currentUser:
          setCurrentUser(loadLocal(STORAGE_KEYS.currentUser, null));
          break;
        default:
          break;
      }
    };

    const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(BC_CHANNEL) : null;
    bcRef.current = bc;
    if (bc) {
      bc.onmessage = (event) => {
        if (event.data?.key) reloadKey(event.data.key);
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key) reloadKey(e.key);
    };
    window.addEventListener('storage', onStorage);

    return () => {
      bc?.close();
      bcRef.current = null;
      window.removeEventListener('storage', onStorage);
    };
  }, [mode]);

  // ---- Firebase Auth listener ----
  useEffect(() => {
    if (mode !== 'firebase' || !auth || !db) return;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }
      try {
        const userRef = doc(db!, 'users', fbUser.uid);
        const snap = await getDoc(userRef);
        const token = await fbUser.getIdTokenResult();
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          const role: UserRole = token.claims.admin === true ? 'admin' : data.role || 'user';
          const storedDisplayName =
            typeof data.displayName === 'string' ? data.displayName.trim() : '';
          const displayName =
            storedDisplayName ||
            fbUser.displayName?.trim() ||
            fbUser.email?.split('@')[0] ||
            'Aspirant';
          setCurrentUser({ ...data, displayName, role });
        } else {
          const profile: UserProfile = {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Aspirant',
            photoURL: fbUser.photoURL || undefined,
            role: token.claims.admin === true ? 'admin' : 'user',
            createdAt: new Date().toISOString(),
          };
          await setDoc(userRef, profile);
          setCurrentUser(profile);
        }
      } catch (err) {
        console.error('Failed to load user profile:', err);
        setCurrentUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || 'Aspirant',
          role: 'user',
          createdAt: new Date().toISOString(),
        });
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [mode]);

  // ---- Firebase Real-time Public Collections ----
  useEffect(() => {
    if (mode !== 'firebase' || !db) return;

    const unsubArticles = onSnapshot(
      query(collection(db, 'published_articles'), orderBy('publicationDate', 'desc')),
      (snap) => {
        setArticles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublishedArticle, 'id'>) })));
      },
      (err) => console.error('Articles listener error:', err)
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), orderBy('order', 'asc')),
      (snap) => {
        if (!snap.empty) {
          setCategories(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryMeta, 'id'>) })));
        }
      },
      (err) => console.error('Categories listener error:', err)
    );

    const unsubFlashcards = onSnapshot(
      query(
        collection(db, 'flashcards'),
        where('isPublished', '==', true),
        orderBy('publicationDate', 'desc')
      ),
      (snap) => {
        setFlashcards(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Flashcard, 'id'>) })));
      },
      (err) => console.error('Flashcards listener error:', err)
    );

    const unsubStaticGk = onSnapshot(
      query(collection(db, 'static_gk_topics'), where('isPublished', '==', true)),
      (snap) => {
        setStaticGkTopics(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaticGKTopic, 'id'>) })));
      },
      (err) => console.error('Static GK listener error:', err)
    );

    return () => {
      unsubArticles();
      unsubCategories();
      unsubFlashcards();
      unsubStaticGk();
    };
  }, [mode]);

  // ---- Firebase Real-time Authenticated / Admin Collections ----
  useEffect(() => {
    if (mode !== 'firebase' || !db || !currentUser) {
      if (mode === 'firebase') {
        setBookmarks([]);
        setFlashcardProgress([]);
        setSubmissions([]);
        setModerationLogs([]);
        setUsers([]);
        setUserFlashcardDecks([]);
        setUserFlashcards([]);
        setUserNewsCollections([]);
        setUserNewsCollectionItems([]);
      }
      return;
    }

    setUserFlashcardDecks([]);
    setUserFlashcards([]);
    setUserNewsCollections([]);
    setUserNewsCollectionItems([]);

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'bookmarks'), where('userId', '==', currentUser.uid)),
        (snap) => setBookmarks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookmarkItem, 'id'>) })))
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'flashcard_progress'), where('userId', '==', currentUser.uid)),
        (snap) =>
          setFlashcardProgress(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FlashcardProgressItem, 'id'>) }))
          )
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'user_flashcard_decks'), where('ownerId', '==', currentUser.uid)),
        (snap) =>
          setUserFlashcardDecks(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserFlashcardDeck, 'id'>) }))
          ),
        (err) => console.error('Personal flashcard decks listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'user_flashcards'), where('ownerId', '==', currentUser.uid)),
        (snap) =>
          setUserFlashcards(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserFlashcard, 'id'>) }))
          ),
        (err) => console.error('Personal flashcards listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'user_news_collections'), where('ownerId', '==', currentUser.uid)),
        (snap) =>
          setUserNewsCollections(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserNewsCollection, 'id'>) }))
          ),
        (err) => console.error('Personal news collections listener error:', err)
      )
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'user_news_collection_items'),
          where('ownerId', '==', currentUser.uid)
        ),
        (snap) =>
          setUserNewsCollectionItems(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<UserNewsCollectionItem, 'id'>),
            }))
          ),
        (err) => console.error('Personal news collection items listener error:', err)
      )
    );

    if (currentUser.role === 'admin') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'news_submissions'), orderBy('submittedAt', 'desc')),
          (snap) =>
            setSubmissions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsSubmission, 'id'>) })))
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'moderation_logs'), orderBy('timestamp', 'desc')),
          (snap) =>
            setModerationLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ModerationLog, 'id'>) })))
        )
      );
      unsubs.push(
        onSnapshot(collection(db, 'users'), (snap) =>
          setUsers(snap.docs.map((d) => d.data() as UserProfile))
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'news_submissions'),
            where('contributorId', '==', currentUser.uid),
            orderBy('submittedAt', 'desc')
          ),
          (snap) =>
            setSubmissions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsSubmission, 'id'>) })))
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [mode, currentUser]);

  // Helper to append moderation log
  const logModeration = useCallback(
    async (entry: Omit<ModerationLog, 'id' | 'timestamp' | 'actorId' | 'actorName'>) => {
      if (!currentUser) return;
      const log: ModerationLog = {
        id: generateId('log'),
        timestamp: new Date().toISOString(),
        actorId: currentUser.uid,
        actorName: currentUser.displayName,
        ...entry,
      };
      if (mode === 'firebase' && db) {
        try {
          await setDoc(doc(db, 'moderation_logs', log.id), log);
        } catch (error) {
          console.error('MODERATION LOG ERROR:', error);
        }
      } else {
        setModerationLogs((prev) => {
          const next = [log, ...prev];
          saveLocal(STORAGE_KEYS.logs, next, bcRef.current);
          return next;
        });
      }
    },
    [mode, currentUser]
  );

  // ---- Auth implementations ----
  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      if (mode === 'firebase' && auth) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        notify('Signed in successfully.', 'success');
        return;
      }
      // Local Sample Mode auth
      const cleanEmail = email.trim().toLowerCase();
      const found = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!found) {
        throw new Error('No local account found for this email. Register an account or use a demo login button.');
      }
      setCurrentUser(found);
      saveLocal(STORAGE_KEYS.currentUser, found, bcRef.current);
      notify(`Signed in as ${found.displayName} (Local Sample Mode).`, 'success');
    },
    [mode, users, notify]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (mode === 'firebase' && auth && db) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        const profile: UserProfile = {
          uid: cred.user.uid,
          email: cred.user.email || email.trim(),
          displayName: name.trim(),
          role: 'user',
          createdAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'users', profile.uid), profile);
        setCurrentUser(profile);
        notify('Account created successfully.', 'success');
        return;
      }
      const cleanEmail = email.trim().toLowerCase();
      if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        throw new Error('An account with this email already exists in Local Sample Mode.');
      }
      const profile: UserProfile = {
        uid: generateId('usr'),
        email: cleanEmail,
        displayName: name.trim() || cleanEmail.split('@')[0],
        role: 'user',
        createdAt: new Date().toISOString(),
        isDemo: true,
      };
      const nextUsers = [...users, profile];
      setUsers(nextUsers);
      saveLocal(STORAGE_KEYS.users, nextUsers, bcRef.current);
      setCurrentUser(profile);
      saveLocal(STORAGE_KEYS.currentUser, profile, bcRef.current);
      notify('Account created (Local Sample Mode).', 'success');
    },
    [mode, users, notify]
  );

  const loginWithGoogle = useCallback(async () => {
    if (mode === 'firebase' && auth) {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      notify('Signed in with Google.', 'success');
      return;
    }
    throw new Error('Google Sign-In requires Firebase credentials in .env. Use email/demo login in Local Sample Mode.');
  }, [mode, notify]);

  const sendPasswordReset = useCallback(
    async (email: string) => {
      if (mode === 'firebase' && auth) {
        await sendPasswordResetEmail(auth, email.trim());
        notify('Password reset link sent to your email.', 'success');
        return;
      }
      notify('Password reset emails require Firebase Auth configuration. In Local Sample Mode, simply sign in or register.', 'info');
    },
    [mode, notify]
  );

  const logout = useCallback(async () => {
    if (mode === 'firebase' && auth) {
      await signOut(auth);
    } else {
      setCurrentUser(null);
      saveLocal(STORAGE_KEYS.currentUser, null, bcRef.current);
    }
    notify('You have been signed out.', 'info');
  }, [mode, notify]);

  const loginDemoRole = useCallback(
    (role: UserRole) => {
      if (mode !== 'local') return;
      const target =
        users.find((u) => u.role === role) ||
        SAMPLE_USERS.find((u) => u.role === role) ||
        SAMPLE_USERS[1];
      setCurrentUser(target);
      saveLocal(STORAGE_KEYS.currentUser, target, bcRef.current);
      notify(`Switched to ${target.displayName}.`, 'success');
    },
    [mode, users, notify]
  );

  // ---- Submissions ----
  const submitNewsContribution: AppContextValue['submitNewsContribution'] = useCallback(
    async ({ sourceUrl, article, flashcards: draftCards, duplicateWarnings, aiModel }) => {
      if (!currentUser) throw new Error('Please sign in to submit current affairs.');
      const submission: NewsSubmission = {
        id: generateId('sub'),
        sourceUrl,
        normalizedUrl: normalizeUrl(sourceUrl),
        sourceDomain: extractDomain(sourceUrl),
        contributorId: currentUser.uid,
        contributorName: currentUser.displayName,
        contributorEmail: currentUser.email,
        status: 'Pending Verification',
        article,
        flashcards: draftCards,
        duplicateWarnings,
        aiModel,
        submittedAt: new Date().toISOString(),
      };
      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'news_submissions', submission.id), submission);
      } else {
        setSubmissions((prev) => {
          const next = [submission, ...prev];
          saveLocal(STORAGE_KEYS.submissions, next, bcRef.current);
          return next;
        });
      }
      notify('Submission sent to the Admin Verification Queue.', 'success');
      return submission;
    },
    [mode, currentUser, notify]
  );

  const resubmitSubmission = useCallback(
    async (submissionId: string, article: ArticleStructuredContent, draftCards: FlashcardDraft[]) => {
      if (!currentUser) throw new Error('Please sign in first.');
      const patch = {
        article,
        flashcards: draftCards,
        status: 'Pending Verification' as const,
        changeRequestNote: '',
        submittedAt: new Date().toISOString(),
      };
      if (mode === 'firebase' && db) {
        await updateDoc(doc(db, 'news_submissions', submissionId), patch);
      } else {
        setSubmissions((prev) => {
          const next = prev.map((s) => (s.id === submissionId ? { ...s, ...patch } : s));
          saveLocal(STORAGE_KEYS.submissions, next, bcRef.current);
          return next;
        });
      }
      notify('Updated submission sent back for admin verification.', 'success');
    },
    [mode, currentUser, notify]
  );

  // ---- Admin Moderation ----
  const approveSubmission = useCallback(
    async (
      submissionId: string,
      editedArticle: ArticleStructuredContent,
      editedFlashcards: FlashcardDraft[],
      isTodayHighlight = false
    ) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = submissions.find((s) => s.id === submissionId);
      if (!target) throw new Error('Submission not found.');

      const now = new Date().toISOString();
      const articleId = generateId('art');
      const publishedArticle: PublishedArticle = {
        ...editedArticle,
        id: articleId,
        sourceUrl: target.sourceUrl,
        normalizedUrl: target.normalizedUrl,
        sourceDomain: target.sourceDomain,
        contributorId: target.contributorId,
        contributorName: target.contributorName,
        verificationStatus: 'Approved',
        verifiedBy: currentUser.displayName || currentUser.email || 'Admin',
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
        isTodayHighlight,
        submissionId: target.id,
        ...(target.isSample !== undefined ? { isSample: target.isSample } : {}),
      };

      const newCards: Flashcard[] = editedFlashcards
        .filter((f) => f.question.trim() && f.answer.trim())
        .map((f) => ({
          id: generateId('fc'),
          question: f.question.trim(),
          answer: f.answer.trim(),
          category: f.category || editedArticle.category,
          examRelevance: f.examRelevance || editedArticle.examRelevance,
          sourceType: 'article',
          articleId,
          articleTitle: editedArticle.title,
          publicationDate: editedArticle.publicationDate,
          createdAt: now,
          isPublished: true,
          ...(target.isSample !== undefined ? { isSample: target.isSample } : {}),
        }));

      if (mode === 'firebase' && db) {
        const firestore = db;
        const batch = writeBatch(firestore);
        batch.set(doc(firestore, 'published_articles', articleId), publishedArticle);
        newCards.forEach((fc) => batch.set(doc(firestore, 'flashcards', fc.id), fc));
        batch.update(doc(firestore, 'news_submissions', submissionId), {
          status: 'Approved',
          article: editedArticle,
          flashcards: editedFlashcards,
          reviewedAt: now,
          reviewedBy: currentUser.displayName,
          publishedArticleId: articleId,
        });
        await batch.commit();
      } else {
        setArticles((prev) => {
          const next = [publishedArticle, ...prev].sort((a, b) =>
            b.publicationDate.localeCompare(a.publicationDate)
          );
          saveLocal(STORAGE_KEYS.articles, next, bcRef.current);
          return next;
        });
        setFlashcards((prev) => {
          const next = [...newCards, ...prev];
          saveLocal(STORAGE_KEYS.flashcards, next, bcRef.current);
          return next;
        });
        setSubmissions((prev) => {
          const next = prev.map((s) =>
            s.id === submissionId
              ? {
                  ...s,
                  status: 'Approved' as const,
                  article: editedArticle,
                  flashcards: editedFlashcards,
                  reviewedAt: now,
                  reviewedBy: currentUser.displayName,
                  publishedArticleId: articleId,
                }
              : s
          );
          saveLocal(STORAGE_KEYS.submissions, next, bcRef.current);
          return next;
        });
      }

      await logModeration({
        action: 'approve_submission',
        targetType: 'article',
        targetId: articleId,
        targetTitle: editedArticle.title,
        reason: `Approved and published with ${newCards.length} flashcard(s).`,
      });
      notify('Article and flashcards approved & published live!', 'success');
    },
    [mode, currentUser, isAdmin, submissions, logModeration, notify]
  );

  const rejectSubmission = useCallback(
    async (submissionId: string, reason: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = submissions.find((s) => s.id === submissionId);
      if (!target) return;
      const now = new Date().toISOString();
      const patch = {
        status: 'Rejected' as const,
        rejectionReason: reason.trim(),
        reviewedAt: now,
        reviewedBy: currentUser.displayName,
      };
      if (mode === 'firebase' && db) {
        await updateDoc(doc(db, 'news_submissions', submissionId), patch);
      } else {
        setSubmissions((prev) => {
          const next = prev.map((s) => (s.id === submissionId ? { ...s, ...patch } : s));
          saveLocal(STORAGE_KEYS.submissions, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'reject_submission',
        targetType: 'submission',
        targetId: submissionId,
        targetTitle: target.article.title,
        reason: reason.trim(),
      });
      notify('Submission rejected.', 'info');
    },
    [mode, currentUser, isAdmin, submissions, logModeration, notify]
  );

  const requestChangesSubmission = useCallback(
    async (submissionId: string, note: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = submissions.find((s) => s.id === submissionId);
      if (!target) return;
      const now = new Date().toISOString();
      const patch = {
        status: 'Changes Required' as const,
        changeRequestNote: note.trim(),
        reviewedAt: now,
        reviewedBy: currentUser.displayName,
      };
      if (mode === 'firebase' && db) {
        await updateDoc(doc(db, 'news_submissions', submissionId), patch);
      } else {
        setSubmissions((prev) => {
          const next = prev.map((s) => (s.id === submissionId ? { ...s, ...patch } : s));
          saveLocal(STORAGE_KEYS.submissions, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'request_changes',
        targetType: 'submission',
        targetId: submissionId,
        targetTitle: target.article.title,
        reason: note.trim(),
      });
      notify('Requested changes from contributor.', 'info');
    },
    [mode, currentUser, isAdmin, submissions, logModeration, notify]
  );

  const updatePublishedArticle = useCallback(
    async (articleId: string, patch: Partial<PublishedArticle>) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = articles.find((a) => a.id === articleId);
      if (!target) return;
      const updated = { ...patch, updatedAt: new Date().toISOString() };
      if (mode === 'firebase' && db) {
        await updateDoc(doc(db, 'published_articles', articleId), updated);
      } else {
        setArticles((prev) => {
          const next = prev.map((a) => (a.id === articleId ? { ...a, ...updated } : a));
          saveLocal(STORAGE_KEYS.articles, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'update_article',
        targetType: 'article',
        targetId: articleId,
        targetTitle: updated.title || target.title,
      });
      notify('Published article updated.', 'success');
    },
    [mode, currentUser, isAdmin, articles, logModeration, notify]
  );

  const publishArticleFromDocument = useCallback(
    async (article: ArticleStructuredContent) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const now = new Date().toISOString();
      const articleId = generateId('art');
      const publishedArticle: PublishedArticle = {
        ...article,
        id: articleId,
        sourceUrl: '',
        normalizedUrl: '',
        sourceDomain: 'Admin document',
        contributorId: currentUser.uid,
        contributorName: currentUser.displayName || currentUser.email || 'Admin',
        verificationStatus: 'Approved',
        verifiedBy: currentUser.displayName || currentUser.email || 'Admin',
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'published_articles', articleId), publishedArticle);
      } else {
        setArticles((prev) => {
          const next = [publishedArticle, ...prev].sort((a, b) =>
            b.publicationDate.localeCompare(a.publicationDate)
          );
          saveLocal(STORAGE_KEYS.articles, next, bcRef.current);
          return next;
        });
      }

      await logModeration({
        action: 'create_article_from_document',
        targetType: 'article',
        targetId: articleId,
        targetTitle: article.title,
        reason: 'Published from an admin-imported PDF document.',
      });
      notify('News article published.', 'success');
    },
    [mode, currentUser, isAdmin, logModeration, notify]
  );

  const unpublishArticle = useCallback(
    async (articleId: string, reason: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = articles.find((a) => a.id === articleId);
      if (!target) return;
      if (mode === 'firebase' && db) {
        const firestore = db;
        const batch = writeBatch(firestore);
        batch.delete(doc(firestore, 'published_articles', articleId));
        flashcards
          .filter((fc) => fc.articleId === articleId)
          .forEach((fc) => batch.delete(doc(firestore, 'flashcards', fc.id)));
        await batch.commit();
      } else {
        setArticles((prev) => {
          const next = prev.filter((a) => a.id !== articleId);
          saveLocal(STORAGE_KEYS.articles, next, bcRef.current);
          return next;
        });
        setFlashcards((prev) => {
          const next = prev.filter((fc) => fc.articleId !== articleId);
          saveLocal(STORAGE_KEYS.flashcards, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'unpublish_article',
        targetType: 'article',
        targetId: articleId,
        targetTitle: target.title,
        reason,
      });
      notify('Article and associated flashcards removed from public platform.', 'info');
    },
    [mode, currentUser, isAdmin, articles, flashcards, logModeration, notify]
  );

  // ---- Static GK ----
  const saveStaticGKTopic = useCallback(
    async (topic: Omit<StaticGKTopic, 'id' | 'updatedAt' | 'updatedBy'>, existingId?: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const id = existingId || generateId('sgk');
      const full: StaticGKTopic = {
        ...topic,
        id,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser.displayName,
      };
      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'static_gk_topics', id), full);
      } else {
        setStaticGkTopics((prev) => {
          const exists = prev.some((t) => t.id === id);
          const next = exists ? prev.map((t) => (t.id === id ? full : t)) : [full, ...prev];
          saveLocal(STORAGE_KEYS.staticGk, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: existingId ? 'update_static_gk' : 'create_static_gk',
        targetType: 'static_gk',
        targetId: id,
        targetTitle: full.title,
      });
      notify(existingId ? 'Static GK topic updated.' : 'Static GK topic created.', 'success');
    },
    [mode, currentUser, isAdmin, logModeration, notify]
  );

  const deleteStaticGKTopic = useCallback(
    async (topicId: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = staticGkTopics.find((t) => t.id === topicId);
      if (mode === 'firebase' && db) {
        await deleteDoc(doc(db, 'static_gk_topics', topicId));
      } else {
        setStaticGkTopics((prev) => {
          const next = prev.filter((t) => t.id !== topicId);
          saveLocal(STORAGE_KEYS.staticGk, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'delete_static_gk',
        targetType: 'static_gk',
        targetId: topicId,
        targetTitle: target?.title || topicId,
      });
      notify('Static GK topic deleted.', 'info');
    },
    [mode, currentUser, isAdmin, staticGkTopics, logModeration, notify]
  );

  // ---- Flashcards ----
  const saveFlashcard = useCallback(
    async (card: Omit<Flashcard, 'id' | 'createdAt'>, existingId?: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const id = existingId || generateId('fc');
      const existing = existingId ? flashcards.find((f) => f.id === existingId) : undefined;
      const full: Flashcard = {
        ...card,
        id,
        createdAt: existing?.createdAt || new Date().toISOString(),
      };
      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'flashcards', id), full);
      } else {
        setFlashcards((prev) => {
          const next = existing ? prev.map((f) => (f.id === id ? full : f)) : [full, ...prev];
          saveLocal(STORAGE_KEYS.flashcards, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: existingId ? 'update_flashcard' : 'create_flashcard',
        targetType: 'flashcard',
        targetId: id,
        targetTitle: full.question.slice(0, 80),
      });
      notify(existingId ? 'Flashcard updated.' : 'Flashcard created.', 'success');
    },
    [mode, currentUser, isAdmin, flashcards, logModeration, notify]
  );

  const deleteFlashcard = useCallback(
    async (cardId: string) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      const target = flashcards.find((f) => f.id === cardId);
      if (mode === 'firebase' && db) {
        await deleteDoc(doc(db, 'flashcards', cardId));
      } else {
        setFlashcards((prev) => {
          const next = prev.filter((f) => f.id !== cardId);
          saveLocal(STORAGE_KEYS.flashcards, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'delete_flashcard',
        targetType: 'flashcard',
        targetId: cardId,
        targetTitle: target?.question.slice(0, 80) || cardId,
      });
      notify('Flashcard deleted.', 'info');
    },
    [mode, currentUser, isAdmin, flashcards, logModeration, notify]
  );

  const saveUserFlashcardDeck = useCallback(
    async (rawName: string, existingId?: string) => {
      if (!currentUser) throw new Error('Please sign in to manage your flashcard decks.');
      const name = rawName.trim();
      if (!name || name.length > 60) throw new Error('Deck names must be 1 to 60 characters.');

      const existing = existingId
        ? userFlashcardDecks.find(
            (deck) => deck.id === existingId && deck.ownerId === currentUser.uid
          )
        : undefined;
      if (existingId && !existing) throw new Error('Flashcard deck not found.');

      const id = existingId || generateId('deck');
      const now = new Date().toISOString();
      const deck: UserFlashcardDeck = {
        id,
        ownerId: currentUser.uid,
        name,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'user_flashcard_decks', id), {
          ownerId: deck.ownerId,
          name: deck.name,
          createdAt: existing?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        setUserFlashcardDecks((prev) => {
          const next = existing
            ? prev.map((item) => (item.id === id ? deck : item))
            : [deck, ...prev];
          saveLocal(STORAGE_KEYS.userFlashcardDecks, next, bcRef.current);
          return next;
        });
      }

      notify(existing ? 'Flashcard deck renamed.' : 'Flashcard deck created.', 'success');
      return id;
    },
    [mode, currentUser, userFlashcardDecks, notify]
  );

  const deleteUserFlashcardDeck = useCallback(
    async (deckId: string) => {
      if (!currentUser) throw new Error('Please sign in to manage your flashcard decks.');
      const deck = userFlashcardDecks.find(
        (item) => item.id === deckId && item.ownerId === currentUser.uid
      );
      if (!deck) throw new Error('Flashcard deck not found.');

      if (mode === 'firebase' && db) {
        const cardsSnapshot = await getDocs(
          query(collection(db, 'user_flashcards'), where('ownerId', '==', currentUser.uid))
        );
        const cardRefs = cardsSnapshot.docs
          .filter((card) => card.data().deckId === deckId)
          .map((card) => card.ref);
        for (let offset = 0; offset < cardRefs.length; offset += 450) {
          const batch = writeBatch(db);
          cardRefs.slice(offset, offset + 450).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }
        await deleteDoc(doc(db, 'user_flashcard_decks', deckId));
      } else {
        setUserFlashcards((prev) => {
          const next = prev.filter(
            (card) => card.deckId !== deckId || card.ownerId !== currentUser.uid
          );
          saveLocal(STORAGE_KEYS.userFlashcards, next, bcRef.current);
          return next;
        });
        setUserFlashcardDecks((prev) => {
          const next = prev.filter(
            (item) => item.id !== deckId || item.ownerId !== currentUser.uid
          );
          saveLocal(STORAGE_KEYS.userFlashcardDecks, next, bcRef.current);
          return next;
        });
      }
      notify('Flashcard deck and its cards deleted.', 'info');
    },
    [mode, currentUser, userFlashcardDecks, notify]
  );

  const saveUserFlashcard = useCallback(
    async (
      input: Omit<UserFlashcard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!currentUser) throw new Error('Please sign in to create personal flashcards.');
      const ownsDeckInState = userFlashcardDecks.some(
        (item) => item.id === input.deckId && item.ownerId === currentUser.uid
      );
      if (!ownsDeckInState) {
        if (mode !== 'firebase' || !db) throw new Error('Choose one of your flashcard decks.');
        const deckSnapshot = await getDoc(doc(db, 'user_flashcard_decks', input.deckId));
        if (!deckSnapshot.exists() || deckSnapshot.data().ownerId !== currentUser.uid) {
          throw new Error('Choose one of your flashcard decks.');
        }
      }

      const question = input.question.trim();
      const answer = input.answer.trim();
      const category = input.category.trim();
      if (!question || question.length > 500) {
        throw new Error('Questions must be 1 to 500 characters.');
      }
      if (!answer || answer.length > 2000) {
        throw new Error('Answers must be 1 to 2,000 characters.');
      }
      if (!category || category.length > 80) {
        throw new Error('Category must be 1 to 80 characters.');
      }

      const existing = existingId
        ? userFlashcards.find(
            (card) => card.id === existingId && card.ownerId === currentUser.uid
          )
        : undefined;
      if (existingId && !existing) throw new Error('Personal flashcard not found.');

      const id = existingId || generateId('ucard');
      const now = new Date().toISOString();
      const card: UserFlashcard = {
        id,
        ownerId: currentUser.uid,
        deckId: input.deckId,
        question,
        answer,
        category,
        examRelevance: input.examRelevance,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'user_flashcards', id), {
          ownerId: card.ownerId,
          deckId: card.deckId,
          question: card.question,
          answer: card.answer,
          category: card.category,
          examRelevance: card.examRelevance,
          createdAt: existing?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        setUserFlashcards((prev) => {
          const next = existing
            ? prev.map((item) => (item.id === id ? card : item))
            : [card, ...prev];
          saveLocal(STORAGE_KEYS.userFlashcards, next, bcRef.current);
          return next;
        });
      }
      notify(existing ? 'Personal flashcard updated.' : 'Personal flashcard created.', 'success');
    },
    [mode, currentUser, userFlashcardDecks, userFlashcards, notify]
  );

  const deleteUserFlashcard = useCallback(
    async (cardId: string) => {
      if (!currentUser) throw new Error('Please sign in to manage personal flashcards.');
      const card = userFlashcards.find(
        (item) => item.id === cardId && item.ownerId === currentUser.uid
      );
      if (!card) throw new Error('Personal flashcard not found.');

      if (mode === 'firebase' && db) {
        await deleteDoc(doc(db, 'user_flashcards', cardId));
      } else {
        setUserFlashcards((prev) => {
          const next = prev.filter((item) => item.id !== cardId);
          saveLocal(STORAGE_KEYS.userFlashcards, next, bcRef.current);
          return next;
        });
      }
      notify('Personal flashcard deleted.', 'info');
    },
    [mode, currentUser, userFlashcards, notify]
  );

  const saveUserNewsCollection = useCallback(
    async (rawName: string, existingId?: string) => {
      if (!currentUser) throw new Error('Please sign in to manage your news groups.');
      const name = rawName.trim();
      if (!name || name.length > 60) throw new Error('Group names must be 1 to 60 characters.');

      const existing = existingId
        ? userNewsCollections.find(
            (item) => item.id === existingId && item.ownerId === currentUser.uid
          )
        : undefined;
      if (existingId && !existing) throw new Error('News group not found.');

      const id = existingId || generateId('newsgrp');
      const now = new Date().toISOString();
      const group: UserNewsCollection = {
        id,
        ownerId: currentUser.uid,
        name,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'user_news_collections', id), {
          ownerId: group.ownerId,
          name: group.name,
          createdAt: existing?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const next = existing
          ? userNewsCollections.map((item) => (item.id === id ? group : item))
          : [group, ...userNewsCollections];
        saveLocal(STORAGE_KEYS.userNewsCollections, next, bcRef.current);
        setUserNewsCollections(next);
      }
      notify(existing ? 'News group renamed.' : 'News group created.', 'success');
      return id;
    },
    [mode, currentUser, userNewsCollections, notify]
  );

  const deleteUserNewsCollection = useCallback(
    async (collectionId: string) => {
      if (!currentUser) throw new Error('Please sign in to manage your news groups.');
      const group = userNewsCollections.find(
        (item) => item.id === collectionId && item.ownerId === currentUser.uid
      );
      if (!group) throw new Error('News group not found.');

      if (mode === 'firebase' && db) {
        const itemsSnapshot = await getDocs(
          query(
            collection(db, 'user_news_collection_items'),
            where('ownerId', '==', currentUser.uid)
          )
        );
        const itemRefs = itemsSnapshot.docs
          .filter((item) => item.data().collectionId === collectionId)
          .map((item) => item.ref);
        for (let offset = 0; offset < itemRefs.length; offset += 450) {
          const batch = writeBatch(db);
          itemRefs.slice(offset, offset + 450).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }
        await deleteDoc(doc(db, 'user_news_collections', collectionId));
      } else {
        setUserNewsCollectionItems((prev) => {
          const next = prev.filter(
            (item) =>
              item.collectionId !== collectionId || item.ownerId !== currentUser.uid
          );
          saveLocal(STORAGE_KEYS.userNewsCollectionItems, next, bcRef.current);
          return next;
        });
        setUserNewsCollections((prev) => {
          const next = prev.filter(
            (item) => item.id !== collectionId || item.ownerId !== currentUser.uid
          );
          saveLocal(STORAGE_KEYS.userNewsCollections, next, bcRef.current);
          return next;
        });
      }
      notify('News group and its saved articles deleted.', 'info');
    },
    [mode, currentUser, userNewsCollections, notify]
  );

  const setNewsCollectionArticle = useCallback(
    async (collectionId: string, articleId: string, included: boolean) => {
      if (!currentUser) throw new Error('Please sign in to organize news.');
      const ownsGroupInState = userNewsCollections.some(
        (item) => item.id === collectionId && item.ownerId === currentUser.uid
      );
      if (!ownsGroupInState) {
        if (mode === 'firebase' && db) {
          const groupSnapshot = await getDoc(doc(db, 'user_news_collections', collectionId));
          if (!groupSnapshot.exists() || groupSnapshot.data().ownerId !== currentUser.uid) {
            throw new Error('News group not found.');
          }
        } else if (
          !loadLocal<UserNewsCollection[]>(STORAGE_KEYS.userNewsCollections, []).some(
            (item) => item.id === collectionId && item.ownerId === currentUser.uid
          )
        ) {
          throw new Error('News group not found.');
        }
      }
      if (included && !articles.some((article) => article.id === articleId)) {
        throw new Error('That published article is no longer available.');
      }

      const id = `${currentUser.uid}_${collectionId}_${articleId}`;
      if (included && userNewsCollectionItems.some((item) => item.id === id)) return;
      if (mode === 'firebase' && db) {
        const itemRef = doc(db, 'user_news_collection_items', id);
        if (included) {
          await setDoc(itemRef, {
            id,
            ownerId: currentUser.uid,
            collectionId,
            articleId,
            addedAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(itemRef);
        }
        setUserNewsCollectionItems((prev) =>
          included
            ? prev.some((item) => item.id === id)
              ? prev
              : [
                  {
                    id,
                    ownerId: currentUser.uid,
                    collectionId,
                    articleId,
                    addedAt: new Date().toISOString(),
                  },
                  ...prev,
                ]
            : prev.filter((item) => item.id !== id)
        );
      } else {
        setUserNewsCollectionItems((prev) => {
          const next = included
            ? prev.some((item) => item.id === id)
              ? prev
              : [
                  {
                    id,
                    ownerId: currentUser.uid,
                    collectionId,
                    articleId,
                    addedAt: new Date().toISOString(),
                  },
                  ...prev,
                ]
            : prev.filter((item) => item.id !== id);
          saveLocal(STORAGE_KEYS.userNewsCollectionItems, next, bcRef.current);
          return next;
        });
      }
      notify(included ? 'Article added to your news group.' : 'Article removed from your news group.', 'success');
    },
    [mode, currentUser, userNewsCollections, userNewsCollectionItems, articles, notify]
  );

  // ---- Categories & Users ----
  const updateCategoryMeta = useCallback(
    async (category: CategoryMeta) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      if (mode === 'firebase' && db) {
        await setDoc(doc(db, 'categories', category.id), category);
      } else {
        setCategories((prev) => {
          const next = prev.map((c) => (c.id === category.id ? category : c));
          saveLocal(STORAGE_KEYS.categories, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'update_category',
        targetType: 'category',
        targetId: category.id,
        targetTitle: category.name,
      });
      notify(`Category "${category.name}" updated.`, 'success');
    },
    [mode, currentUser, isAdmin, logModeration, notify]
  );

  const updateUserRole = useCallback(
    async (uid: string, role: UserRole) => {
      if (!currentUser || !isAdmin) throw new Error('Admin access required.');
      if (uid === currentUser.uid && role !== 'admin') {
        notify('You cannot remove your own admin privileges.', 'error');
        return;
      }
      const target = users.find((u) => u.uid === uid);
      if (mode === 'firebase' && db) {
        await updateDoc(doc(db, 'users', uid), { role });
      } else {
        setUsers((prev) => {
          const next = prev.map((u) => (u.uid === uid ? { ...u, role } : u));
          saveLocal(STORAGE_KEYS.users, next, bcRef.current);
          return next;
        });
      }
      await logModeration({
        action: 'update_user_role',
        targetType: 'user',
        targetId: uid,
        targetTitle: target?.displayName || uid,
        reason: `Role changed to ${role}`,
      });
      notify(`Updated role to ${role}.`, 'success');
    },
    [mode, currentUser, isAdmin, users, logModeration, notify]
  );

  // ---- Bookmarks ----
  const isBookmarked = useCallback(
    (itemType: BookmarkItem['itemType'], itemId: string) => {
      if (!currentUser) return false;
      return bookmarks.some(
        (b) => b.userId === currentUser.uid && b.itemType === itemType && b.itemId === itemId
      );
    },
    [bookmarks, currentUser]
  );

  const toggleBookmark = useCallback(
    async (itemType: BookmarkItem['itemType'], itemId: string) => {
      if (!currentUser) {
        notify('Please sign in to save bookmarks.', 'info');
        return;
      }
      const id = `${currentUser.uid}_${itemType}_${itemId}`;
      const exists = bookmarks.some((b) => b.id === id);
      if (mode === 'firebase' && db) {
        if (exists) {
          await deleteDoc(doc(db, 'bookmarks', id));
        } else {
          await setDoc(doc(db, 'bookmarks', id), {
            id,
            userId: currentUser.uid,
            itemType,
            itemId,
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        setBookmarks((prev) => {
          const next = exists
            ? prev.filter((b) => b.id !== id)
            : [
                {
                  id,
                  userId: currentUser.uid,
                  itemType,
                  itemId,
                  createdAt: new Date().toISOString(),
                },
                ...prev,
              ];
          saveLocal(STORAGE_KEYS.bookmarks, next, bcRef.current);
          return next;
        });
      }
      notify(exists ? 'Removed from bookmarks.' : 'Saved to bookmarks.', 'success');
    },
    [mode, currentUser, bookmarks, notify]
  );

  // ---- Flashcard Progress ----
  const getFlashcardStatus = useCallback(
    (flashcardId: string): FlashcardReviewStatus | undefined => {
      if (!currentUser) return undefined;
      return flashcardProgress.find(
        (p) => p.userId === currentUser.uid && p.flashcardId === flashcardId
      )?.status;
    },
    [flashcardProgress, currentUser]
  );

  const setFlashcardStatus = useCallback(
    async (flashcardId: string, status: FlashcardReviewStatus | null) => {
      if (!currentUser) {
        notify('Please sign in to save flashcard progress.', 'info');
        return;
      }
      const id = `${currentUser.uid}_${flashcardId}`;
      if (mode === 'firebase' && db) {
        if (!status) {
          await deleteDoc(doc(db, 'flashcard_progress', id));
        } else {
          await setDoc(doc(db, 'flashcard_progress', id), {
            id,
            userId: currentUser.uid,
            flashcardId,
            status,
            updatedAt: new Date().toISOString(),
          });
        }
      } else {
        setFlashcardProgress((prev) => {
          const filtered = prev.filter((p) => p.id !== id);
          const next = status
            ? [
                {
                  id,
                  userId: currentUser.uid,
                  flashcardId,
                  status,
                  updatedAt: new Date().toISOString(),
                },
                ...filtered,
              ]
            : filtered;
          saveLocal(STORAGE_KEYS.progress, next, bcRef.current);
          return next;
        });
      }
    },
    [mode, currentUser, notify]
  );

  const resetLocalSampleData = useCallback(() => {
    if (mode !== 'local') return;
    setArticles(SAMPLE_ARTICLES);
    saveLocal(STORAGE_KEYS.articles, SAMPLE_ARTICLES, bcRef.current);
    setSubmissions(SAMPLE_SUBMISSIONS);
    saveLocal(STORAGE_KEYS.submissions, SAMPLE_SUBMISSIONS, bcRef.current);
    setStaticGkTopics(SAMPLE_STATIC_GK);
    saveLocal(STORAGE_KEYS.staticGk, SAMPLE_STATIC_GK, bcRef.current);
    setFlashcards(SAMPLE_FLASHCARDS);
    saveLocal(STORAGE_KEYS.flashcards, SAMPLE_FLASHCARDS, bcRef.current);
    setUserFlashcardDecks([]);
    saveLocal(STORAGE_KEYS.userFlashcardDecks, [], bcRef.current);
    setUserFlashcards([]);
    saveLocal(STORAGE_KEYS.userFlashcards, [], bcRef.current);
    setUserNewsCollections([]);
    saveLocal(STORAGE_KEYS.userNewsCollections, [], bcRef.current);
    setUserNewsCollectionItems([]);
    saveLocal(STORAGE_KEYS.userNewsCollectionItems, [], bcRef.current);
    setCategories(DEFAULT_CATEGORIES_META);
    saveLocal(STORAGE_KEYS.categories, DEFAULT_CATEGORIES_META, bcRef.current);
    setModerationLogs(SAMPLE_MODERATION_LOGS);
    saveLocal(STORAGE_KEYS.logs, SAMPLE_MODERATION_LOGS, bcRef.current);
    setUsers(SAMPLE_USERS);
    saveLocal(STORAGE_KEYS.users, SAMPLE_USERS, bcRef.current);
    setBookmarks([]);
    saveLocal(STORAGE_KEYS.bookmarks, [], bcRef.current);
    setFlashcardProgress([]);
    saveLocal(STORAGE_KEYS.progress, [], bcRef.current);
    notify('Local sample data reset to defaults.', 'info');
  }, [mode, notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      mode,
      currentUser,
      authLoading,
      isAdmin,
      articles,
      submissions,
      staticGkTopics,
      flashcards,
      userFlashcardDecks,
      userFlashcards,
      userNewsCollections,
      userNewsCollectionItems,
      bookmarks,
      flashcardProgress,
      categories,
      moderationLogs,
      users,
      toasts,
      notify,
      dismissToast,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      sendPasswordReset,
      logout,
      loginDemoRole,
      submitNewsContribution,
      resubmitSubmission,
      approveSubmission,
      rejectSubmission,
      requestChangesSubmission,
      updatePublishedArticle,
      publishArticleFromDocument,
      unpublishArticle,
      saveStaticGKTopic,
      deleteStaticGKTopic,
      saveFlashcard,
      deleteFlashcard,
      saveUserFlashcardDeck,
      deleteUserFlashcardDeck,
      saveUserFlashcard,
      deleteUserFlashcard,
      saveUserNewsCollection,
      deleteUserNewsCollection,
      setNewsCollectionArticle,
      updateCategoryMeta,
      updateUserRole,
      isBookmarked,
      toggleBookmark,
      getFlashcardStatus,
      setFlashcardStatus,
      resetLocalSampleData,
    }),
    [
      mode,
      currentUser,
      authLoading,
      isAdmin,
      articles,
      submissions,
      staticGkTopics,
      flashcards,
      userFlashcardDecks,
      userFlashcards,
      userNewsCollections,
      userNewsCollectionItems,
      bookmarks,
      flashcardProgress,
      categories,
      moderationLogs,
      users,
      toasts,
      notify,
      dismissToast,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      sendPasswordReset,
      logout,
      loginDemoRole,
      submitNewsContribution,
      resubmitSubmission,
      approveSubmission,
      rejectSubmission,
      requestChangesSubmission,
      updatePublishedArticle,
      publishArticleFromDocument,
      unpublishArticle,
      saveStaticGKTopic,
      deleteStaticGKTopic,
      saveFlashcard,
      deleteFlashcard,
      saveUserFlashcardDeck,
      deleteUserFlashcardDeck,
      saveUserFlashcard,
      deleteUserFlashcard,
      saveUserNewsCollection,
      deleteUserNewsCollection,
      setNewsCollectionArticle,
      updateCategoryMeta,
      updateUserRole,
      isBookmarked,
      toggleBookmark,
      getFlashcardStatus,
      setFlashcardStatus,
      resetLocalSampleData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
