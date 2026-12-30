import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, RefreshCw } from 'lucide-react';
import { api } from '../../api/client.js';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { formatCurrency, formatDateTime } from '../../utils/format.js';

export function OrderHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/orders/my');
      setOrders(res.orders || []);
    } catch (err) {
      setError(err.message || 'Could not load your orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-500">Track active tokens and revisit past orders.</p>
        </div>
        <button type="button" onClick={loadOrders} className="btn-secondary py-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card h-28 animate-pulse bg-stone-100" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders yet"
          description="Place your first order from the menu to receive a live pickup token."
          action={
            <Link to="/" className="btn-primary">
              Explore Menu
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="card block p-5 transition hover:border-orange-300 hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 min-w-[68px] items-center justify-center rounded-xl bg-slate-900 px-3 text-sm font-extrabold text-white">
                    {order.tokenNumber}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={order.status} />
                      <span className="text-xs text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-center">
                  <div className="text-right">
                    <p className="text-base font-extrabold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </p>
                    {order.payment && (
                      <p className="text-[11px] font-medium text-slate-500">
                        {order.payment.method} • {order.payment.status}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
