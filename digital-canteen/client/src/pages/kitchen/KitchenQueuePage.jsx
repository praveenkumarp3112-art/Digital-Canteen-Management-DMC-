import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ChefHat, Clock, RefreshCw } from 'lucide-react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { STATUS_META, formatCurrency, formatElapsed } from '../../utils/format.js';

const QUEUE_TABS = [
  { id: 'active', label: 'Active Queue' },
  { id: 'PLACED', label: 'Placed' },
  { id: 'PREPARING', label: 'Preparing' },
  { id: 'READY', label: 'Ready' },
  { id: 'COLLECTED', label: 'Collected Today' },
];

export function KitchenQueuePage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('active');
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({ PLACED: 0, PREPARING: 0, READY: 0, COLLECTED: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadQueue = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError('');
      try {
        const res = await api.get('/orders/queue', { params: { status: activeTab } });
        setOrders(res.orders || []);
        setCounts(res.counts || { PLACED: 0, PREPARING: 0, READY: 0, COLLECTED: 0 });
        setLastUpdated(new Date());
      } catch (err) {
        setError(err.message || 'Failed to load kitchen queue.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab]
  );

  useEffect(() => {
    loadQueue(false);
  }, [loadQueue]);

  // Auto-refresh every 5 seconds for live kitchen display
  useEffect(() => {
    const timer = setInterval(() => loadQueue(true), 5000);
    return () => clearInterval(timer);
  }, [loadQueue]);

  const handleAdvance = async (order) => {
    if (!order.nextStatus) return;
    setUpdatingId(order.id);
    try {
      const res = await api.patch(`/orders/${order.id}/status`, {
        status: order.nextStatus,
      });
      toast.success(res.message);
      await loadQueue(true);
    } catch (err) {
      toast.error(err.message || 'Could not update order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const getTabCount = (id) => {
    if (id === 'active') return counts.PLACED + counts.PREPARING + counts.READY;
    return counts[id] || 0;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900">Kitchen Live Queue</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Live
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            Advance orders from Placed → Preparing → Ready → Collected.
            {lastUpdated && (
              <span className="ml-2 text-xs text-slate-400">
                Updated {lastUpdated.toLocaleTimeString('en-IN')}
              </span>
            )}
          </p>
        </div>
        <button type="button" onClick={() => loadQueue(true)} className="btn-secondary py-2">
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh now
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {QUEUE_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-stone-200 bg-white text-slate-600 hover:bg-stone-100'
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  active ? 'bg-orange-600 text-white' : 'bg-stone-100 text-slate-700'
                }`}
              >
                {getTabCount(tab.id)}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card h-64 animate-pulse bg-stone-100" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="All caught up!"
          description={
            activeTab === 'active'
              ? 'No active orders waiting right now. New student orders will appear automatically.'
              : `No orders in "${QUEUE_TABS.find((t) => t.id === activeTab)?.label}".`
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => {
            const actionLabel = STATUS_META[order.status]?.actionLabel;
            const isCashDue =
              order.payment && order.payment.method === 'CASH' && order.payment.status === 'PENDING';
            const cardAccent =
              order.status === 'READY'
                ? 'border-emerald-300 ring-1 ring-emerald-200'
                : order.status === 'PREPARING'
                ? 'border-amber-300'
                : 'border-stone-200';

            return (
              <article
                key={order.id}
                className={`card flex flex-col justify-between overflow-hidden ${cardAccent}`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/70 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl bg-slate-900 px-3 py-1.5 text-lg font-extrabold tracking-tight text-white">
                        {order.tokenNumber}
                      </span>
                      <div>
                        <StatusBadge status={order.status} />
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3 w-3" />
                          {formatElapsed(order.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900">
                        {formatCurrency(order.totalAmount)}
                      </p>
                      <p
                        className={`text-[11px] font-bold ${
                          isCashDue ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {isCashDue ? 'CASH DUE' : order.payment?.method || 'PAID'}
                      </p>
                    </div>
                  </div>

                  {/* Student & Items */}
                  <div className="p-5">
                    <p className="mb-3 text-xs font-medium text-slate-500">
                      Customer:{' '}
                      <span className="font-semibold text-slate-800">{order.student.name}</span>
                      {order.student.rollNo && ` (${order.student.rollNo})`}
                    </p>

                    <ul className="space-y-2">
                      {order.items.map((item) => (
                        <li
                          key={item.menuItemId}
                          className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-sm"
                        >
                          <span className="font-semibold text-slate-900">
                            <span className="mr-2 inline-flex h-6 min-w-[24px] items-center justify-center rounded-md bg-orange-100 px-1.5 text-xs font-extrabold text-orange-700">
                              {item.quantity}×
                            </span>
                            {item.name}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                        Note: {order.notes}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="border-t border-stone-100 px-5 py-3.5">
                  {actionLabel ? (
                    <button
                      type="button"
                      disabled={updatingId === order.id}
                      onClick={() => handleAdvance(order)}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition disabled:opacity-50 ${
                        order.status === 'PLACED'
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : order.status === 'PREPARING'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-slate-900 hover:bg-slate-800'
                      }`}
                    >
                      {updatingId === order.id ? 'Updating...' : actionLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <p className="py-1 text-center text-xs font-semibold text-slate-500">
                      Collected &amp; Completed
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
