import { describe, expect, it } from 'vitest';
import type { AirQualityReport, HouseholdProfile } from '../types/airQuality';
import { FEATURED_INDIAN_CITIES, SAMPLE_HOUSEHOLD_PRESETS } from './presets';
import {
  buildDailyRoutine,
  buildIndoorHacks,
  calculateImpactMetrics,
  findOptimalVentilationWindow,
} from './recommendationEngine';

function createMockReport(overrides?: Partial<AirQualityReport>): AirQualityReport {
  const hourlyForecast = Array.from({ length: 24 }, (_, hour) => {
    const hh = String(hour).padStart(2, '0');
    // Midday dip between 13:00 and 15:00
    const pm25 = hour >= 13 && hour <= 15 ? 72 : 175;
    return {
      timeIso: `2026-11-29T${hh}:00`,
      hourLabel: `${hh}:00`,
      pm2_5: pm25,
      pm10: pm25 + 15,
      usAqi: 210,
      indianAqi: pm25 <= 90 ? 140 : 340,
    };
  });

  return {
    location: FEATURED_INDIAN_CITIES[0],
    timestampIso: '2026-11-29T08:00',
    sourceLabel: 'Open-Meteo CAMS',
    pollutants: {
      pm2_5: 165,
      pm10: 185,
      no2: 80,
      so2: 24,
      co: 1200,
      o3: 55,
      dust: 4,
      usAqi: 218,
      europeanAqi: 95,
    },
    indianAqi: 334,
    category: 'Very Poor',
    prominentPollutant: 'PM2.5',
    weather: {
      temperatureC: 15,
      humidityPct: 72,
      windSpeedKmh: 5,
      apparentTempC: 14,
    },
    isInversionLikely: true,
    hourlyForecast,
    ...overrides,
  };
}

describe('recommendationEngine', () => {
  it('identifies the midday cleaner-air window from 24h forecast', () => {
    const report = createMockReport();
    const win = findOptimalVentilationWindow(report);
    expect(win.startLabel).toBe('13:00');
    expect(win.endLabel).toBe('15:00');
    expect(win.avgPm25).toBe(72);
    expect(win.shouldOpenWindows).toBe(true);
  });

  it('advises keeping windows sealed when even midday PM2.5 exceeds 90', () => {
    const report = createMockReport();
    report.hourlyForecast = report.hourlyForecast.map((pt) => ({
      ...pt,
      pm2_5: 135,
    }));
    const win = findOptimalVentilationWindow(report);
    expect(win.shouldOpenWindows).toBe(false);
    expect(win.guidance).toContain('Keep exterior windows sealed');
  });

  it('tailors routines differently for two households in the same city', () => {
    const report = createMockReport();
    const win = findOptimalVentilationWindow(report);

    const familyProfile = SAMPLE_HOUSEHOLD_PRESETS[0].profile; // Kids + Senior + Petrol car
    const studentProfile: HouseholdProfile = {
      ...SAMPLE_HOUSEHOLD_PRESETS[3].profile, // Healthy adults + Metro
      commuteMode: 'metro_train',
    };

    const familyRoutine = buildDailyRoutine(report, familyProfile, win);
    const studentRoutine = buildDailyRoutine(report, studentProfile, win);

    expect(familyRoutine[0].action).toContain('child(ren)');
    expect(familyRoutine[0].lowEmissionTip).toContain('Metro/Rail or carpool');
    expect(studentRoutine[0].action).not.toContain('child(ren)');
    expect(studentRoutine[0].lowEmissionTip).toContain('reduces per-passenger');
  });

  it('recommends DIY filter box when household lacks HEPA purifier and increases savings when hacks are checked', () => {
    const report = createMockReport();
    const win = findOptimalVentilationWindow(report);
    const noPurifierProfile = SAMPLE_HOUSEHOLD_PRESETS[1].profile;

    const hacks = buildIndoorHacks(report, noPurifierProfile, win);
    expect(hacks.some((h) => h.id === 'diy-corsi-rosenthal')).toBe(true);
    expect(hacks.some((h) => h.id === 'stop-indoor-smoke')).toBe(true);

    const minimalImpact = calculateImpactMetrics(
      report,
      noPurifierProfile,
      [],
      hacks,
    );
    const fullImpact = calculateImpactMetrics(
      report,
      noPurifierProfile,
      hacks.map((h) => h.id),
      hacks,
    );

    expect(fullImpact.exposureAvoidedUg).toBeGreaterThan(
      minimalImpact.exposureAvoidedUg,
    );
    expect(fullImpact.exposureReductionPct).toBeGreaterThan(
      minimalImpact.exposureReductionPct,
    );
    expect(fullImpact.cigaretteEquivalentsAvoided).toBeGreaterThan(0);
  });
});

