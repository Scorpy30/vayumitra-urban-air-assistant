import { describe, expect, it } from 'vitest';
import {
  computeIndianAqi,
  detectWinterInversion,
  getGrapStageAdvisory,
  getIndianAqiCategory,
} from './cpcbAqi';

describe('CPCB Indian NAQI calculation', () => {
  it('classifies Good air quality accurately', () => {
    const result = computeIndianAqi({
      pm2_5: 18,
      pm10: 35,
      no2: 20,
      so2: 10,
      co: 400, // 0.4 mg/m3
      o3: 30,
    });
    expect(result.indianAqi).toBeLessThanOrEqual(50);
    expect(result.category).toBe('Good');
  });

  it('classifies severe winter smog driven by PM2.5', () => {
    const result = computeIndianAqi({
      pm2_5: 265,
      pm10: 290,
      no2: 88,
      so2: 40,
      co: 1400,
      o3: 70,
    });
    expect(result.prominentPollutant).toBe('PM2.5');
    expect(result.indianAqi).toBeGreaterThan(400);
    expect(result.category).toBe('Severe');
  });

  it('maps boundary values to exact CPCB categories', () => {
    expect(getIndianAqiCategory(50)).toBe('Good');
    expect(getIndianAqiCategory(100)).toBe('Satisfactory');
    expect(getIndianAqiCategory(200)).toBe('Moderate');
    expect(getIndianAqiCategory(300)).toBe('Poor');
    expect(getIndianAqiCategory(400)).toBe('Very Poor');
    expect(getIndianAqiCategory(450)).toBe('Severe');
  });

  it('detects winter temperature inversion on calm cool polluted conditions', () => {
    expect(
      detectWinterInversion(
        { temperatureC: 14, humidityPct: 78, windSpeedKmh: 4.5, apparentTempC: 13 },
        140,
      ),
    ).toBe(true);

    expect(
      detectWinterInversion(
        { temperatureC: 29, humidityPct: 55, windSpeedKmh: 16, apparentTempC: 30 },
        140,
      ),
    ).toBe(false);
  });

  it('returns CPCB GRAP stage advisories only when AQI exceeds 200', () => {
    expect(getGrapStageAdvisory(160)).toBeNull();
    expect(getGrapStageAdvisory(240)).toContain('GRAP Stage I');
    expect(getGrapStageAdvisory(330)).toContain('GRAP Stage II');
    expect(getGrapStageAdvisory(420)).toContain('GRAP Stage III');
    expect(getGrapStageAdvisory(470)).toContain('GRAP Stage IV');
  });
});

