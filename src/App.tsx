import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { CurrentAffairsPage } from './pages/CurrentAffairsPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { ContributePage } from './pages/ContributePage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { StaticGKPage } from './pages/StaticGKPage';
import { SearchPage } from './pages/SearchPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { InfoPage } from './pages/InfoPage';

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/current-affairs" element={<CurrentAffairsPage />} />
              <Route path="/article/:id" element={<ArticleDetailPage />} />
              <Route path="/contribute" element={<ContributePage />} />
              <Route path="/flashcards" element={<FlashcardsPage />} />
              <Route path="/static-gk" element={<StaticGKPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/bookmarks" element={<BookmarksPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/info/:section" element={<InfoPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}
