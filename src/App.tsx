import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PingviteProvider } from './context/PingviteContext';
import { PingProvider } from './context/PingContext';
import { PingBar } from './components/PingBar';
import { Navbar } from './components/Navbar';
import { ScrollManager } from './components/ScrollManager';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { Announcements } from './components/Announcements';
import { RequireAuth } from './components/RequireAuth';
import { RouteSkeleton } from './components/Skeleton';
import { AppTabBar, showsTabBar, TabBarSpacer } from './components/AppTabBar';
import { AdminBootSkeleton } from './admin/Skeletons';
import { startTracking, trackPageview } from './lib/track';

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
const LoginPage = lazyPage(() => import('./pages/LoginPage'), 'LoginPage');
const MePage = lazyPage(() => import('./pages/MePage'), 'MePage');
const AdminApp = lazyPage(() => import('./admin/AdminApp'), 'AdminApp');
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

/** While a page's code loads: a skeleton shaped like that page. */
const PageLoading: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin')) return <AdminBootSkeleton />;
  return <RouteSkeleton pathname={pathname} />;
};

const queryClient = new QueryClient();

/** Keeps personal invitation and shortlist links out of the visitor statistics. */
const hidePrivateLinks = (event: BeforeSendEvent): BeforeSendEvent | null => {
  // The team's own admin visits are not site traffic.
  if (new URL(event.url).pathname.startsWith('/admin')) return null;
  const url = new URL(event.url);
  url.searchParams.delete('invite');
  url.pathname = url.pathname.replace(/^\/(ping|invite|celebrate)\/.+/, '/$1');
  // A host's secret key travels after #; it must never be recorded.
  url.hash = '';
  return { ...event, url: url.toString() };
};

/** Records page views as the visitor moves around the public site. */
const RouteTracker: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => startTracking(), []);
  useEffect(() => trackPageview(pathname), [pathname]);
  return null;
};

/** The public site: header, footer, announcements and the shortlist bar. Phones and tablets get a tab bar instead of the footer. */
const PublicLayout: React.FC = () => {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-white text-black">
      <RouteTracker />
      <Navbar />
      <Announcements />
      <main className="flex-1">
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <PingBar />
      {showsTabBar(pathname) && <TabBarSpacer />}
      <AppTabBar />
    </div>
  );
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PingviteProvider>
        <PingProvider>
          <BrowserRouter>
            <ScrollManager />
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route path="/admin/*" element={<AdminApp />} />
                <Route
                  path="/login"
                  element={
                    <>
                      <RouteTracker />
                      <LoginPage />
                    </>
                  }
                />
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/explore" element={<HomePage exploreMode />} />
                  <Route path="/events/:slug" element={<EventDetailPage />} />
                  <Route path="/ping/:slug" element={<PingPage />} />
                  <Route path="/invite/:slug" element={<InvitePage />} />
                  <Route path="/celebrate/:slug" element={<CelebrationPage />} />

                  <Route path="/invitations" element={<InvitationBuilderPage />} />
                  <Route path="/saved" element={<SavedPage />} />
                  <Route path="/me" element={<MePage />} />

                  {/* Need an account */}
                  <Route element={<RequireAuth />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/my-tickets" element={<MyTicketsPage />} />
                    <Route path="/host" element={<HostEventPage />} />
                  </Route>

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
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </PingProvider>
      </PingviteProvider>
      <Analytics beforeSend={hidePrivateLinks} />
    </QueryClientProvider>
  );
}

export default App;
