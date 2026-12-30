export function VegBadge({ isVeg, showLabel = false }) {
  const color = isVeg
    ? { border: 'border-emerald-600', dot: 'bg-emerald-600', text: 'text-emerald-700', label: 'Veg' }
    : { border: 'border-rose-600', dot: 'bg-rose-600', text: 'text-rose-700', label: 'Non-Veg' };

  return (
    <span className="inline-flex items-center gap-1" title={color.label}>
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] ${color.border}`}
      >
        <span className={`h-2 w-2 rounded-full ${color.dot}`} />
      </span>
      {showLabel && <span className={`text-xs font-medium ${color.text}`}>{color.label}</span>}
    </span>
  );
}
