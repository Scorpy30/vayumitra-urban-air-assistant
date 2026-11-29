import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Home,
  Leaf,
  TrendingDown,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ImpactMetrics,
  IndoorHack,
  RiskLevel,
  RoutineRecommendation,
} from '../types/airQuality';

interface RecommendationsTabsProps {
  routines: RoutineRecommendation[];
  indoorHacks: IndoorHack[];
  completedHackIds: string[];
  onToggleHack: (hackId: string) => void;
  impact: ImpactMetrics;
}

type TabKey = 'routine' | 'indoor' | 'impact';

const RISK_STYLES: Record<RiskLevel, string> = {
  low: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  caution: 'bg-amber-100 text-amber-900 border-amber-200',
  high: 'bg-orange-100 text-orange-950 border-orange-200',
  critical: 'bg-rose-100 text-rose-950 border-rose-300',
};

export function RecommendationsTabs({
  routines,
  indoorHacks,
  completedHackIds,
  onToggleHack,
  impact,
}: RecommendationsTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('routine');

  const tabs: Array<{ key: TabKey; label: string; icon: typeof CalendarClock }> = [
    { key: 'routine', label: 'Low-Emission Routine', icon: CalendarClock },
    { key: 'indoor', label: 'Indoor Air Hacks', icon: Home },
    { key: 'impact', label: 'Direct Impact & Savings', icon: TrendingDown },
  ];

  return (
    <section
      aria-label="Personalized air quality guidance"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div
        role="tablist"
        aria-label="Action categories"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {tabs.map(({ key, label, icon: Icon }) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              role="tab"
              id={`tab-${key}`}
              aria-selected={selected}
              aria-controls={`panel-${key}`}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                selected
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {activeTab === 'routine' && (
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
                <div className="rounded-lg bg-white p-2.5 text-xs text-slate-700 border border-slate-200">
                  <strong className="text-slate-900">Why this matters: </strong>
                  {slot.whyItMatters}
                </div>
                <div className="rounded-lg bg-teal-50/70 p-2.5 text-xs text-teal-950 border border-teal-200">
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
      )}

      {activeTab === 'indoor' && (
        <div
          id="panel-indoor"
          role="tabpanel"
          aria-labelledby="tab-indoor"
          className="mt-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50 px-3.5 py-2.5 text-xs text-teal-950 border border-teal-200">
            <span>
              Check off actions you adopt today to recalculate your household’s{' '}
              <strong>PM2.5 exposure reduction</strong> live.
            </span>
            <span className="font-bold">
              {completedHackIds.length}/{indoorHacks.length} active ({impact.exposureReductionPct}% total cut)
            </span>
          </div>

          {indoorHacks.map((hack) => {
            const checked = completedHackIds.includes(hack.id);
            return (
              <div
                key={hack.id}
                className={`rounded-xl border p-4 transition ${
                  checked
                    ? 'border-teal-300 bg-teal-50/40'
                    : 'border-slate-200 bg-white'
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
      )}

      {activeTab === 'impact' && (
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
                style={{
                  width: `${Math.max(
                    8,
                    Math.min(
                      100,
                      Math.round(
                        (impact.optimizedDailyInhaledUg /
                          Math.max(1, impact.baselineDailyInhaledUg)) *
                          100,
                      ),
                    ),
                  )}%`,
                }}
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
      )}
    </section>
  );
}

