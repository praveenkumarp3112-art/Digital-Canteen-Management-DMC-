import { Check, ChefHat, ClipboardCheck, PackageCheck } from 'lucide-react';
import { ORDER_STEPS, STATUS_META, formatDateTime } from '../../utils/format.js';

const STEP_ICONS = {
  PLACED: ClipboardCheck,
  PREPARING: ChefHat,
  READY: PackageCheck,
  COLLECTED: Check,
};

export function StatusStepper({ currentStatus, statusHistory = [] }) {
  const currentIdx = ORDER_STEPS.indexOf(currentStatus);
  const historyMap = new Map(statusHistory.map((h) => [h.status, h]));

  return (
    <div className="w-full">
      <div className="grid grid-cols-4 gap-2">
        {ORDER_STEPS.map((step, idx) => {
          const Icon = STEP_ICONS[step];
          const isCompleted = idx <= currentIdx;
          const isCurrent = idx === currentIdx;
          const entry = historyMap.get(step);

          return (
            <div key={step} className="relative flex flex-col items-center text-center">
              {idx > 0 && (
                <div
                  className={`absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2 ${
                    idx <= currentIdx ? 'bg-orange-500' : 'bg-stone-200'
                  }`}
                />
              )}
              <div
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                  isCurrent
                    ? 'border-orange-600 bg-orange-600 text-white shadow-md shadow-orange-200'
                    : isCompleted
                    ? 'border-orange-500 bg-orange-50 text-orange-600'
                    : 'border-stone-200 bg-white text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p
                className={`mt-2 text-xs font-semibold sm:text-sm ${
                  isCompleted ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {STATUS_META[step].label}
              </p>
              {entry && (
                <p className="mt-0.5 hidden text-[11px] text-slate-500 sm:block">
                  {formatDateTime(entry.changedAt)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
