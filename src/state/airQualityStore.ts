import {
  buildDailyRoutine,
  buildIndoorHacks,
  calculateImpactMetrics,
  findOptimalVentilationWindow,
} from '../domain/recommendationEngine';
import type {
  ImpactMetrics,
  IndoorHack,
  RoutineRecommendation,
  VentilationWindow,
} from '../types/airQuality';
import {
  createInitialHouseholdState,
  householdReducer,
  type HouseholdAction,
  type HouseholdSliceState,
} from './householdSlice';
import {
  createInitialTelemetryState,
  telemetryReducer,
  type TelemetryAction,
  type TelemetrySliceState,
} from './telemetrySlice';

export interface AirQualityStoreState {
  telemetry: TelemetrySliceState;
  household: HouseholdSliceState;
}

export type AirQualityStoreAction = TelemetryAction | HouseholdAction;

export interface DerivedPlannerState {
  ventilationWindow: VentilationWindow | null;
  routines: RoutineRecommendation[];
  indoorHacks: IndoorHack[];
  impact: ImpactMetrics | null;
}

export function createInitialStoreState(): AirQualityStoreState {
  return {
    telemetry: createInitialTelemetryState(),
    household: createInitialHouseholdState(),
  };
}

/**
 * Root combined slice reducer coordinating telemetry and household slices.
 */
export function airQualityStoreReducer(
  state: AirQualityStoreState,
  action: AirQualityStoreAction,
): AirQualityStoreState {
  if (action.type.startsWith('telemetry/')) {
    return {
      ...state,
      telemetry: telemetryReducer(state.telemetry, action as TelemetryAction),
    };
  }
  return {
    ...state,
    household: householdReducer(state.household, action as HouseholdAction),
  };
}

/**
 * Pure selector computing ventilation window, routines, indoor hacks, and impact metrics.
 */
export function selectDerivedPlannerState(
  state: AirQualityStoreState,
): DerivedPlannerState {
  const { report } = state.telemetry;
  if (!report) {
    return {
      ventilationWindow: null,
      routines: [],
      indoorHacks: [],
      impact: null,
    };
  }

  const ventilationWindow = findOptimalVentilationWindow(report);
  const routines = buildDailyRoutine(report, state.household.profile, ventilationWindow);
  const indoorHacks = buildIndoorHacks(report, state.household.profile, ventilationWindow);
  const impact = calculateImpactMetrics(
    report,
    state.household.profile,
    state.household.completedHackIds,
    indoorHacks,
  );

  return { ventilationWindow, routines, indoorHacks, impact };
}

