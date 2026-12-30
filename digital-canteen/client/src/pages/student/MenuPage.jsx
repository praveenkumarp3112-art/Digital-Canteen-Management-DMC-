import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { StockBadge } from '../../components/common/Badge.jsx';
import { VegBadge } from '../../components/common/VegBadge.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { formatCurrency } from '../../utils/format.js';

export function MenuPage() {
  const { role } = useAuth();
  const { items: cartItems, itemCount, subtotal, addItem, updateQuantity, syncWithMenu } = useCart();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canShop = !role || role === 'STUDENT';

  const cartQtyMap = useMemo(
    () => new Map(cartItems.map((c) => [c.menuItemId, c.quantity])),
    [cartItems]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [catRes, menuRes] = await Promise.all([
        api.get('/categories'),
        api.get('/menu'),
      ]);
      setCategories(catRes.categories || []);
      setMenuItems(menuRes.items || []);
      syncWithMenu(menuRes.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load the canteen menu.');
    } finally {
      setLoading(false);
    }
  }, [syncWithMenu]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== 'all' && item.categorySlug !== selectedCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (q) {
        const hay = `${item.name} ${item.description || ''} ${item.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, search, vegOnly]);

  const handleAdd = (item) => {
    const res = addItem(item, 1);
    if (!res.ok) {
      toast.error(res.message);
    } else {
      toast.success(`Added ${item.name} to cart`, 1800);
    }
  };

  const handleStep = (item, delta) => {
    const current = cartQtyMap.get(item.id) || 0;
    const res = updateQuantity(item.id, current + delta);
    if (!res.ok) toast.error(res.message);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      {/* Hero Banner */}
      <section className="mb-6 rounded-3xl bg-gradient-to-br from-orange-600 via-orange-500 to-amber-500 p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              Freshly prepared • Instant token pickup
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Today&apos;s Canteen Menu
            </h1>
            <p className="mt-1 max-w-xl text-sm text-orange-50 sm:text-base">
              Browse hot snacks, South Indian classics, wholesome meals, and chilled beverages.
              Order ahead and skip the break-time rush.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-white/20 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/30 sm:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh stock
          </button>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="mb-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dosa, samosa, chai, biryani..."
              className="input-field pl-10"
            />
          </div>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
              vegOnly
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                : 'border-stone-300 bg-white text-slate-700 hover:bg-stone-50'
            }`}
          >
            <VegBadge isVeg={true} />
            Veg Only
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white'
                : 'border border-stone-200 bg-white text-slate-600 hover:bg-stone-100'
            }`}
          >
            All ({menuItems.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                selectedCategory === cat.slug
                  ? 'bg-orange-600 text-white'
                  : 'border border-stone-200 bg-white text-slate-600 hover:bg-stone-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {/* Content */}
      {error && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card h-48 animate-pulse bg-stone-100" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No items match your filter"
          description="Try clearing your search or switching to another category."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
                setVegOnly(false);
              }}
              className="btn-secondary"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const qtyInCart = cartQtyMap.get(item.id) || 0;
            const disabled = !item.canOrder;

            return (
              <article
                key={item.id}
                className={`card flex flex-col justify-between p-5 transition ${
                  disabled ? 'opacity-70' : 'hover:border-orange-200 hover:shadow-md'
                }`}
              >
                <div>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <VegBadge isVeg={item.isVeg} />
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {item.categoryName}
                      </span>
                    </div>
                    <StockBadge
                      stockQty={item.stockQty}
                      lowStockThreshold={item.lowStockThreshold}
                      isAvailable={item.isAvailable}
                    />
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">{item.name}</h2>
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.description}</p>
                  )}
                </div>

                <div className="mt-4 flex items-end justify-between gap-3 border-t border-stone-100 pt-3.5">
                  <div>
                    <p className="text-xl font-extrabold text-slate-900">
                      {formatCurrency(item.price)}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />~{item.prepTimeMins} mins
                    </p>
                  </div>

                  {canShop && (
                    <div>
                      {qtyInCart > 0 ? (
                        <div className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 p-1">
                          <button
                            type="button"
                            onClick={() => handleStep(item, -1)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-orange-700 shadow-sm transition hover:bg-orange-100"
                            aria-label={`Remove one ${item.name}`}
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="min-w-[20px] text-center text-sm font-bold text-orange-900">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStep(item, 1)}
                            disabled={qtyInCart >= item.stockQty}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-40"
                            aria-label={`Add one more ${item.name}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleAdd(item)}
                          className="btn-primary py-2"
                        >
                          <Plus className="h-4 w-4" />
                          {disabled ? 'Unavailable' : 'Add'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sticky mobile/tablet cart bar */}
      {canShop && itemCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-30 mx-auto max-w-2xl">
          <Link
            to="/cart"
            className="flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-3.5 text-white shadow-xl transition hover:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600">
                <ShoppingCart className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'} in cart
                </p>
                <p className="text-xs text-slate-300">Subtotal {formatCurrency(subtotal)}</p>
              </div>
            </div>
            <span className="text-sm font-bold text-orange-400">Checkout →</span>
          </Link>
        </div>
      )}
    </div>
  );
}
