import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PortalLayout } from './components/layout/PortalLayout';
import { useAuth } from './context/AuthContext';
import {
  FAQ_ITEMS,
  HELP_ARTICLES,
  MOCK_CUSTOMER,
  MOCK_ELIGIBLE_ORDERS,
  MOCK_REFUND_REQUESTS,
  SUPPORT_CATEGORIES,
} from './data/mockData';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { CustomerLoginPage } from './pages/auth/CustomerLoginPage';
import { CustomerRegisterPage } from './pages/auth/CustomerRegisterPage';
import { HelpCenterPage } from './pages/HelpCenterPage';
import { HomePage } from './pages/HomePage';
import { MyRequestsPage } from './pages/MyRequestsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SubmitRefundPage } from './pages/SubmitRefundPage';
import type {
  CustomerProfile,
  PortalPage,
  RefundReason,
  RefundRequest,
} from './types/portal';

type AuthScreen = 'customer-login' | 'customer-register' | 'admin-login';

export function App() {
  const { user, isLoading, logout } = useAuth();

  const [authScreen, setAuthScreen] = useState<AuthScreen>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      return 'admin-login';
    }
    return 'customer-login';
  });

  const [currentPage, setCurrentPage] = useState<PortalPage>('home');
  const [presetReason, setPresetReason] = useState<RefundReason | undefined>(
    undefined
  );
  const [selectedRequestId, setSelectedRequestId] = useState<
    string | undefined
  >(undefined);
  const [requests, setRequests] = useState<RefundRequest[]>(
    MOCK_REFUND_REQUESTS
  );
  const [customerProfile, setCustomerProfile] =
    useState<CustomerProfile>(MOCK_CUSTOMER);

  useEffect(() => {
    if (user && user.role === 'CUSTOMER') {
      setCustomerProfile((prev) => ({
        ...prev,
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        company: user.company ?? prev.company,
        phone: user.phone ?? prev.phone,
        location: user.location ?? prev.location,
        tier: user.tier,
        defaultPayoutMethod: user.defaultPayoutMethod,
        backupPayoutMethod: user.backupPayoutMethod,
      }));
    }
  }, [user]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-[#0F172A]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs animate-pulse">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-medium text-slate-600">
          Verifying your Worknoon session...
        </p>
      </div>
    );
  }

  // Unauthenticated routes
  if (!user) {
    if (authScreen === 'customer-register') {
      return (
        <CustomerRegisterPage
          onSwitchToLogin={() => setAuthScreen('customer-login')}
        />
      );
    }

    if (authScreen === 'admin-login') {
      return (
        <AdminLoginPage
          onBackToCustomerLogin={() => setAuthScreen('customer-login')}
        />
      );
    }

    return (
      <CustomerLoginPage
        onSwitchToRegister={() => setAuthScreen('customer-register')}
        onSwitchToAdmin={() => setAuthScreen('admin-login')}
      />
    );
  }

  // Protected ADMIN route
  if (user.role === 'ADMIN') {
    return <AdminDashboardPage />;
  }

  // Protected CUSTOMER portal
  const activeRequestCount = requests.filter(
    (r) => r.status === 'under_review' || r.status === 'action_required'
  ).length;

  const handleNavigate = (
    page: PortalPage,
    options?: { presetReason?: RefundReason; requestId?: string }
  ) => {
    setPresetReason(options?.presetReason);
    setSelectedRequestId(options?.requestId);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitMockRequest = (newRequest: RefundRequest) => {
    setRequests((prev) => [newRequest, ...prev]);
    setSelectedRequestId(newRequest.id);
  };

  return (
    <PortalLayout
      currentPage={currentPage}
      onNavigate={(page) => handleNavigate(page)}
      onLogout={() => void logout()}
      customerName={customerProfile.fullName}
      activeRequestCount={activeRequestCount}
    >
      {currentPage === 'home' && (
        <HomePage
          customerName={customerProfile.fullName}
          categories={SUPPORT_CATEGORIES}
          recentRequests={requests}
          faqs={FAQ_ITEMS}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'submit-refund' && (
        <SubmitRefundPage
          eligibleOrders={MOCK_ELIGIBLE_ORDERS}
          presetReason={presetReason}
          onSubmitMockRequest={handleSubmitMockRequest}
          onNavigate={(page) => handleNavigate(page)}
        />
      )}

      {currentPage === 'my-requests' && (
        <MyRequestsPage
          requests={requests}
          initialSelectedId={selectedRequestId}
          onNavigate={(page) => handleNavigate(page)}
        />
      )}

      {currentPage === 'help-center' && (
        <HelpCenterPage
          articles={HELP_ARTICLES}
          faqs={FAQ_ITEMS}
          onNavigate={(page) => handleNavigate(page)}
        />
      )}

      {currentPage === 'profile' && (
        <ProfilePage
          profile={customerProfile}
          onUpdateProfile={setCustomerProfile}
        />
      )}
    </PortalLayout>
  );
}

export default App;
