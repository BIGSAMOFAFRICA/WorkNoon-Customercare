export type PortalPage =
  | 'home'
  | 'submit-refund'
  | 'my-requests'
  | 'help-center'
  | 'support-chat'
  | 'profile';

export type RefundStatus =
  | 'approved'
  | 'under_review'
  | 'action_required'
  | 'refunded'
  | 'declined';

export type RefundReason =
  | 'damaged_item'
  | 'wrong_item'
  | 'never_arrived'
  | 'duplicate_charge'
  | 'subscription_cancel'
  | 'quality_issue';

export interface RefundTimelineStep {
  id: string;
  label: string;
  timestamp: string;
  completed: boolean;
  current?: boolean;
  note?: string;
}

export interface RefundRequest {
  id: string;
  orderId: string;
  itemName: string;
  category: string;
  amount: number;
  currency: string;
  reason: RefundReason;
  reasonLabel: string;
  status: RefundStatus;
  submittedAt: string;
  updatedAt: string;
  estimatedResolution: string;
  payoutMethod: string;
  customerNotes: string;
  aiSummary: string;
  timeline: RefundTimelineStep[];
}

export interface EligibleOrder {
  orderId: string;
  itemName: string;
  purchaseDate: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  eligibleUntil: string;
  category: string;
}

export interface SupportCategory {
  id: string;
  title: string;
  description: string;
  iconName: 'rotate-ccw' | 'package-x' | 'credit-card' | 'truck' | 'shield-check' | 'file-text';
  targetPage: PortalPage;
  presetReason?: RefundReason;
  helpTopic?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export interface HelpArticle {
  id: string;
  title: string;
  summary: string;
  category: string;
  readTime: string;
  steps: string[];
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  tier: string;
  memberSince: string;
  location: string;
  defaultPayoutMethod: string;
  backupPayoutMethod: string;
  notifications: {
    emailUpdates: boolean;
    smsAlerts: boolean;
    instantPayoutAlerts: boolean;
    weeklyDigest: boolean;
  };
}
