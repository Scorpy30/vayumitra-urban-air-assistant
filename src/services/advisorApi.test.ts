import { describe, expect, it, vi, beforeEach } from 'vitest';
import { FEATURED_INDIAN_CITIES, SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import {
  buildIndoorHacks,
  calculateImpactMetrics,
  findOptimalVentilationWindow,
} from '../domain/recommendationEngine';
import type { AirQualityReport } from '../types/airQuality';
import {
  askAirAdvisor,
  buildGroundedSystemPrompt,
  sanitizeUserQuestion,
} from './advisorApi';

const mockReport: AirQualityReport = {
  location: FEATURED_INDIAN_CITIES[0],
  timestampIso: '2026-11-29T10:00',
  sourceLabel: 'Open-Meteo CAMS',
  pollutants: {
    pm2_5: 140,
    pm10: 160,
    no2: 65,
    so2: 18,
    co: 1100,
    o3: 48,
    dust: 3,
    usAqi: 195,
    europeanAqi: 88,
  },
  indianAqi: 315,
  category: 'Very Poor',
  prominentPollutant: 'PM2.5',
  weather: {
    temperatureC: 16,
    humidityPct: 70,
    windSpeedKmh: 5,
    apparentTempC: 15,
  },
  isInversionLikely: true,
  hourlyForecast: [
    {
      timeIso: '2026-11-29T13:00',
      hourLabel: '13:00',
      pm2_5: 80,
      pm10: 95,
      usAqi: 165,
      indianAqi: 167,
    },
    {
      timeIso: '2026-11-29T14:00',
      hourLabel: '14:00',
      pm2_5: 76,
      pm10: 90,
      usAqi: 160,
      indianAqi: 153,
    },
    {
      timeIso: '2026-11-29T15:00',
      hourLabel: '15:00',
      pm2_5: 82,
      pm10: 96,
      usAqi: 167,
      indianAqi: 173,
    },
  ],
};

describe('advisorApi', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('sanitizes control characters and trims length', () => {
    const cleaned = sanitizeUserQuestion('  Hello\u0000\u0007 world!  ');
    expect(cleaned).toBe('Hello world!');
  });

  it('grounds the system prompt with exact live telemetry and household profile', () => {
    const profile = SAMPLE_HOUSEHOLD_PRESETS[0].profile;
    const win = findOptimalVentilationWindow(mockReport);
    const hacks = buildIndoorHacks(mockReport, profile, win);
    const impact = calculateImpactMetrics(mockReport, profile, ['ventilation-timing'], hacks);

    const prompt = buildGroundedSystemPrompt({
      report: mockReport,
      profile,
      ventilationWindow: win,
      impact,
    });

    expect(prompt).toContain('Delhi');
    expect(prompt).toContain('Indian CPCB AQI: 315 (Very Poor)');
    expect(prompt).toContain('PM2.5=140');
    expect(prompt).toContain(profile.label);
  });

  it('falls back cleanly to local-expert when server proxy returns non-Gemini or offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network unavailable')),
    );

    const profile = SAMPLE_HOUSEHOLD_PRESETS[0].profile;
    const win = findOptimalVentilationWindow(mockReport);
    const hacks = buildIndoorHacks(mockReport, profile, win);
    const impact = calculateImpactMetrics(mockReport, profile, ['ventilation-timing'], hacks);

    const result = await askAirAdvisor({
      question: 'Should I open windows right now?',
      report: mockReport,
      profile,
      ventilationWindow: win,
      impact,
    });

    expect(result.engine).toBe('local-expert');
    expect(result.reply).toContain('Delhi');
    expect(result.reply).toContain('315');
  });
});
