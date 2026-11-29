import { CheckCircle2, Circle } from 'lucide-react';
import type { IndoorHack } from '../types/airQuality';

interface IndoorHacksTabPanelProps {
  indoorHacks: IndoorHack[];
  completedHackIds: string[];
  exposureReductionPct: number;
  onToggleHack: (hackId: string) => void;
}

/**
 * Interactive indoor air quality action checklist updating exposure reduction live.
 */
export function IndoorHacksTabPanel({
  indoorHacks,
  completedHackIds,
  exposureReductionPct,
  onToggleHack,
}: IndoorHacksTabPanelProps) {
  return (
    <div
      id="panel-indoor"
      role="tabpanel"
      aria-labelledby="tab-indoor"
      className="mt-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-950">
        <span>
          Check off actions you adopt today to recalculate your household’s{' '}
          <strong>PM2.5 exposure reduction</strong> live.
        </span>
        <span className="font-bold">
          {completedHackIds.length}/{indoorHacks.length} active ({exposureReductionPct}% total cut)
        </span>
      </div>

      {indoorHacks.map((hack) => {
        const checked = completedHackIds.includes(hack.id);
        return (
          <div
            key={hack.id}
            className={`rounded-xl border p-4 transition ${
              checked ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                aria-label={`Toggle ${hack.title}`}
                onClick={() => onToggleHack(hack.id)}
                className="mt-0.5 shrink-0 text-teal-700 hover:text-teal-900"
              >
                {checked ? (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Circle className="h-5 w-5 text-slate-400" aria-hidden="true" />
                )}
              </button>

              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{hack.title}</h3>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      {hack.category}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
                      -{hack.estimatedIndoorPmReductionPct}% indoor PM2.5
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                      {hack.budgetTag}
                    </span>
                  </div>
                </div>

                <p className="mt-1.5 text-sm text-slate-800">{hack.actionDetail}</p>
                <p className="mt-1.5 text-xs text-slate-600">
                  <strong className="text-slate-800">Science: </strong>
                  {hack.whyItWorks}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

