import { beforeEach, describe, expect, it } from 'vitest';
import { FEATURED_INDIAN_CITIES, SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import type { AirQualityReport } from '../types/airQuality';
import {
  airQualityStoreReducer,
  createInitialStoreState,
  selectDerivedPlannerState,
} from './airQualityStore';

const sampleReport: AirQualityReport = {
  location: FEATURED_INDIAN_CITIES[0],
  timestampIso: '2026-11-29T10:00',
  sourceLabel: 'Open-Meteo CAMS',
  pollutants: {
    pm2_5: 135,
    pm10: 150,
    no2: 60,
    so2: 18,
    co: 1100,
    o3: 45,
    dust: 3,
    usAqi: 192,
    europeanAqi: 84,
  },
  indianAqi: 311,
  category: 'Very Poor',
  prominentPollutant: 'PM2.5',
  weather: { temperatureC: 16, humidityPct: 72, windSpeedKmh: 5, apparentTempC: 15 },
  isInversionLikely: true,
  hourlyForecast: [
    {
      timeIso: '2026-11-29T13:00',
      hourLabel: '13:00',
      pm2_5: 78,
      pm10: 90,
      usAqi: 160,
      indianAqi: 160,
    },
    {
      timeIso: '2026-11-29T14:00',
      hourLabel: '14:00',
      pm2_5: 74,
      pm10: 88,
      usAqi: 155,
      indianAqi: 147,
    },
    {
      timeIso: '2026-11-29T15:00',
      hourLabel: '15:00',
      pm2_5: 80,
      pm10: 92,
      usAqi: 164,
      indianAqi: 167,
    },
  ],
};

describe('airQualityStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('handles telemetry slice fetch lifecycle and error clearing', () => {
    let state = createInitialStoreState();
    state = airQualityStoreReducer(state, {
      type: 'telemetry/fetchError',
      errorMsg: 'Network timeout',
    });
    expect(state.telemetry.errorMsg).toBe('Network timeout');
    expect(state.telemetry.isLoading).toBe(false);

    state = airQualityStoreReducer(state, {
      type: 'telemetry/fetchSuccess',
      report: sampleReport,
    });
    expect(state.telemetry.report?.indianAqi).toBe(311);
    expect(state.telemetry.errorMsg).toBeNull();
  });

  it('handles household slice presets, hack toggles, and derived selector', () => {
    let state = createInitialStoreState();
    state = airQualityStoreReducer(state, {
      type: 'telemetry/fetchSuccess',
      report: sampleReport,
    });
    state = airQualityStoreReducer(state, {
      type: 'household/applyPreset',
      profile: SAMPLE_HOUSEHOLD_PRESETS[1].profile,
      defaultHacks: ['ventilation-timing'],
    });
    expect(state.household.profile.id).toBe('kolkata-multigen');

    state = airQualityStoreReducer(state, {
      type: 'household/toggleHack',
      hackId: 'diy-corsi-rosenthal',
    });
    expect(state.household.completedHackIds).toContain('diy-corsi-rosenthal');

    const derived = selectDerivedPlannerState(state);
    expect(derived.ventilationWindow?.startLabel).toBe('13:00');
    expect(derived.routines).toHaveLength(3);
    expect(derived.impact?.exposureAvoidedUg).toBeGreaterThan(0);
  });
});

