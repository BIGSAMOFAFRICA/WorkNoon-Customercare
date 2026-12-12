import { useState } from 'react';
import { PortalLayout } from './components/layout/PortalLayout';
import {
  FAQ_ITEMS,
  HELP_ARTICLES,
  MOCK_CUSTOMER,
  MOCK_ELIGIBLE_ORDERS,
  MOCK_REFUND_REQUESTS,
  SUPPORT_CATEGORIES,
} from './data/mockData';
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

export function App() {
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
  const [customer, setCustomer] = useState<CustomerProfile>(MOCK_CUSTOMER);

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
      customerName={customer.fullName}
      activeRequestCount={activeRequestCount}
    >
      {currentPage === 'home' && (
        <HomePage
          customerName={customer.fullName}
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
        <ProfilePage profile={customer} onUpdateProfile={setCustomer} />
      )}
    </PortalLayout>
  );
}

export default App;
