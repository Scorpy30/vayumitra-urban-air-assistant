import { Leaf } from 'lucide-react';
import type { RiskLevel, RoutineRecommendation } from '../types/airQuality';

interface RoutineTabPanelProps {
  routines: RoutineRecommendation[];
}

const RISK_STYLES: Record<RiskLevel, string> = {
  low: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  caution: 'bg-amber-100 text-amber-900 border-amber-200',
  high: 'bg-orange-100 text-orange-950 border-orange-200',
  critical: 'bg-rose-100 text-rose-950 border-rose-300',
};

/**
 * Displays personalized Morning, Afternoon, and Evening low-emission routines.
 */
export function RoutineTabPanel({ routines }: RoutineTabPanelProps) {
  return (
    <div
      id="panel-routine"
      role="tabpanel"
      aria-labelledby="tab-routine"
      className="mt-4 space-y-3"
    >
      {routines.map((slot) => (
        <article
          key={slot.period}
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900">{slot.period}</span>
              <span className="text-xs text-slate-500">{slot.timeWindow}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">
                Forecast PM2.5: <strong>~{slot.expectedPm25} µg/m³</strong>
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  RISK_STYLES[slot.riskLevel]
                }`}
              >
                {slot.riskLevel} risk
              </span>
            </div>
          </div>

          <h3 className="mt-2 text-sm font-semibold text-teal-900">{slot.headline}</h3>
          <p className="mt-1 text-sm text-slate-800">{slot.action}</p>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
              <strong className="text-slate-900">Why this matters: </strong>
              {slot.whyItMatters}
            </div>
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-2.5 text-xs text-teal-950">
              <strong className="inline-flex items-center gap-1 text-teal-900">
                <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                Low-Emission Choice:
              </strong>{' '}
              {slot.lowEmissionTip}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

