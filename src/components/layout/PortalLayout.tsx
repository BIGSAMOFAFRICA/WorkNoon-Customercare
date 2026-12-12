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
    </div>
  );
}
