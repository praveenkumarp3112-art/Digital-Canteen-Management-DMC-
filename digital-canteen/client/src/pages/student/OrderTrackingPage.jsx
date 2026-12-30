import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Receipt, RefreshCw } from 'lucide-react';
import { api } from '../../api/client.js';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { StatusStepper } from '../../components/common/StatusStepper.jsx';
import { formatCurrency, formatDateTime } from '../../utils/format.js';

export function OrderTrackingPage() {
  const { id } = useParams();
  const location = useLocation();
  const justPlaced = Boolean(location.state?.justPlaced);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadOrder = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError('');
      try {
        const res = await api.get(`/orders/${id}`);
        setOrder(res.order);
      } catch (err) {
        setError(err.message || 'Could not load order details.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadOrder(false);
  }, [loadOrder]);

  // Live poll every 5 seconds while order is not yet collected
  useEffect(() => {
    if (!order || order.status === 'COLLECTED') return undefined;
    const timer = setInterval(() => loadOrder(true), 5000);
    return () => clearInterval(timer);
  }, [order, loadOrder]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-slate-500">
        Loading order status...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="card p-6 text-center">
          <p className="font-semibold text-rose-700">{error || 'Order not found.'}</p>
          <Link to="/orders" className="btn-secondary mt-4">
            Back to My Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-orange-600"
        >
          <ArrowLeft className="h-4 w-4" />
          My Orders
        </Link>
        <button
          type="button"
          onClick={() => loadOrder(true)}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-stone-100"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {justPlaced && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          Order confirmed! Show your token number at the pickup counter when it turns Ready.
        </div>
      )}

      {/* Digital Token Card */}
      <div className="card mb-6 overflow-hidden">
        <div className="bg-slate-900 px-6 py-6 text-center text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-orange-400">
            Pickup Token Number
          </p>
          <p className="mt-1 text-5xl font-extrabold tracking-tight">{order.tokenNumber}</p>
          <div className="mt-3 flex items-center justify-center gap-3">
            <StatusBadge status={order.status} />
            <span className="text-xs text-slate-300">
              {order.status === 'COLLECTED' ? 'Order completed' : 'Auto-updating every 5s'}
            </span>
          </div>
        </div>

        <div className="p-6">
          <StatusStepper currentStatus={order.status} statusHistory={order.statusHistory} />
        </div>
      </div>

      {/* Receipt & Payment Details */}
      <div className="card p-6">
        <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-orange-600" />
            <h2 className="text-base font-bold text-slate-900">Order Summary</h2>
          </div>
          <span className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</span>
        </div>

        <div className="divide-y divide-stone-100">
          {order.items.map((item) => (
            <div key={item.menuItemId} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <p className="font-semibold text-slate-900">
                  {item.quantity} × {item.name}
                </p>
                <p className="text-xs text-slate-500">{formatCurrency(item.unitPrice)} each</p>
              </div>
              <p className="font-bold text-slate-900">{formatCurrency(item.lineTotal)}</p>
            </div>
          ))}
        </div>

        {order.notes && (
          <div className="mt-3 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-slate-600">
            <span className="font-semibold text-slate-700">Note:</span> {order.notes}
          </div>
        )}

        <div className="mt-4 space-y-1.5 border-t border-stone-100 pt-4 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatCurrency(order.subtotal)}</span>
          </div>
          {order.taxAmount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Tax</span>
              <span>{formatCurrency(order.taxAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold text-slate-900">
            <span>Total Paid / Due</span>
            <span>{formatCurrency(order.totalAmount)}</span>
          </div>
        </div>

        {order.payment && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs">
            <div>
              <span className="font-semibold text-slate-700">Payment:</span> {order.payment.method}{' '}
              {order.payment.payerHint && `(${order.payment.payerHint})`}
              <span className="ml-2 text-slate-400">Ref: {order.payment.referenceCode}</span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-bold ${
                order.payment.status === 'PAID'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {order.payment.status === 'PAID' ? 'PAID' : 'PAY AT COUNTER'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
