import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { PortalPage } from '../../types/portal';
import { Footer } from './Footer';
import { Navbar } from './Navbar';
import type { CustomerNotification } from '../../services/notificationApi';

interface PortalLayoutProps {
  currentPage: PortalPage;
  onNavigate: (page: PortalPage) => void;
  onLogout: () => void;
  customerName: string;
  activeRequestCount: number;
  unreadNotificationCount: number;
  notifications: CustomerNotification[];
  notificationError: string | null;
  onMarkNotificationRead: (id: string) => Promise<void>;
  children: ReactNode;
}

export function PortalLayout({
  currentPage,
  onNavigate,
  onLogout,
  customerName,
  activeRequestCount,
  unreadNotificationCount,
  notifications,
  notificationError,
  onMarkNotificationRead,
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
        unreadNotificationCount={unreadNotificationCount}
        notifications={notifications}
        notificationError={notificationError}
        onMarkNotificationRead={onMarkNotificationRead}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
      <Footer onNavigate={onNavigate} />
      <button
        type="button"
        onClick={() =>
          onNavigate(currentPage === 'support-chat' ? 'home' : 'support-chat')
        }
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-900/20 transition hover:bg-indigo-700"
        aria-label={
          currentPage === 'support-chat'
            ? 'Close AI Customer Support and return home'
            : 'Open AI Customer Support'
        }
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15">
          {currentPage === 'support-chat' ? <X className="h-4 w-4" /> : 'AI'}
        </span>
        <span className="hidden sm:inline">
          {currentPage === 'support-chat' ? 'Back to portal' : 'Customer Support'}
        </span>
      </button>
    </div>
  );
}
