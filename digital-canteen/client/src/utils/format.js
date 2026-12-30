const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(amount) {
  const value = Number(amount || 0);
  if (Number.isInteger(value)) {
    return `₹${value.toLocaleString('en-IN')}`;
  }
  return inrFormatter.format(value);
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function getElapsedMinutes(isoString) {
  if (!isoString) return 0;
  const diffMs = Date.now() - new Date(isoString).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

export function formatElapsed(isoString) {
  const mins = getElapsedMinutes(isoString);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs}h ${rem}m ago` : `${hrs}h ago`;
}

export const STATUS_META = {
  PLACED: {
    label: 'Placed',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
    actionLabel: 'Start Preparing',
  },
  PREPARING: {
    label: 'Preparing',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    actionLabel: 'Mark Ready',
  },
  READY: {
    label: 'Ready',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    actionLabel: 'Mark Collected',
  },
  COLLECTED: {
    label: 'Collected',
    badgeClass: 'bg-stone-100 text-slate-600 border-stone-200',
    dotClass: 'bg-slate-400',
    actionLabel: null,
  },
};

export const ORDER_STEPS = ['PLACED', 'PREPARING', 'READY', 'COLLECTED'];

export function getHomePathForRole(role) {
  if (role === 'ADMIN') return '/admin';
  if (role === 'KITCHEN') return '/kitchen';
  return '/';
}

export function getTodayInputValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
