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
import { EventDetailPage } from './pages/EventDetailPage';
import { PingPage } from './pages/PingPage';
import { InvitePage } from './pages/InvitePage';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { HostEventPage } from './pages/HostEventPage';
import { InvitationBuilderPage } from './pages/InvitationBuilderPage';
import {
  AboutPage,
  CancellationPolicyPage,
  ContactPage,
  FaqsPage,
  HelpPage,
  PrivacyPolicyPage,
  RefundPolicyPage,
  TermsPage,
} from './pages/StaticPages';

const queryClient = new QueryClient();

/** Keeps personal invitation and shortlist links out of the visitor statistics. */
const hidePrivateLinks = (event: BeforeSendEvent): BeforeSendEvent => {
  const url = new URL(event.url);
  url.searchParams.delete('invite');
  url.pathname = url.pathname.replace(/^\/(ping|invite)\/.+/, '/$1');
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
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/explore" element={<HomePage exploreMode />} />
                  <Route path="/events/:slug" element={<EventDetailPage />} />
                  <Route path="/ping/:slug" element={<PingPage />} />
                  <Route path="/invite/:slug" element={<InvitePage />} />
                  <Route path="/my-tickets" element={<MyTicketsPage />} />
                  <Route path="/host" element={<HostEventPage />} />
                  <Route path="/invitations" element={<InvitationBuilderPage />} />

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
