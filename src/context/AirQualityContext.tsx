import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { FEATURED_INDIAN_CITIES, SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import { fetchLiveAirQuality } from '../services/airQualityApi';
import {
  airQualityStoreReducer,
  createInitialStoreState,
  selectDerivedPlannerState,
  type DerivedPlannerState,
} from '../state/airQualityStore';
import type { AirQualityReport, CityLocation, HouseholdProfile } from '../types/airQuality';

export interface AirQualityContextValue extends DerivedPlannerState {
  selectedCity: CityLocation;
  report: AirQualityReport | null;
  isLoading: boolean;
  errorMsg: string | null;
  profile: HouseholdProfile;
  completedHackIds: string[];
  setSelectedCity: (city: CityLocation) => void;
  setProfile: (profile: HouseholdProfile) => void;
  applySamplePreset: (presetId: string) => void;
  toggleHack: (hackId: string) => void;
  refreshTelemetry: () => Promise<void>;
}

const AirQualityContext = createContext<AirQualityContextValue | null>(null);

/**
 * Provides combined telemetry/household slice state and actions without prop drilling.
 */
export function AirQualityProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    airQualityStoreReducer,
    undefined,
    createInitialStoreState,
  );
  const activeRequestIdRef = useRef(0);

  const loadCityTelemetry = useCallback(
    async (city: CityLocation, bypassCache = false) => {
      const requestId = ++activeRequestIdRef.current;
      dispatch({ type: 'telemetry/fetchStart' });
      try {
        const live = await fetchLiveAirQuality(city, bypassCache);
        if (requestId === activeRequestIdRef.current) {
          dispatch({ type: 'telemetry/fetchSuccess', report: live });
        }
      } catch (err) {
        if (requestId === activeRequestIdRef.current) {
          dispatch({
            type: 'telemetry/fetchError',
            errorMsg:
              err instanceof Error
                ? `Unable to fetch live air quality data: ${err.message}`
                : 'Unable to fetch live air quality data. Please retry.',
          });
        }
      }
    },
    [],
  );

  useEffect(() => {
    void loadCityTelemetry(state.telemetry.selectedCity);
  }, [state.telemetry.selectedCity, loadCityTelemetry]);

  const setSelectedCity = useCallback((city: CityLocation) => {
    dispatch({ type: 'telemetry/selectCity', city });
  }, []);

  const setProfile = useCallback((profile: HouseholdProfile) => {
    dispatch({ type: 'household/setProfile', profile });
  }, []);

  const applySamplePreset = useCallback((presetId: string) => {
    const preset = SAMPLE_HOUSEHOLD_PRESETS.find((p) => p.profile.id === presetId);
    if (!preset) return;
    const defaultHacks = [
      'ventilation-timing',
      preset.profile.hasHepaPurifier ? 'hepa-placement' : 'diy-corsi-rosenthal',
      ...(preset.profile.usesIncenseOrCoils ? ['stop-indoor-smoke'] : ['kitchen-exhaust']),
    ];
    dispatch({
      type: 'household/applyPreset',
      profile: preset.profile,
      defaultHacks,
    });
    const matchedCity = FEATURED_INDIAN_CITIES.find((c) => c.id === preset.cityId);
    if (matchedCity) {
      dispatch({ type: 'telemetry/selectCity', city: matchedCity });
    }
  }, []);

  const toggleHack = useCallback((hackId: string) => {
    dispatch({ type: 'household/toggleHack', hackId });
  }, []);

  const refreshTelemetry = useCallback(async () => {
    await loadCityTelemetry(state.telemetry.selectedCity, true);
  }, [loadCityTelemetry, state.telemetry.selectedCity]);

  const derived = useMemo(() => selectDerivedPlannerState(state), [state]);

  const value = useMemo<AirQualityContextValue>(
    () => ({
      selectedCity: state.telemetry.selectedCity,
      report: state.telemetry.report,
      isLoading: state.telemetry.isLoading,
      errorMsg: state.telemetry.errorMsg,
      profile: state.household.profile,
      completedHackIds: state.household.completedHackIds,
      setSelectedCity,
      setProfile,
      applySamplePreset,
      toggleHack,
      refreshTelemetry,
      ...derived,
    }),
    [
      state.telemetry,
      state.household,
      setSelectedCity,
      setProfile,
      applySamplePreset,
      toggleHack,
      refreshTelemetry,
      derived,
    ],
  );

  return (
    <AirQualityContext.Provider value={value}>
      {children}
    </AirQualityContext.Provider>
  );
}

/**
 * Hook returning the AirQualityContext, throwing loudly if used outside AirQualityProvider.
 */
export function useAirQualityContext(): AirQualityContextValue {
  const ctx = useContext(AirQualityContext);
  if (!ctx) {
    throw new Error('useAirQualityContext must be used within AirQualityProvider');
  }
  return ctx;
}

