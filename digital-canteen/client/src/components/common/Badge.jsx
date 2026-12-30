import { STATUS_META } from '../../utils/format.js';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.PLACED;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function StockBadge({ stockQty, lowStockThreshold, isAvailable = true }) {
  if (!isAvailable) {
    return (
      <span className="inline-flex items-center rounded-full border border-stone-300 bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
        Unavailable
      </span>
    );
  }
  if (stockQty <= 0) {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
        Out of stock
      </span>
    );
  }
  if (stockQty <= lowStockThreshold) {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        Only {stockQty} left
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
      In stock ({stockQty})
    </span>
  );
}
