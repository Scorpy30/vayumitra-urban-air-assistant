import { FEATURED_INDIAN_CITIES } from '../domain/presets';
import type { AirQualityReport, CityLocation } from '../types/airQuality';

export interface TelemetrySliceState {
  selectedCity: CityLocation;
  report: AirQualityReport | null;
  isLoading: boolean;
  errorMsg: string | null;
}

export type TelemetryAction =
  | { type: 'telemetry/selectCity'; city: CityLocation }
  | { type: 'telemetry/fetchStart' }
  | { type: 'telemetry/fetchSuccess'; report: AirQualityReport }
  | { type: 'telemetry/fetchError'; errorMsg: string };

export function createInitialTelemetryState(): TelemetrySliceState {
  return {
    selectedCity: FEATURED_INDIAN_CITIES[0],
    report: null,
    isLoading: true,
    errorMsg: null,
  };
}

/**
 * Pure reducer managing selected city, live telemetry payload, loading state, and errors.
 */
export function telemetryReducer(
  state: TelemetrySliceState,
  action: TelemetryAction,
): TelemetrySliceState {
  switch (action.type) {
    case 'telemetry/selectCity':
      return { ...state, selectedCity: action.city };
    case 'telemetry/fetchStart':
      return { ...state, isLoading: true, errorMsg: null };
    case 'telemetry/fetchSuccess':
      return {
        ...state,
        report: action.report,
        isLoading: false,
        errorMsg: null,
      };
    case 'telemetry/fetchError':
      return { ...state, isLoading: false, errorMsg: action.errorMsg };
    default:
      return state;
  }
}

