# Aspirant's Brief — AFCAT & CDS Current Affairs Platform

A minimal, responsive, community-driven Current Affairs and Static GK platform built for **AFCAT** and **CDS** examination aspirants.

**Core workflow:**
`User submits News URL → Server safely extracts article → Gemini AI generates structured brief & flashcards → Admin verifies → Published live in real time`

---

## Key Features

- **Editorial Navy / White / Slate UI** with Light & Dark mode, mobile drawer navigation, and print-ready study sheets.
- **Today's Important Current Affairs & Archive** with all 16 categories, Exam relevance (`AFCAT` / `CDS` / `Both`), Date / Month / Year filters, and monthly archive counts.
- **Standardised Article Detail Format**: Title, Category, Publication & Event dates, *Why in News?*, Summary, Key Highlights, Important Facts & Figures table, clearly separated Related Static GK (with `Verify GK` flags), Source link, Contributor, Administrator verification badge, and interactive flashcards.
- **AI-Powered URL Contribution**: Users submit only a news article URL. The Node.js backend performs SSRF-safe fetching, HTML boilerplate stripping (`@mozilla/readability` + `jsdom`), paywall/access-restriction detection, duplicate URL normalization & title similarity checks, and structured JSON extraction using the official **Google Gemini API (`@google/genai`, `gemini-4-hydrogen`)** with Zod schema validation.
- **Admin Verification Dashboard**: Protected by role checks (UI + Firestore Security Rules). Includes Overview KPIs, Verification Queue (inline article & flashcard editing, duplicate warnings, AI uncertainty flags, Approve & Publish live, Reject with reason, Request Changes), admin-only PDF news import (AI-generated, editable drafts published individually), Published Articles manager, Static GK manager, Flashcards manager, Categories manager, User Role manager, and Moderation Logs audit trail.
- **Flashcards System**: Click or `Space` to flip, `←`/`→` navigate, Shuffle, filter by category/exam/month/year/status, Learned / Needs Revision tracking, bookmarking, and progress bar. Signed-in users can create, edit, and group their own private flashcards into named decks.
- **Static GK Repository**: All 14 core subjects with subtopics, study notes, important facts, linked current affairs, and revision flashcards.
- **Global Search & Bookmarks**: Search titles, keywords, organisations, personalities, countries, Static GK, and flashcards. Save Current Affairs, Static GK, and Flashcards. Create private news groups and organize published articles from each article page.
- **Real-Time Updates**: Uses Firestore `onSnapshot` listeners in Firebase Mode, and `BroadcastChannel` + `localStorage` cross-tab sync in Local Sample Mode.

---

## Quick Start (Local Development)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Users can enter **their own Gemini API key** directly on the `/contribute` page (BYOK — stored only in their browser and forwarded per-request via the `x-gemini-api-key` header; never logged or saved on the server).

