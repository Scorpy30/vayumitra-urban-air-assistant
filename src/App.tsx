import { AlertCircle, RefreshCw, Wind } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdvisorChat } from './components/AdvisorChat';
import { CitySelector } from './components/CitySelector';
import { ForecastChart } from './components/ForecastChart';
import { HouseholdProfilePanel } from './components/HouseholdProfilePanel';
import { RecommendationsTabs } from './components/RecommendationsTabs';
import { TelemetryBanner } from './components/TelemetryBanner';
import { FEATURED_INDIAN_CITIES, SAMPLE_HOUSEHOLD_PRESETS } from './domain/presets';
import {
  buildDailyRoutine,
  buildIndoorHacks,
  calculateImpactMetrics,
  findOptimalVentilationWindow,
} from './domain/recommendationEngine';
import { fetchLiveAirQuality } from './services/airQualityApi';
import type { AirQualityReport, CityLocation, HouseholdProfile } from './types/airQuality';

export function App() {
  const [selectedCity, setSelectedCity] = useState<CityLocation>(
    FEATURED_INDIAN_CITIES[0],
  );
  const [profile, setProfile] = useState<HouseholdProfile>(
    SAMPLE_HOUSEHOLD_PRESETS[0].profile,
  );
  const [report, setReport] = useState<AirQualityReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedHackIds, setCompletedHackIds] = useState<string[]>([
    'ventilation-timing',
    'hepa-placement',
    'stop-indoor-smoke',
  ]);

  const loadCityTelemetry = useCallback(
    async (city: CityLocation, bypassCache = false) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const live = await fetchLiveAirQuality(city, bypassCache);
        setReport(live);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? `Unable to fetch live air quality data: ${err.message}`
            : 'Unable to fetch live air quality data. Please retry.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadCityTelemetry(selectedCity);
  }, [selectedCity, loadCityTelemetry]);

  const ventilationWindow = useMemo(
    () => (report ? findOptimalVentilationWindow(report) : null),
    [report],
  );

  const routines = useMemo(
    () =>
      report && ventilationWindow
        ? buildDailyRoutine(report, profile, ventilationWindow)
        : [],
    [report, profile, ventilationWindow],
  );

  const indoorHacks = useMemo(
    () =>
      report && ventilationWindow
        ? buildIndoorHacks(report, profile, ventilationWindow)
        : [],
    [report, profile, ventilationWindow],
  );

  const impact = useMemo(
    () =>
      report
        ? calculateImpactMetrics(report, profile, completedHackIds, indoorHacks)
        : null,
    [report, profile, completedHackIds, indoorHacks],
  );

  function handleApplySamplePreset(presetId: string) {
    const preset = SAMPLE_HOUSEHOLD_PRESETS.find((p) => p.profile.id === presetId);
    if (!preset) return;
    setProfile(preset.profile);
    const matchedCity = FEATURED_INDIAN_CITIES.find((c) => c.id === preset.cityId);
    if (matchedCity) {
      setSelectedCity(matchedCity);
    }
    setCompletedHackIds([
      'ventilation-timing',
      preset.profile.hasHepaPurifier ? 'hepa-placement' : 'diy-corsi-rosenthal',
      ...(preset.profile.usesIncenseOrCoils ? ['stop-indoor-smoke'] : ['kitchen-exhaust']),
    ]);
  }

  function handleToggleHack(hackId: string) {
    setCompletedHackIds((prev) =>
      prev.includes(hackId) ? prev.filter((id) => id !== hackId) : [...prev, hackId],
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-teal-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <Wind className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                VayuMitra — Urban Air Quality &amp; Winter Smog Assistant
              </h1>
              <p className="text-xs text-slate-600">
                Vertical: Urban Indian Families • Real-time CPCB NAQI + Low-Emission Routines &amp; Indoor Hacks
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">
            Live Open-Meteo Telemetry • GenAI Advisor
          </span>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        <CitySelector
          selectedCity={selectedCity}
          onSelectCity={setSelectedCity}
          isLoading={isLoading}
        />

        {errorMsg && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-950"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadCityTelemetry(selectedCity, true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Live Fetch
            </button>
          </div>
        )}

        {isLoading && !report && (
          <div
            aria-busy="true"
            className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="h-6 w-1/3 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-14 w-1/2 animate-pulse rounded-lg bg-slate-200" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
            </div>
          </div>
        )}

        {report && ventilationWindow && impact && (
          <>
            <TelemetryBanner
              report={report}
              isRefreshing={isLoading}
              onRefresh={() => void loadCityTelemetry(selectedCity, true)}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <HouseholdProfilePanel
                  profile={profile}
                  onChangeProfile={setProfile}
                  onApplySamplePreset={handleApplySamplePreset}
                />
              </div>

              <div className="space-y-5 lg:col-span-8">
                <ForecastChart
                  hourly={report.hourlyForecast}
                  ventilationWindow={ventilationWindow}
                />

                <RecommendationsTabs
                  routines={routines}
                  indoorHacks={indoorHacks}
                  completedHackIds={completedHackIds}
                  onToggleHack={handleToggleHack}
                  impact={impact}
                />

                <AdvisorChat
                  report={report}
                  profile={profile}
                  ventilationWindow={ventilationWindow}
                  impact={impact}
                />
              </div>
            </div>
          </>
        )}
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        VayuMitra • Built for PromptWars Virtual Challenge 6 • Live air quality via Open-Meteo CAMS • CPCB NAQI methodology
      </footer>
    </div>
  );
}

export default App;

