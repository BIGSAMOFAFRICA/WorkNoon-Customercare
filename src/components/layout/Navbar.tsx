import { useState } from 'react';
import {
  FileText,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { PortalPage } from '../../types/portal';
import type { CustomerNotification } from '../../services/notificationApi';
import { NotificationBell } from './NotificationBell';

interface NavbarProps {
  currentPage: PortalPage;
  onNavigate: (page: PortalPage) => void;
  onLogout: () => void;
  customerName: string;
  activeRequestCount: number;
  unreadNotificationCount: number;
  notifications: CustomerNotification[];
  notificationError: string | null;
  onMarkNotificationRead: (id: string) => Promise<void>;
}

interface NavItem {
  id: PortalPage;
  label: string;
  icon: typeof Home;
  badge?: number;
}

export function Navbar({
  currentPage,
  onNavigate,
  onLogout,
  customerName,
  activeRequestCount,
  unreadNotificationCount,
  notifications,
  notificationError,
  onMarkNotificationRead,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'submit-refund', label: 'Request a Refund', icon: RotateCcw },
    { id: 'support-chat', label: 'AI Customer Support', icon: MessageCircle },
    {
      id: 'my-requests',
      label: 'My Requests',
      icon: FileText,
      badge: activeRequestCount,
    },
    { id: 'help-center', label: 'Help Center', icon: HelpCircle },
  ];

  const initials = customerName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSelect = (page: PortalPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* WORKNOON Branding */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg py-1 pr-2 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-wider text-[#0F172A]">
              WORKNOON
            </span>
            <span className="text-[11px] font-medium text-slate-500 leading-none">
              Customer Support
            </span>
          </div>
        </button>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Customer Profile + Mobile Toggle */}
        <div className="flex items-center gap-2">
          <NotificationBell
            unreadCount={unreadNotificationCount}
            notifications={notifications}
            error={notificationError}
            onMarkRead={onMarkNotificationRead}
          />
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            aria-label="Customer Profile"
            className={`hidden sm:inline-flex items-center gap-2.5 rounded-full border px-2.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              currentPage === 'profile'
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              {initials}
            </span>
            <span className="max-w-[120px] truncate text-xs font-medium">
              {customerName}
            </span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F172A] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleSelect('profile')}
              className={`mt-1 flex items-center gap-2.5 rounded-lg border-t border-slate-100 px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                currentPage === 'profile'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <User className="h-4 w-4" />
              <span>Customer Profile ({customerName})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLogout();
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
