import { AlertCircle, Calendar, Package, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import type { OrderRecord, OrderStatus } from '../../services/customerApi';

interface OrderHistorySectionProps {
  orders: OrderRecord[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

const ORDER_STATUS_STYLE: Record<
  OrderStatus,
  { label: string; classes: string }
> = {
  DELIVERED: {
    label: 'Delivered',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  SHIPPED: {
    label: 'Shipped',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  PROCESSING: {
    label: 'Processing',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  PENDING: {
    label: 'Pending',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export function OrderHistorySection({
  orders,
  isLoading,
  error,
  onRetry,
}: OrderHistorySectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">
            Your Order History
          </h2>
          <p className="text-sm text-slate-600">
            Verified purchases linked to your Worknoon customer account.
          </p>
        </div>
      </div>

      {isLoading ? (
        <Card className="space-y-3 py-8 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <p className="text-sm text-slate-600">Loading your order history...</p>
        </Card>
      ) : error ? (
        <Card className="flex flex-col items-center justify-between gap-4 border-rose-200 bg-rose-50/50 sm:flex-row">
          <div className="flex items-center gap-2.5 text-sm text-rose-800">
            <AlertCircle className="h-4.5 w-4.5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </Button>
        </Card>
      ) : orders.length === 0 ? (
        <Card className="py-10 text-center">
          <Package className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-medium text-[#0F172A]">
            No orders found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Orders placed with your Worknoon account will appear here.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const badge = ORDER_STATUS_STYLE[order.status];
            const formattedDate = new Date(order.orderDate).toLocaleDateString(
              'en-US',
              { month: 'short', day: 'numeric', year: 'numeric' }
            );
            const totalAmount = Number(order.total).toFixed(2);

            return (
              <Card key={order.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-semibold text-indigo-600">
                      {order.orderNumber}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      {formattedDate}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-sm font-semibold text-[#0F172A]">
                      ${totalAmount} {order.currency}
                    </span>
                  </div>
                </div>

                <ul className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-sm"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-[#0F172A]">
                            {item.product.name}
                          </span>
                          <span className="text-xs text-slate-500">
                            × {item.quantity}
                          </span>
                          {item.product.isFinalSale && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                              Final Sale
                            </span>
                          )}
                        </div>
                        {item.itemConditionNote && (
                          <p className="text-xs text-amber-700">
                            Note: {item.itemConditionNote}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-600">
                        ${Number(item.lineTotal).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
