import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PingviteProvider } from './context/PingviteContext';
import { PingProvider } from './context/PingContext';
import { PingBar } from './components/PingBar';
import { Navbar } from './components/Navbar';
import { ScrollManager } from './components/ScrollManager';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';

/** Loads a page's code only when someone opens it, so the home page arrives sooner. */
function lazyPage<K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) {
  return lazy(() => load().then((module) => ({ default: module[name] })));
}

const loadEventPage = () => import('./pages/EventDetailPage');
const EventDetailPage = lazyPage(loadEventPage, 'EventDetailPage');
const PingPage = lazyPage(() => import('./pages/PingPage'), 'PingPage');
const InvitePage = lazyPage(() => import('./pages/InvitePage'), 'InvitePage');
const MyTicketsPage = lazyPage(() => import('./pages/MyTicketsPage'), 'MyTicketsPage');
const HostEventPage = lazyPage(() => import('./pages/HostEventPage'), 'HostEventPage');
const SavedPage = lazyPage(() => import('./pages/SavedPage'), 'SavedPage');
const DashboardPage = lazyPage(() => import('./pages/DashboardPage'), 'DashboardPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');
const CelebrationPage = lazyPage(() => import('./pages/CelebrationPage'), 'CelebrationPage');
const InvitationBuilderPage = lazyPage(
  () => import('./pages/InvitationBuilderPage'),
  'InvitationBuilderPage'
);
const loadStatic = () => import('./pages/StaticPages');
const AboutPage = lazyPage(loadStatic, 'AboutPage');
const FaqsPage = lazyPage(loadStatic, 'FaqsPage');
const ContactPage = lazyPage(loadStatic, 'ContactPage');
const HelpPage = lazyPage(loadStatic, 'HelpPage');
const PrivacyPolicyPage = lazyPage(loadStatic, 'PrivacyPolicyPage');
const CancellationPolicyPage = lazyPage(loadStatic, 'CancellationPolicyPage');
const RefundPolicyPage = lazyPage(loadStatic, 'RefundPolicyPage');
const TermsPage = lazyPage(loadStatic, 'TermsPage');

// The event page is the usual next step, so fetch it once the browser is idle.
if (typeof window !== 'undefined') {
  const prefetch = () => void loadEventPage();
  if ('requestIdleCallback' in window) window.requestIdleCallback(prefetch, { timeout: 4000 });
  else setTimeout(prefetch, 2500);
}

/** Shown for a moment while a page's code loads. */
const PageLoading: React.FC = () => (
  <div className="mx-auto max-w-7xl animate-pulse px-4 py-10 sm:px-6 lg:px-8" aria-busy="true">
    <div className="h-9 w-64 rounded-full bg-black/[0.06]" />
    <div className="mt-4 h-4 w-96 max-w-full rounded-full bg-black/[0.05]" />
    <div className="mt-8 h-72 rounded-[24px] bg-black/[0.05]" />
  </div>
);

const queryClient = new QueryClient();

/** Keeps personal invitation and shortlist links out of the visitor statistics. */
const hidePrivateLinks = (event: BeforeSendEvent): BeforeSendEvent => {
  const url = new URL(event.url);
  url.searchParams.delete('invite');
  url.pathname = url.pathname.replace(/^\/(ping|invite|celebrate)\/.+/, '/$1');
  // A host's secret key travels after #; it must never be recorded.
  url.hash = '';
  return { ...event, url: url.toString() };
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PingviteProvider>
        <PingProvider>
          <BrowserRouter>
            <ScrollManager />
            <div className="flex min-h-screen flex-col bg-white text-black">
              <Navbar />
              <main className="flex-1">
                <Suspense fallback={<PageLoading />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/explore" element={<HomePage exploreMode />} />
                    <Route path="/events/:slug" element={<EventDetailPage />} />
                    <Route path="/ping/:slug" element={<PingPage />} />
                    <Route path="/invite/:slug" element={<InvitePage />} />
                    <Route path="/celebrate/:slug" element={<CelebrationPage />} />
                    <Route path="/my-tickets" element={<MyTicketsPage />} />
                    <Route path="/host" element={<HostEventPage />} />
                    <Route path="/invitations" element={<InvitationBuilderPage />} />
                    <Route path="/saved" element={<SavedPage />} />
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/profile" element={<ProfilePage />} />

                    {/* Company & Support */}
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/faqs" element={<FaqsPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/help" element={<HelpPage />} />

                    {/* Legal & Policies */}
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/cancellation" element={<CancellationPolicyPage />} />
                    <Route path="/refund" element={<RefundPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />

                    {/* Fallback */}
                    <Route path="*" element={<HomePage />} />
                  </Routes>
                </Suspense>
              </main>
              <Footer />
              <PingBar />
            </div>
          </BrowserRouter>
        </PingProvider>
      </PingviteProvider>
      <Analytics beforeSend={hidePrivateLinks} />
    </QueryClientProvider>
  );
}

export default App;
