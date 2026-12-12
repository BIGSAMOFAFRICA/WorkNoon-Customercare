import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PortalLayout } from './components/layout/PortalLayout';
import { useAuth } from './context/AuthContext';
import {
  FAQ_ITEMS,
  HELP_ARTICLES,
  MOCK_CUSTOMER,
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
import { SupportChatPage } from './pages/SupportChatPage';
import { customerApi, type OrderRecord } from './services/customerApi';
import {
  notificationApi,
  type CustomerNotification,
} from './services/notificationApi';
import { refundApi, type RefundRecord } from './services/refundApi';
import type {
  CustomerProfile,
  PortalPage,
  RefundReason,
  RefundRequest,
} from './types/portal';

type AuthScreen = 'customer-login' | 'customer-register' | 'admin-login';

function mapRefundRecordToUi(r: RefundRecord): RefundRequest {
  const statusMap: Record<RefundRecord['decisionOutcome'], RefundRequest['status']> = {
    PENDING_REVIEW: 'under_review',
    APPROVED: 'approved',
    DENIED: 'declined',
    ESCALATED: 'under_review',
  };

  const reasonLabelMap: Record<RefundRecord['reason'], string> = {
    DAMAGED_ITEM: 'Item arrived damaged',
    WRONG_ITEM: 'Wrong item delivered',
    NEVER_ARRIVED: 'Package never arrived',
    DUPLICATE_CHARGE: 'Duplicate billing charge',
    SUBSCRIPTION_CANCEL: 'Subscription cancellation',
    QUALITY_ISSUE: 'Product quality issue',
    OTHER: 'Other issue',
  };

  return {
    id: r.requestNumber,
    orderId: r.order.orderNumber,
    itemName: r.product.name,
    category: r.product.category,
    amount: Number(r.requestedAmount),
    currency: 'USD',
    reason: 'damaged_item',
    reasonLabel: reasonLabelMap[r.reason] ?? r.reason,
    status: statusMap[r.decisionOutcome],
    submittedAt: new Date(r.createdAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    updatedAt: new Date(r.updatedAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    estimatedResolution:
      r.decisionOutcome === 'APPROVED'
        ? '1–3 business days'
        : r.decisionOutcome === 'DENIED'
          ? 'Closed'
          : 'Pending specialist review',
    payoutMethod: r.order.paymentMethod,
    customerNotes: r.explanation,
    aiSummary: r.decisionExplanation,
    timeline: [
      {
        id: 't1',
        label: 'Request submitted',
        timestamp: new Date(r.createdAt).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        completed: true,
      },
      {
        id: 't2',
        label: `Policy evaluation: ${r.decisionOutcome}`,
        timestamp: r.policyRulesTriggered.join(', '),
        completed: true,
        current: r.requiresHumanReview,
        note: r.decisionExplanation,
      },
    ],
  };
}

export function App() {
  const { user, isLoading, logout } = useAuth();
  const isAdminRoute =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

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
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [refundChatLaunch, setRefundChatLaunch] = useState<{
    requestNumber: string;
    explanation: string;
  } | null>(null);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  const loadCustomerData = useCallback(async () => {
    if (!user || user.role !== 'CUSTOMER') return;

    setOrdersLoading(true);
    setOrdersError(null);

    try {
      const [profileRes, ordersRes, refundsRes] = await Promise.all([
        customerApi.getMyProfile(),
        customerApi.getMyOrders(),
        refundApi.getMyRefunds(),
      ]);

      const c = profileRes.customer;
      setCustomerProfile((prev) => ({
        ...prev,
        id: c.id,
        fullName: c.user.fullName,
        email: c.user.email,
        company: c.company ?? prev.company,
        phone: c.phone ?? prev.phone,
        location: `${c.city}, ${c.state}`,
        tier: c.tier,
        defaultPayoutMethod: c.defaultPayoutMethod,
        backupPayoutMethod: c.backupPayoutMethod,
      }));
      setOrders(ordersRes.orders);
      setRequests(refundsRes.refunds.map(mapRefundRecordToUi));
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : 'Unable to load your order history.'
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadCustomerData();
  }, [loadCustomerData]);

  const loadNotifications = useCallback(async () => {
    if (!user || user.role !== 'CUSTOMER') {
      setNotifications([]);
      setUnreadNotificationCount(0);
      setNotificationError(null);
      return;
    }

    try {
      const result = await notificationApi.listMine();
      setNotifications(result.notifications);
      setUnreadNotificationCount(result.unreadCount);
      setNotificationError(null);
    } catch (err) {
      setNotificationError(
        err instanceof Error ? err.message : 'Unable to load notifications.'
      );
    }
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== 'CUSTOMER') return;

    void loadNotifications();
    const intervalId = window.setInterval(() => void loadNotifications(), 60_000);
    window.addEventListener('focus', loadNotifications);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', loadNotifications);
    };
  }, [loadNotifications, user]);

  const markNotificationRead = async (id: string) => {
    const result = await notificationApi.markAsRead(id);
    setNotifications((current) =>
      current.map((item) =>
        item.id === id ? { ...item, readAt: result.notification.readAt } : item
      )
    );
    setUnreadNotificationCount((count) => Math.max(0, count - 1));
  };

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

  if (isAdminRoute && user?.role !== 'ADMIN') {
    return (
      <AdminLoginPage
        onBackToCustomerLogin={() => {
          window.history.replaceState({}, '', '/');
          window.location.reload();
        }}
      />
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

  const handleRefundSubmitted = (refund: RefundRecord) => {
    const mapped = mapRefundRecordToUi(refund);
    setRequests((prev) => [mapped, ...prev]);
    setSelectedRequestId(mapped.id);
    setRefundChatLaunch({
      requestNumber: refund.requestNumber,
      explanation: refund.explanation,
    });
    setCurrentPage('support-chat');
    void loadNotifications();
  };

  return (
    <PortalLayout
      currentPage={currentPage}
      onNavigate={(page) => handleNavigate(page)}
      onLogout={() => void logout()}
      customerName={customerProfile.fullName}
      activeRequestCount={activeRequestCount}
      unreadNotificationCount={unreadNotificationCount}
      notifications={notifications}
      notificationError={notificationError}
      onMarkNotificationRead={markNotificationRead}
    >
      {currentPage === 'home' && (
        <HomePage
          customerName={customerProfile.fullName}
          categories={SUPPORT_CATEGORIES}
          recentRequests={requests}
          faqs={FAQ_ITEMS}
          orders={orders}
          ordersLoading={ordersLoading}
          ordersError={ordersError}
          onRetryOrders={() => void loadCustomerData()}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'submit-refund' && (
        <SubmitRefundPage
          orders={orders}
          ordersLoading={ordersLoading}
          presetReason={presetReason}
          onRefundSubmitted={handleRefundSubmitted}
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

      {currentPage === 'support-chat' && (
        <SupportChatPage
          initialRefund={refundChatLaunch}
          onInitialPromptHandled={() => setRefundChatLaunch(null)}
        />
      )}
    </PortalLayout>
  );
}

export default App;
