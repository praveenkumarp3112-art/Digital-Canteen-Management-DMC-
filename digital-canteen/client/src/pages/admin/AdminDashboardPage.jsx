import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  IndianRupee,
  PackagePlus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { StockBadge } from '../../components/common/Badge.jsx';
import {
  formatCurrency,
  formatShortDate,
  getTodayInputValue,
} from '../../utils/format.js';

export function AdminDashboardPage() {
  const toast = useToast();
  const [selectedDate, setSelectedDate] = useState(getTodayInputValue());
  const [topDays, setTopDays] = useState(7);
  const [summary, setSummary] = useState(null);
  const [topItems, setTopItems] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restockingId, setRestockingId] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, topRes, lowRes] = await Promise.all([
        api.get('/admin/dashboard/summary', { params: { date: selectedDate } }),
        api.get('/admin/dashboard/top-items', { params: { days: topDays, limit: 8 } }),
        api.get('/admin/dashboard/low-stock'),
      ]);
      setSummary(sumRes);
      setTopItems(topRes.items || []);
      setLowStock(lowRes.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, topDays]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickRestock = async (item, addQty = 10) => {
    setRestockingId(item.id);
    try {
      const res = await api.patch(`/admin/menu/${item.id}/stock`, {
        stockQty: addQty,
        mode: 'add',
      });
      toast.success(`Added ${addQty} to ${item.name} (now ${res.item.stockQty}).`);
      await loadDashboard();
    } catch (err) {
      toast.error(err.message || 'Failed to restock item.');
    } finally {
      setRestockingId(null);
    }
  };

  const chartData = (summary?.salesTrend || []).map((row) => ({
    ...row,
    label: formatShortDate(row.date),
  }));

  const maxUnits = Math.max(...topItems.map((t) => t.unitsSold), 1);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Daily sales overview, popular dishes, and live low-stock alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="input-field w-auto py-2"
            aria-label="Filter dashboard date"
          />
          <button type="button" onClick={loadDashboard} className="btn-secondary py-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Daily Sales
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <IndianRupee className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary ? formatCurrency(summary.summary.totalRevenue) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Avg order:{' '}
            <span className="font-semibold text-slate-700">
              {summary ? formatCurrency(summary.summary.avgOrderValue) : '—'}
            </span>
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Orders
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <ShoppingBag className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary ? summary.summary.totalOrders : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary
              ? `${summary.summary.statusBreakdown.COLLECTED} collected • ${
                  summary.summary.statusBreakdown.PLACED +
                  summary.summary.statusBreakdown.PREPARING +
                  summary.summary.statusBreakdown.READY
                } active`
              : '—'}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Stock Alerts
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary
              ? summary.inventory.lowStockCount + summary.inventory.outOfStockCount
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary
              ? `${summary.inventory.outOfStockCount} out of stock • ${summary.inventory.lowStockCount} low`
              : '—'}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Active Users
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary ? summary.users.students : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary
              ? `${summary.users.kitchenStaff} kitchen • ${summary.users.admins} admin`
              : '—'}
          </p>
        </div>
      </section>

      {/* Sales Trend & Payment Breakdown */}
      <section className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-8">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-orange-600" />
            <h2 className="text-base font-bold text-slate-900">7-Day Revenue Trend</h2>
          </div>
          {chartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-400">
              No sales recorded in this 7-day window.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Revenue']}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#e7e5e4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#ea580c" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-4">
          <h2 className="mb-4 text-base font-bold text-slate-900">Payment Breakdown</h2>
          {!summary || summary.paymentBreakdown.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No payments for this date.</p>
          ) : (
            <div className="space-y-3">
              {summary.paymentBreakdown.map((p) => (
                <div
                  key={p.method}
                  className="rounded-xl border border-stone-200 bg-stone-50 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{p.method}</span>
                    <span className="text-sm font-extrabold text-slate-900">
                      {formatCurrency(p.amount)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{p.count} orders</span>
                    <span>
                      Paid: {formatCurrency(p.paidAmount)}
                      {p.pendingAmount > 0 ? ` • Pending: ${formatCurrency(p.pendingAmount)}` : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Top Items & Low-Stock Alerts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Top-Selling Items</h2>
            <select
              value={topDays}
              onChange={(e) => setTopDays(Number(e.target.value))}
              className="input-field w-auto py-1.5 text-xs"
            >
              <option value={1}>Today</option>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>

          {topItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No item sales yet.</p>
          ) : (
            <div className="space-y-3">
              {topItems.map((item, idx) => (
                <div key={item.menuItemId}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-800">
                      <span className="mr-2 text-xs font-bold text-slate-400">#{idx + 1}</span>
                      {item.name}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {item.unitsSold} sold •{' '}
                      <span className="text-slate-900">{formatCurrency(item.revenue)}</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-orange-500 transition-all"
                      style={{ width: `${Math.max(8, (item.unitsSold / maxUnits) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Low-Stock Alerts
            </h2>
            <Link to="/admin/menu" className="text-xs font-semibold text-orange-600 hover:underline">
              Manage all
            </Link>
          </div>

          {lowStock.length === 0 ? (
            <p className="py-8 text-center text-sm text-emerald-700">
              All menu items are comfortably stocked!
            </p>
          ) : (
            <div className="space-y-2.5">
              {lowStock.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <StockBadge
                        stockQty={item.stockQty}
                        lowStockThreshold={item.lowStockThreshold}
                        isAvailable={item.isAvailable}
                      />
                      <span className="text-[11px] text-slate-400">
                        Alert ≤ {item.lowStockThreshold}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={restockingId === item.id}
                    onClick={() => handleQuickRestock(item, 10)}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <PackagePlus className="h-3.5 w-3.5" />
                    {restockingId === item.id ? '...' : '+10'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
