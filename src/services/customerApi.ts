export type OrderStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  price: string | number;
  isFinalSale: boolean;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: string | number;
  lineTotal: string | number;
  itemConditionNote: string | null;
  product: ProductRecord;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  orderDate: string;
  status: OrderStatus;
  subtotal: string | number;
  total: string | number;
  currency: string;
  paymentMethod: string;
  shippingAddress: string;
  notes: string | null;
  items: OrderItemRecord[];
}

export interface CustomerRecord {
  id: string;
  userId: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string | null;
  company: string | null;
  tier: string;
  defaultPayoutMethod: string;
  backupPayoutMethod: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: 'CUSTOMER' | 'ADMIN';
    createdAt: string;
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load data');
  }
  return data as T;
}

export const customerApi = {
  getMyProfile(): Promise<{ customer: CustomerRecord }> {
    return fetchJson<{ customer: CustomerRecord }>('/api/customers/me');
  },

  getMyOrders(): Promise<{ orders: OrderRecord[] }> {
    return fetchJson<{ orders: OrderRecord[] }>('/api/customers/me/orders');
  },

  getOrderById(id: string): Promise<{ order: OrderRecord }> {
    return fetchJson<{ order: OrderRecord }>(
      `/api/orders/${encodeURIComponent(id)}`
    );
  },
};
