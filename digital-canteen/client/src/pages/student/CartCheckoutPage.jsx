import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  CreditCard,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { VegBadge } from '../../components/common/VegBadge.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { formatCurrency } from '../../utils/format.js';

const PAYMENT_METHODS = [
  {
    id: 'UPI',
    label: 'UPI',
    desc: 'Instant simulated UPI payment',
    icon: Smartphone,
  },
  {
    id: 'CARD',
    label: 'Card',
    desc: 'Simulated debit/credit card',
    icon: CreditCard,
  },
  {
    id: 'CASH',
    label: 'Cash',
    desc: 'Pay at counter on pickup',
    icon: Banknote,
  },
];

export function CartCheckoutPage() {
  const { isAuthenticated, role } = useAuth();
  const { items, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [taxRate, setTaxRate] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [upiId, setUpiId] = useState('student@upi');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('123');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/health')
      .then((res) => {
        if (typeof res.taxRate === 'number') setTaxRate(res.taxRate);
      })
      .catch(() => {});
  }, []);

  const estimatedTax = Number((subtotal * taxRate).toFixed(2));
  const estimatedTotal = Number((subtotal + estimatedTax).toFixed(2));

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');

    if (!isAuthenticated) {
      toast.info('Please sign in as a student to place your order.');
      navigate('/login', { state: { from: '/cart' } });
      return;
    }

    if (role !== 'STUDENT') {
      setError('Only student accounts can place orders.');
      return;
    }

    const paymentDetails = {};
    if (paymentMethod === 'UPI') {
      if (!/^[a-zA-Z0-9._-]{2,50}@[a-zA-Z]{2,30}$/.test(upiId.trim())) {
        setError('Please enter a valid UPI ID (e.g., name@upi).');
        return;
      }
      paymentDetails.upiId = upiId.trim();
    } else if (paymentMethod === 'CARD') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length !== 16) {
        setError('Enter a valid 16-digit simulated card number.');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) {
        setError('Enter card expiry as MM/YY.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setError('Enter a 3 or 4 digit CVV.');
        return;
      }
      // Privacy: never transmit full card number or CVV to backend
      paymentDetails.cardLast4 = digits.slice(-4);
    }

    setSubmitting(true);
    try {
      const payload = {
        items: items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity })),
        paymentMethod,
        paymentDetails,
        notes: notes.trim() || undefined,
      };
      const res = await api.post('/orders', payload);
      clearCart();
      toast.success(res.message);
      navigate(`/orders/${res.order.id}`, { state: { justPlaced: true } });
    } catch (err) {
      setError(err.message || 'Could not place order. Please review your cart.');
      toast.error(err.message || 'Order placement failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Explore today's canteen menu and add your favorite items to get started."
          action={
            <Link to="/" className="btn-primary">
              Browse Menu
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-orange-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to menu
      </Link>

      <h1 className="mb-6 text-2xl font-extrabold text-slate-900">Your Cart & Checkout</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cart Items */}
        <section className="space-y-3 lg:col-span-7">
          {items.map((item) => (
            <div key={item.menuItemId} className="card flex items-center justify-between gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <VegBadge isVeg={item.isVeg} />
                  <h2 className="truncate text-base font-bold text-slate-900">{item.name}</h2>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {formatCurrency(item.price)} each • Stock: {item.stockQty}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 p-1">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.menuItemId, item.quantity - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm hover:bg-stone-100"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[22px] text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const res = updateQuantity(item.menuItemId, item.quantity + 1);
                      if (!res.ok) toast.error(res.message);
                    }}
                    disabled={item.quantity >= item.stockQty}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm hover:bg-stone-100 disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="min-w-[68px] text-right text-sm font-bold text-slate-900">
                  {formatCurrency(item.price * item.quantity)}
                </p>

                <button
                  type="button"
                  onClick={() => removeItem(item.menuItemId)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <div className="card p-4">
            <label htmlFor="notes" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Cooking instructions (optional)
            </label>
            <textarea
              id="notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Less spicy chutney, extra spoon..."
              className="input-field resize-none"
            />
          </div>
        </section>

        {/* Simulated Payment & Summary */}
        <section className="lg:col-span-5">
          <form onSubmit={handlePlaceOrder} className="card space-y-5 p-5 sm:p-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">Simulated Payment Method</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Demo mode — no real money is charged.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(m.id);
                        setError('');
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                        active
                          ? 'border-orange-600 bg-orange-50 text-orange-800'
                          : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {paymentMethod === 'UPI' && (
              <div>
                <label htmlFor="upiId" className="mb-1 block text-xs font-semibold text-slate-700">
                  UPI ID (simulated)
                </label>
                <input
                  id="upiId"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@upi"
                  className="input-field"
                />
              </div>
            )}

            {paymentMethod === 'CARD' && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="cardNo" className="mb-1 block text-xs font-semibold text-slate-700">
                    Card number (demo only — never stored)
                  </label>
                  <input
                    id="cardNo"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4242 4242 4242 4242"
                    className="input-field"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="exp" className="mb-1 block text-xs font-semibold text-slate-700">
                      Expiry
                    </label>
                    <input
                      id="exp"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="12/28"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="cvv" className="mb-1 block text-xs font-semibold text-slate-700">
                      CVV
                    </label>
                    <input
                      id="cvv"
                      type="password"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="123"
                      className="input-field"
                    />
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'CASH' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                Your order will be queued right away. Pay {formatCurrency(estimatedTotal)} at the
                counter when collecting your token.
              </div>
            )}

            <div className="space-y-2 border-t border-stone-100 pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{taxRate > 0 ? `GST (${Math.round(taxRate * 100)}%)` : 'Taxes'}</span>
                <span>{taxRate > 0 ? formatCurrency(estimatedTax) : 'Included'}</span>
              </div>
              <div className="flex justify-between border-t border-stone-100 pt-2 text-base font-extrabold text-slate-900">
                <span>Total</span>
                <span>{formatCurrency(estimatedTotal)}</span>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting
                ? 'Placing order...'
                : isAuthenticated
                ? `Place Order • ${formatCurrency(estimatedTotal)}`
                : 'Sign in to Checkout'}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Final prices &amp; stock are verified securely on the server.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
