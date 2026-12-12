import type { PortalPage } from '../../types/portal';

interface FooterProps {
  onNavigate: (page: PortalPage) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="font-semibold tracking-wider text-[#0F172A]">
            WORKNOON
          </span>
          <span aria-hidden="true">•</span>
          <span>Customer Refund &amp; Support Portal</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            All systems operational
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('submit-refund')}
            className="hover:text-indigo-600 transition-colors cursor-pointer"
          >
            Request a Refund
          </button>
          <button
            type="button"
            onClick={() => onNavigate('my-requests')}
            className="hover:text-indigo-600 transition-colors cursor-pointer"
          >
            Track Requests
          </button>
          <button
            type="button"
            onClick={() => onNavigate('help-center')}
            className="hover:text-indigo-600 transition-colors cursor-pointer"
          >
            Help Center
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="hover:text-indigo-600 transition-colors cursor-pointer"
          >
            Account Settings
          </button>
        </div>
      </div>
    </footer>
  );
}
