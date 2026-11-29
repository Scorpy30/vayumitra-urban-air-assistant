import type { ImpactMetrics } from '../types/airQuality';

interface ImpactTabPanelProps {
  impact: ImpactMetrics;
}

/**
 * Displays quantified personal PM2.5 exposure avoided, weekly emissions saved, and assumptions.
 */
export function ImpactTabPanel({ impact }: ImpactTabPanelProps) {
  const optimizedBarPct = Math.max(
    8,
    Math.min(
      100,
      Math.round(
        (impact.optimizedDailyInhaledUg / Math.max(1, impact.baselineDailyInhaledUg)) * 100,
      ),
    ),
  );

  return (
    <div
      id="panel-impact"
      role="tabpanel"
      aria-labelledby="tab-impact"
      className="mt-4 space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5">
          <div className="text-xs font-medium text-teal-800">PM2.5 Inhaled Avoided</div>
          <div className="mt-1 text-2xl font-extrabold text-teal-950">
            {impact.exposureAvoidedUg} µg/day
          </div>
          <div className="mt-0.5 text-xs text-teal-800">
            {impact.exposureReductionPct}% lower than unmitigated routine
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-xs font-medium text-slate-600">Cigarette-Eq. Avoided</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {impact.cigaretteEquivalentsAvoided} / day
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            Per person (Berkeley Earth scale)
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
          <div className="text-xs font-medium text-emerald-800">Weekly CO₂ Saved</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-950">
            {impact.weeklyCo2SavedKg} kg
          </div>
          <div className="mt-0.5 text-xs text-emerald-800">
            -{impact.weeklyPm25ExhaustSavedG}g PM2.5 &amp; -{impact.weeklyNoxSavedG}g NOₓ
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
          <div className="text-xs font-medium text-amber-900">Weekly Fuel Savings</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-950">
            ₹{impact.weeklyFuelCostSavedInr}
          </div>
          <div className="mt-0.5 text-xs text-amber-900">
            From transit shifts &amp; trip chaining
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
          <span>Unmitigated Baseline: {impact.baselineDailyInhaledUg} µg/day</span>
          <span>With Your Active Plan: {impact.optimizedDailyInhaledUg} µg/day</span>
        </div>
        <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-teal-600 transition-all"
            style={{ width: `${optimizedBarPct}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          Calculation Transparency &amp; Assumptions
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
          {impact.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

