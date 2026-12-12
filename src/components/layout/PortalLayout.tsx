import type { ReactNode } from 'react';
import type { PortalPage } from '../../types/portal';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

interface PortalLayoutProps {
  currentPage: PortalPage;
  onNavigate: (page: PortalPage) => void;
  onLogout: () => void;
  customerName: string;
  activeRequestCount: number;
  children: ReactNode;
}

export function PortalLayout({
  currentPage,
  onNavigate,
  onLogout,
  customerName,
  activeRequestCount,
  children,
}: PortalLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-[#0F172A]">
      <Navbar
        currentPage={currentPage}
        onNavigate={onNavigate}
        onLogout={onLogout}
        customerName={customerName}
        activeRequestCount={activeRequestCount}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
      <Footer onNavigate={onNavigate} />
      {currentPage !== 'support-chat' && (
        <button
          type="button"
          onClick={() => onNavigate('support-chat')}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/20 transition hover:bg-indigo-700"
          aria-label="Open AI Customer Support"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15">AI</span>
          <span className="hidden sm:inline">Customer Support</span>
        </button>
      )}
    </div>
  );
}
