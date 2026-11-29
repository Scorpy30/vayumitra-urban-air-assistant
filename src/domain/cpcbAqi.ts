import type {
  IndianAqiCategory,
  PollutantSnapshot,
  WeatherSnapshot,
} from '../types/airQuality';
import {
  INVERSION_MAX_TEMP_C,
  INVERSION_MAX_WIND_KMH,
  INVERSION_MIN_PM25,
} from './constants';

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

/**
 * Official India CPCB National Air Quality Index (NAQI) breakpoints.
 * Units: PM2.5, PM10, NO2, SO2, O3 in µg/m³; CO in mg/m³.
 */
const CPCB_BREAKPOINTS: Record<
  'PM2.5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3',
  Breakpoint[]
> = {
  'PM2.5': [
    { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
    { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100 },
    { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200 },
    { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300 },
    { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400 },
    { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500 },
  ],
  PM10: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
    { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
    { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200 },
    { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300 },
    { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400 },
    { cLow: 431, cHigh: 600, iLow: 401, iHigh: 500 },
  ],
  NO2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
    { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
    { cLow: 81, cHigh: 180, iLow: 101, iHigh: 200 },
    { cLow: 181, cHigh: 280, iLow: 201, iHigh: 300 },
    { cLow: 281, cHigh: 400, iLow: 301, iHigh: 400 },
    { cLow: 401, cHigh: 800, iLow: 401, iHigh: 500 },
  ],
  SO2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
    { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
    { cLow: 81, cHigh: 380, iLow: 101, iHigh: 200 },
    { cLow: 381, cHigh: 800, iLow: 201, iHigh: 300 },
    { cLow: 801, cHigh: 1600, iLow: 301, iHigh: 400 },
    { cLow: 1601, cHigh: 2100, iLow: 401, iHigh: 500 },
  ],
  CO: [
    { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
    { cLow: 1.1, cHigh: 2.0, iLow: 51, iHigh: 100 },
    { cLow: 2.1, cHigh: 10, iLow: 101, iHigh: 200 },
    { cLow: 10.1, cHigh: 17, iLow: 201, iHigh: 300 },
    { cLow: 17.1, cHigh: 34, iLow: 301, iHigh: 400 },
    { cLow: 34.1, cHigh: 50, iLow: 401, iHigh: 500 },
  ],
  O3: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
    { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
    { cLow: 101, cHigh: 168, iLow: 101, iHigh: 200 },
    { cLow: 169, cHigh: 208, iLow: 201, iHigh: 300 },
    { cLow: 209, cHigh: 748, iLow: 301, iHigh: 400 },
    { cLow: 749, cHigh: 1000, iLow: 401, iHigh: 500 },
  ],
};

/**
 * Linearly interpolates a single pollutant's sub-index using CPCB breakpoints.
 */
export function computeSubIndex(
  concentration: number,
  table: Breakpoint[],
): number {
  const safeVal = Math.max(0, Number.isFinite(concentration) ? concentration : 0);
  const rounded = table === CPCB_BREAKPOINTS.CO ? Math.round(safeVal * 10) / 10 : Math.round(safeVal);

  for (const bp of table) {
    if (rounded <= bp.cHigh) {
      const clamped = Math.max(bp.cLow, rounded);
      const ratio = (clamped - bp.cLow) / Math.max(0.0001, bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }
  return 500;
}

/**
 * Computes Indian NAQI and identifies the prominent pollutant from live snapshot.
 */
export function computeIndianAqi(pollutants: Pick<
  PollutantSnapshot,
  'pm2_5' | 'pm10' | 'no2' | 'so2' | 'co' | 'o3'
>): {
  indianAqi: number;
  category: IndianAqiCategory;
  prominentPollutant: 'PM2.5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3';
} {
  const coMg = pollutants.co / 1000; // Open-Meteo returns CO in µg/m³; CPCB uses mg/m³.
  const subIndices: Array<{
    name: 'PM2.5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3';
    value: number;
  }> = [
    { name: 'PM2.5', value: computeSubIndex(pollutants.pm2_5, CPCB_BREAKPOINTS['PM2.5']) },
    { name: 'PM10', value: computeSubIndex(pollutants.pm10, CPCB_BREAKPOINTS.PM10) },
    { name: 'NO2', value: computeSubIndex(pollutants.no2, CPCB_BREAKPOINTS.NO2) },
    { name: 'SO2', value: computeSubIndex(pollutants.so2, CPCB_BREAKPOINTS.SO2) },
    { name: 'CO', value: computeSubIndex(coMg, CPCB_BREAKPOINTS.CO) },
    { name: 'O3', value: computeSubIndex(pollutants.o3, CPCB_BREAKPOINTS.O3) },
  ];

  const top = subIndices.reduce((best, item) => (item.value > best.value ? item : best), subIndices[0]);
  return {
    indianAqi: top.value,
    category: getIndianAqiCategory(top.value),
    prominentPollutant: top.name,
  };
}

export function getIndianAqiCategory(aqi: number): IndianAqiCategory {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

export interface AqiVisualMeta {
  badgeClasses: string;
  barColor: string;
  healthSummary: string;
  maskRequired: boolean;
}

export function getAqiVisualMeta(category: IndianAqiCategory): AqiVisualMeta {
  switch (category) {
    case 'Good':
      return {
        badgeClasses: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        barColor: '#10b981',
        healthSummary: 'Minimal impact. Ideal for outdoor activities and natural ventilation.',
        maskRequired: false,
      };
    case 'Satisfactory':
      return {
        badgeClasses: 'bg-lime-100 text-lime-900 border-lime-300',
        barColor: '#84cc16',
        healthSummary: 'Minor breathing discomfort possible for very sensitive individuals.',
        maskRequired: false,
      };
    case 'Moderate':
      return {
        badgeClasses: 'bg-amber-100 text-amber-900 border-amber-300',
        barColor: '#f59e0b',
        healthSummary: 'Breathing discomfort for people with asthma, heart disease, children & seniors.',
        maskRequired: false,
      };
    case 'Poor':
      return {
        badgeClasses: 'bg-orange-100 text-orange-950 border-orange-300',
        barColor: '#f97316',
        healthSummary: 'Breathing discomfort to most people on prolonged exposure. Limit outdoor exertion.',
        maskRequired: true,
      };
    case 'Very Poor':
      return {
        badgeClasses: 'bg-rose-100 text-rose-950 border-rose-300',
        barColor: '#e11d48',
        healthSummary: 'Respiratory illness risk on prolonged exposure. N95 mask & indoor filtration advised.',
        maskRequired: true,
      };
    case 'Severe':
      return {
        badgeClasses: 'bg-purple-100 text-purple-950 border-purple-400',
        barColor: '#7e22ce',
        healthSummary: 'Affects healthy people and seriously impacts vulnerable groups. Stay indoors.',
        maskRequired: true,
      };
  }
}

/**
 * Detects winter smog inversion conditions where calm winds and cool/humid air trap pollutants.
 */
export function detectWinterInversion(weather: WeatherSnapshot, pm25: number): boolean {
  return (
    weather.windSpeedKmh <= INVERSION_MAX_WIND_KMH &&
    pm25 >= INVERSION_MIN_PM25 &&
    weather.temperatureC <= INVERSION_MAX_TEMP_C
  );
}

/**
 * Returns India CPCB Graded Response Action Plan (GRAP) stage guidance when AQI exceeds 200.
 */
export function getGrapStageAdvisory(indianAqi: number): string | null {
  if (indianAqi > 450) {
    return 'GRAP Stage IV (Severe+): Avoid all outdoor exertion; schools often shift hybrid/online and diesel commercial entry is restricted.';
  }
  if (indianAqi > 400) {
    return 'GRAP Stage III (Severe): Halt outdoor sports/play; prioritize N95 masks, Metro transit, and sealed indoor HEPA filtration.';
  }
  if (indianAqi > 300) {
    return 'GRAP Stage II (Very Poor): Avoid morning/evening walks for seniors & children; avoid coal/wood burning and use public transit.';
  }
  if (indianAqi > 200) {
    return 'GRAP Stage I (Poor): Curb private car trips, suppress road dust with wet mopping, and protect sensitive family members.';
  }
  return null;
}

