import { CalendarClock, Home, TrendingDown } from 'lucide-react';
import { useState } from 'react';
import type {
  ImpactMetrics,
  IndoorHack,
  RoutineRecommendation,
} from '../types/airQuality';
import { ImpactTabPanel } from './ImpactTabPanel';
import { IndoorHacksTabPanel } from './IndoorHacksTabPanel';
import { RoutineTabPanel } from './RoutineTabPanel';

interface RecommendationsTabsProps {
  routines: RoutineRecommendation[];
  indoorHacks: IndoorHack[];
  completedHackIds: string[];
  onToggleHack: (hackId: string) => void;
  impact: ImpactMetrics;
}

type TabKey = 'routine' | 'indoor' | 'impact';

const TABS: Array<{ key: TabKey; label: string; icon: typeof CalendarClock }> = [
  { key: 'routine', label: 'Low-Emission Routine', icon: CalendarClock },
  { key: 'indoor', label: 'Indoor Air Hacks', icon: Home },
  { key: 'impact', label: 'Direct Impact & Savings', icon: TrendingDown },
];

/**
 * Accessible tabbed container switching between Routine, Indoor Hacks, and Direct Impact.
 */
export function RecommendationsTabs({
  routines,
  indoorHacks,
  completedHackIds,
  onToggleHack,
  impact,
}: RecommendationsTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('routine');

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
        {TABS.map(({ key, label, icon: Icon }) => {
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

      {activeTab === 'routine' && <RoutineTabPanel routines={routines} />}

      {activeTab === 'indoor' && (
        <IndoorHacksTabPanel
          indoorHacks={indoorHacks}
          completedHackIds={completedHackIds}
          exposureReductionPct={impact.exposureReductionPct}
          onToggleHack={onToggleHack}
        />
      )}

      {activeTab === 'impact' && <ImpactTabPanel impact={impact} />}
    </section>
  );
}