Optionally, you can also set a default fallback key on the backend (never prefix with `VITE_`):
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
```

### Admin PDF news import

The Admin Dashboard's **Import PDF** tab accepts daily news PDFs up to 8 MB. Gemini extracts separate news items into editable drafts; an administrator must review and publish each draft. The PDF is sent to the backend for processing and is not stored by the application.

The backend verifies the Firebase ID token through Firebase Authentication and checks the user's `users/{uid}.role` or `admin` custom claim before processing the file. This check uses the signed-in user's Firestore access and existing security rules; no service-account credentials are required. Set `FIREBASE_PROJECT_ID` if the backend serves a different Firebase project. The feature is unavailable in Local Sample Mode because its demo identities cannot be securely verified by the backend.

### 3. Run frontend + backend extraction API together
```bash
npm run dev:all
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001` (proxied at `/api` by Vite)

To run separately:
```bash
npm run dev          # Vite frontend only
npm run dev:server   # Express AI & article extractor API
```

> **Note on Local Sample Mode:** If `VITE_FIREBASE_*` variables are left blank, the app runs in clearly labelled **Local Sample Mode** with accurate reference sample entries (`isSample: true`) and cross-tab real-time sync. Quick demo sign-in buttons (`Aspirant Demo` / `Admin Demo`) appear **only** in Local Sample Mode and disappear automatically once Firebase is configured.

---

## Configuring Firebase (Cloud Mode)

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com/).
2. Enable **Authentication** → Sign-in methods: **Email/Password** and **Google**.
3. Create a **Cloud Firestore** database.
4. Copy your Web App config values into `.env`:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
5. Deploy Firestore rules and composite indexes included in this repository:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

### Database Collections
- `users`
- `news_submissions`
- `published_articles`
- `static_gk_topics`
- `flashcards`
- `user_flashcard_decks`
- `user_flashcards`
- `user_news_collections`
- `user_news_collection_items`
- `bookmarks`
- `flashcard_progress`
- `categories`
- `moderation_logs`

---

## Creating the First Administrator

For security, users cannot self-promote to `admin` (`firestore.rules` strictly blocks changing `role` from the client).

1. Sign up normally via the app with your administrator email.
2. Open **Firebase Console → Firestore Database → `users` → `{your-uid}`**.
3. Change the `role` field from `"user"` to `"admin"`.
4. *(Recommended for production)* Also set a Firebase Custom Claim `admin: true` via the Firebase Admin SDK script.
5. Refresh the app — the **Admin** navigation tab and `/admin` dashboard will now be accessible.

---

## Security Highlights

- **API Key Isolation**: `GEMINI_API_KEY` stays strictly on the backend (`server/`). Never exposed in frontend bundles.
- **SSRF Protection (`server/urlSecurity.js`)**: Rejects non-HTTP(S) schemes, credentials in URLs, non-standard ports, localhost/internal hostnames, and DNS resolutions pointing to private/loopback/link-local/reserved IPv4 & IPv6 addresses. Re-validates every redirect hop.
- **Paywall & Access Respect**: Returns clear errors on HTTP 401/403/429/451 or detected subscriber gates. Never fabricates article content from a URL alone.
- **Prompt Injection Defense**: Extracted web text is wrapped inside `<UNTRUSTED_ARTICLE_TEXT>` delimiters with explicit system instructions treating it strictly as untrusted data.
- **Structured Output Validation**: Gemini JSON responses are strictly validated with `zod` on the backend before returning to the preview UI.
- **Rate Limiting**: Express rate limiting (`20 AI extractions/hour/IP` and `60 API reqs/min/IP`) protects API quotas.
- **Firestore Security Rules (`firestore.rules`)**: Enforces public-read/admin-write on published content & flashcards, owner-only bookmarks/progress and private user-created flashcards/news groups, contributor-only submission creation with status locked to `Pending Verification`, and append-only `moderation_logs`.

---

## Deployment

### Frontend (Vercel or Firebase Hosting)
- Build command: `npm run build`
- Output directory: `dist`
- Set `VITE_FIREBASE_*` and `VITE_API_BASE_URL` (pointing to your deployed Node API server) in your hosting environment variables.

For Firebase Hosting:
```bash
npm run build
firebase deploy --only hosting
```

### Backend API (`server/`)
Deploy `server/` to any Node 20+ host (Render, Railway, Fly.io, Google Cloud Run) with:
- Start command: `npm run start:server`
- Environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-4-hydrogen`, `ALLOWED_ORIGINS=https://your-frontend-domain.com`, `PORT=3001`.

---

## Project Structure

```text
├── server/
│   ├── index.js              # Express API, CORS, helmet, rate limits
│   ├── urlSecurity.js        # URL normalization & SSRF IP/DNS protection
│   ├── extractor.js          # Safe HTML fetch + Readability extraction
│   └── geminiProcessor.js    # @google/genai structured JSON + Zod schema
├── src/
│   ├── components/           # Header, Footer, ArticleCard, FlashcardView, Badges
│   ├── context/              # ThemeContext, AppContext (Firebase + Local Mode)
│   ├── data/                 # Clearly labelled sample development data
│   ├── lib/                  # Constants, URL normalization, duplicate detection
│   ├── pages/                # Home, CurrentAffairs, ArticleDetail, Contribute,
│   │                         # Flashcards, StaticGK, Search, Bookmarks, Auth,
│   │                         # Profile, AdminDashboard, Info
│   ├── services/             # firebase.ts, api.ts
│   └── types/                # TypeScript domain models
├── firestore.rules           # Role-based Firestore security rules
├── firestore.indexes.json    # Composite Firestore query indexes
├── firebase.json             # Firebase Hosting & Firestore config
└── .env.example              # Environment variable template
```

---

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run dev:server` — Start Express extraction & Gemini API server
- `npm run dev:all` — Start both concurrently
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm run check:server` — Syntax-check backend modules
- `npm run build` — Production build (`tsc -b && vite build`)
