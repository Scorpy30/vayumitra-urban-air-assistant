import type {
  AirQualityReport,
  VentilationWindow,
} from '../types/airQuality';
import { computeIndianAqi } from './cpcbAqi';
import {
  SAFE_VENTILATION_PM25_THRESHOLD,
  VENTILATION_WINDOW_MAX_START_HOUR,
  VENTILATION_WINDOW_START_HOUR,
} from './constants';

const DEFAULT_VENTILATION: VentilationWindow = {
  startLabel: '13:00',
  endLabel: '16:00',
  avgPm25: 60,
  avgIndianAqi: 100,
  shouldOpenWindows: true,
  guidance:
    'Open cross-ventilating windows briefly during midday thermal mixing.',
};

/**
 * Extracts the two-digit hour (0-23) from an ISO-8601 local timestamp string.
 */
export function parseHourFromIso(timeIso: string): number {
  const match = /T(\d{2}):/.exec(timeIso);
  return match ? Number(match[1]) : 12;
}

/**
 * Finds the cleanest 3-hour daytime window (09:00-17:00) from the next 24 hours of forecast.
 */
export function findOptimalVentilationWindow(
  report: AirQualityReport,
): VentilationWindow {
  const next24 = report.hourlyForecast.slice(0, 24);
  if (next24.length < 3) {
    return {
      ...DEFAULT_VENTILATION,
      avgPm25: Math.round(report.pollutants.pm2_5),
      avgIndianAqi: report.indianAqi,
      shouldOpenWindows:
        report.pollutants.pm2_5 <= SAFE_VENTILATION_PM25_THRESHOLD,
    };
  }

  let bestStartIdx = -1;
  let bestAvgPm = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= next24.length - 3; i++) {
    const startHour = parseHourFromIso(next24[i].timeIso);
    if (
      startHour < VENTILATION_WINDOW_START_HOUR ||
      startHour > VENTILATION_WINDOW_MAX_START_HOUR
    ) {
      continue;
    }

    const avgPm =
      (next24[i].pm2_5 + next24[i + 1].pm2_5 + next24[i + 2].pm2_5) / 3;
    if (avgPm < bestAvgPm) {
      bestAvgPm = avgPm;
      bestStartIdx = i;
    }
  }

  if (bestStartIdx === -1) {
    bestStartIdx = 0;
    bestAvgPm = next24[0].pm2_5;
  }

  const slice = next24.slice(bestStartIdx, bestStartIdx + 3);
  const avgPm25 = Math.round(bestAvgPm);
  const avgPm10 =
    slice.reduce((sum, pt) => sum + pt.pm10, 0) / Math.max(1, slice.length);
  const { indianAqi } = computeIndianAqi({
    pm2_5: avgPm25,
    pm10: avgPm10,
    no2: report.pollutants.no2,
    so2: report.pollutants.so2,
    co: report.pollutants.co,
    o3: report.pollutants.o3,
  });

  const shouldOpenWindows = avgPm25 <= SAFE_VENTILATION_PM25_THRESHOLD;
  const startLabel = slice[0]?.hourLabel ?? '13:00';
  const endLabel = slice[slice.length - 1]?.hourLabel ?? '16:00';

  const guidance = shouldOpenWindows
    ? `Best natural ventilation window is ${startLabel}–${endLabel} (avg PM2.5 ~${avgPm25} µg/m³). Open opposite windows for 20–30 minutes to flush indoor CO₂ without heavy smog ingress.`
    : `Keep exterior windows sealed even during ${startLabel}–${endLabel}: daytime PM2.5 stays elevated (~${avgPm25} µg/m³). Rely on indoor filtration and brief exhaust-fan purge after cooking.`;

  return {
    startLabel,
    endLabel,
    avgPm25,
    avgIndianAqi: indianAqi,
    shouldOpenWindows,
    guidance,
  };
}

