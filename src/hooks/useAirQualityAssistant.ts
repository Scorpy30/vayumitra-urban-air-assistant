import { useCallback, useEffect, useMemo, useState } from 'react';
import { FEATURED_INDIAN_CITIES, SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import {
  buildDailyRoutine,
  buildIndoorHacks,
  calculateImpactMetrics,
  findOptimalVentilationWindow,
} from '../domain/recommendationEngine';
import { fetchLiveAirQuality } from '../services/airQualityApi';
import {
  loadSavedCompletedHacks,
  loadSavedProfile,
  saveCompletedHacks,
  saveProfile,
} from '../services/profileStorage';
import type {
  AirQualityReport,
  CityLocation,
  HouseholdProfile,
} from '../types/airQuality';

const DEFAULT_COMPLETED_HACKS = [
  'ventilation-timing',
  'hepa-placement',
  'stop-indoor-smoke',
];

/**
 * Orchestrates live city telemetry, persisted household state, and derived recommendations.
 */
export function useAirQualityAssistant() {
  const [selectedCity, setSelectedCity] = useState<CityLocation>(
    FEATURED_INDIAN_CITIES[0],
  );
  const [profile, setProfileState] = useState<HouseholdProfile>(
    () => loadSavedProfile() ?? SAMPLE_HOUSEHOLD_PRESETS[0].profile,
  );
  const [report, setReport] = useState<AirQualityReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedHackIds, setCompletedHackIds] = useState<string[]>(
    () => loadSavedCompletedHacks() ?? DEFAULT_COMPLETED_HACKS,
  );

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

  const setProfile = useCallback((updated: HouseholdProfile) => {
    setProfileState(updated);
    saveProfile(updated);
  }, []);

  const applySamplePreset = useCallback(
    (presetId: string) => {
      const preset = SAMPLE_HOUSEHOLD_PRESETS.find((p) => p.profile.id === presetId);
      if (!preset) return;
      setProfile(preset.profile);
      const matchedCity = FEATURED_INDIAN_CITIES.find((c) => c.id === preset.cityId);
      if (matchedCity) {
        setSelectedCity(matchedCity);
      }
      const nextHacks = [
        'ventilation-timing',
        preset.profile.hasHepaPurifier ? 'hepa-placement' : 'diy-corsi-rosenthal',
        ...(preset.profile.usesIncenseOrCoils ? ['stop-indoor-smoke'] : ['kitchen-exhaust']),
      ];
      setCompletedHackIds(nextHacks);
      saveCompletedHacks(nextHacks);
    },
    [setProfile],
  );

  const toggleHack = useCallback((hackId: string) => {
    setCompletedHackIds((prev) => {
      const next = prev.includes(hackId)
        ? prev.filter((id) => id !== hackId)
        : [...prev, hackId];
      saveCompletedHacks(next);
      return next;
    });
  }, []);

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

  return {
    selectedCity,
    setSelectedCity,
    profile,
    setProfile,
    applySamplePreset,
    report,
    isLoading,
    errorMsg,
    loadCityTelemetry,
    completedHackIds,
    toggleHack,
    ventilationWindow,
    routines,
    indoorHacks,
    impact,
  };
}

