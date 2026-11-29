import { Users, Sparkles } from 'lucide-react';
import { SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import type { CommuteMode, CookingFuel, HouseholdProfile } from '../types/airQuality';

interface HouseholdProfilePanelProps {
  profile: HouseholdProfile;
  onChangeProfile: (updated: HouseholdProfile) => void;
  onApplySamplePreset: (presetId: string) => void;
}

const COMMUTE_OPTIONS: Array<{ value: CommuteMode; label: string }> = [
  { value: 'petrol_car', label: 'Petrol / Diesel Car' },
  { value: 'two_wheeler', label: 'Two-Wheeler / Scooter' },
  { value: 'metro_train', label: 'Metro / Local Train' },
  { value: 'bus', label: 'City Bus / Shuttle' },
  { value: 'ev_cab', label: 'EV / Shared Cab' },
  { value: 'walk_cycle', label: 'Walk / Cycle' },
  { value: 'wfh', label: 'Work From Home' },
];

const COOKING_OPTIONS: Array<{ value: CookingFuel; label: string }> = [
  { value: 'lpg', label: 'LPG Gas' },
  { value: 'mixed', label: 'LPG + Electric' },
  { value: 'induction', label: 'Induction / Electric' },
];

export function HouseholdProfilePanel({
  profile,
  onChangeProfile,
  onApplySamplePreset,
}: HouseholdProfilePanelProps) {
  function updateField<K extends keyof HouseholdProfile>(
    key: K,
    value: HouseholdProfile[K],
  ) {
    onChangeProfile({ ...profile, [key]: value, id: 'custom' });
  }

  return (
    <aside
      aria-label="Household and lifestyle profile"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <h2 className="text-base font-bold text-slate-900">
          Household &amp; Lifestyle Profile
        </h2>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Recommendations adapt to who lives with you, how you commute, and your home setup.
      </p>

      <div className="mt-3">
        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          1-Click Sample Households (Demo Inputs)
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
          {SAMPLE_HOUSEHOLD_PRESETS.map((preset) => {
            const active = profile.id === preset.profile.id;
            return (
              <button
                key={preset.profile.id}
                type="button"
                onClick={() => onApplySamplePreset(preset.profile.id)}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-teal-600 bg-teal-50 text-teal-950'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-semibold">{preset.profile.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-600">{preset.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      <hr className="my-4 border-slate-200" />

      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-3 gap-2">
          <label htmlFor="profile-adults" className="block">
            <span className="font-medium text-slate-700">Adults</span>
            <input
              id="profile-adults"
              name="adults"
              type="number"
              min={1}
              max={10}
              value={profile.adults}
              onChange={(e) =>
                updateField('adults', Math.max(1, Math.min(10, Number(e.target.value) || 1)))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label htmlFor="profile-kids" className="block">
            <span className="font-medium text-slate-700">Kids (&lt;12)</span>
            <input
              id="profile-kids"
              name="childrenUnder12"
              type="number"
              min={0}
              max={8}
              value={profile.childrenUnder12}
              onChange={(e) =>
                updateField(
                  'childrenUnder12',
                  Math.max(0, Math.min(8, Number(e.target.value) || 0)),
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label htmlFor="profile-seniors" className="block">
            <span className="font-medium text-slate-700">Seniors (60+)</span>
            <input
              id="profile-seniors"
              name="seniorsOver60"
              type="number"
              min={0}
              max={8}
              value={profile.seniorsOver60}
              onChange={(e) =>
                updateField(
                  'seniorsOver60',
                  Math.max(0, Math.min(8, Number(e.target.value) || 0)),
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
        </div>

        <label htmlFor="profile-commute-mode" className="block">
          <span className="font-medium text-slate-700">Primary Commute Mode</span>
          <select
            id="profile-commute-mode"
            name="commuteMode"
            value={profile.commuteMode}
            onChange={(e) => updateField('commuteMode', e.target.value as CommuteMode)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
          >
            {COMMUTE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="profile-commute-km" className="block">
          <div className="flex justify-between font-medium text-slate-700">
            <span>Daily Commute Distance</span>
            <span className="font-bold text-teal-800">{profile.dailyCommuteKm} km/day</span>
          </div>
          <input
            id="profile-commute-km"
            name="dailyCommuteKm"
            type="range"
            min={0}
            max={80}
            step={2}
            value={profile.dailyCommuteKm}
            onChange={(e) => updateField('dailyCommuteKm', Number(e.target.value))}
            className="mt-1 w-full accent-teal-700"
          />
        </label>

        <label htmlFor="profile-cooking-fuel" className="block">
          <span className="font-medium text-slate-700">Cooking Fuel</span>
          <select
            id="profile-cooking-fuel"
            name="cookingFuel"
            value={profile.cookingFuel}
            onChange={(e) => updateField('cookingFuel', e.target.value as CookingFuel)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
          >
            {COOKING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2 pt-1">
          {[
            {
              key: 'hasRespiratorySensitivity' as const,
              label: 'Asthma / respiratory sensitivity in family',
            },
            {
              key: 'hasHepaPurifier' as const,
              label: 'Own a True HEPA air purifier',
            },
            {
              key: 'hasKitchenChimney' as const,
              label: 'Kitchen has chimney / exhaust fan',
            },
            {
              key: 'usesIncenseOrCoils' as const,
              label: 'Daily agarbatti, dhoop, or mosquito coils',
            },
            {
              key: 'hasIndoorPlants' as const,
              label: 'Keep indoor air plants (Areca / Snake)',
            },
          ].map((toggle) => (
            <label
              key={toggle.key}
              htmlFor={`profile-${toggle.key}`}
              className="flex cursor-pointer items-center gap-2"
            >
              <input
                id={`profile-${toggle.key}`}
                name={toggle.key}
                type="checkbox"
                checked={profile[toggle.key]}
                onChange={(e) => updateField(toggle.key, e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700"
              />
              <span className="text-slate-700">{toggle.label}</span>
            </label>
          ))}
        </div>
      </div>
    </aside>
  );
}

