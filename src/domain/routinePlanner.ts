import type {
  AirQualityReport,
  CommuteMode,
  HouseholdProfile,
  RiskLevel,
  RoutinePeriod,
  RoutineRecommendation,
  VentilationWindow,
} from '../types/airQuality';
import { parseHourFromIso } from './ventilationPlanner';

function classifyRisk(pm25: number, hasVulnerable: boolean): RiskLevel {
  const thresholdShift = hasVulnerable ? 0.8 : 1;
  if (pm25 >= 150 * thresholdShift) return 'critical';
  if (pm25 >= 90 * thresholdShift) return 'high';
  if (pm25 >= 50 * thresholdShift) return 'caution';
  return 'low';
}

/**
 * Returns true when the household includes children, seniors, or respiratory sensitivities.
 */
export function hasVulnerableMembers(profile: HouseholdProfile): boolean {
  return (
    profile.childrenUnder12 > 0 ||
    profile.seniorsOver60 > 0 ||
    profile.hasRespiratorySensitivity
  );
}

function getPeriodAveragePm25(
  report: AirQualityReport,
  startHour: number,
  endHour: number,
): number {
  const matching = report.hourlyForecast.slice(0, 24).filter((pt) => {
    const hour = parseHourFromIso(pt.timeIso);
    return hour >= startHour && hour <= endHour;
  });
  if (matching.length === 0) return Math.round(report.pollutants.pm2_5);
  const total = matching.reduce((sum, pt) => sum + pt.pm2_5, 0);
  return Math.round(total / matching.length);
}

function getCommuteRecommendation(
  mode: CommuteMode,
  distanceKm: number,
  pm25: number,
): { action: string; lowEmissionTip: string } {
  if (mode === 'wfh') {
    return {
      action:
        'Work from home keeps your household off peak traffic corridors during morning inversion.',
      lowEmissionTip:
        'Batch any essential neighborhood errands into one afternoon trip to avoid cold-start vehicle emissions.',
    };
  }

  if (mode === 'petrol_car') {
    return {
      action: `Switch cabin AC to internal recirculation mode for your ${distanceKm} km drive so tunnel/road PM2.5 does not flood the car.`,
      lowEmissionTip:
        pm25 >= 90
          ? 'Shift 2–3 days/week to Metro/Rail or carpool with 2 colleagues — cuts ~3.4 kg CO₂ and exhaust PM per 20 km trip.'
          : 'Combine school drop-off and grocery errands into a single warm-engine loop to cut cold-start NOₓ.',
    };
  }

  if (mode === 'two_wheeler') {
    return {
      action: `Wear a snug N95/KN95 mask under your helmet on your ${distanceKm} km two-wheeler ride — riders inhale 2–3× higher roadside PM2.5.`,
      lowEmissionTip:
        'Use Metro or feeder bus on Poor/Severe days (Indian AQI > 200) or stagger departure 45 min post-rush-hour.',
    };
  }

  if (mode === 'walk_cycle') {
    return {
      action:
        pm25 >= 90
          ? `Pause high-exertion outdoor cycling/brisk walking (${distanceKm} km); deep breathing during exercise increases fine-particle lung deposition 4×.`
          : 'Stick to shaded tree-lined internal lanes away from arterial diesel traffic and wear a breathable N95 valve-free mask if needed.',
      lowEmissionTip:
        'Zero tailpipe emissions already! On high-smog days, shift your workout indoors and use Metro/e-rickshaw for long hops.',
    };
  }

  return {
    action: `Use a well-sealed N95 mask at stations and junctions during your ${distanceKm} km transit commute.`,
    lowEmissionTip:
      'Taking Metro/Bus already reduces per-passenger urban tailpipe PM2.5 by ~65–80% compared to a solo petrol car.',
  };
}

function formatSensitiveGroupSummary(profile: HouseholdProfile): string {
  return [
    profile.childrenUnder12 > 0 ? `${profile.childrenUnder12} child(ren)` : null,
    profile.seniorsOver60 > 0 ? `${profile.seniorsOver60} senior(s)` : null,
    profile.hasRespiratorySensitivity ? 'respiratory-sensitive member' : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * Generates Morning, Afternoon, and Evening low-emission routines tailored to location & household.
 */
export function buildDailyRoutine(
  report: AirQualityReport,
  profile: HouseholdProfile,
  ventilationWindow: VentilationWindow,
): RoutineRecommendation[] {
  const vulnerable = hasVulnerableMembers(profile);
  const morningPm = getPeriodAveragePm25(report, 6, 10);
  const afternoonPm = getPeriodAveragePm25(report, 12, 16);
  const eveningPm = getPeriodAveragePm25(report, 17, 22);
  const commute = getCommuteRecommendation(
    profile.commuteMode,
    profile.dailyCommuteKm,
    morningPm,
  );
  const sensitiveGroupLabel = formatSensitiveGroupSummary(profile);

  const morningAction =
    morningPm >= 90
      ? `${sensitiveGroupLabel ? `Keep ${sensitiveGroupLabel} indoors for morning exercise; ` : 'Skip outdoor morning jogs; '}do light indoor stretching instead. ${commute.action}`
      : `Gentle morning walk is feasible${sensitiveGroupLabel ? ` (keep intensity moderate for ${sensitiveGroupLabel})` : ''}. ${commute.action}`;

  const afternoonAction = ventilationWindow.shouldOpenWindows
    ? `Use the ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} cleaner-air window for school/senior outdoor break (20–30 min) and cross-ventilate rooms.`
    : `Schedule essential errands during ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} when dispersion peaks (~${afternoonPm} µg/m³), but keep outdoor play minimal and windows closed.`;

  const eveningAction =
    eveningPm >= 110
      ? `Winter smog traps rapidly after sunset (~${eveningPm} µg/m³). Bring children inside before 17:30, close balcony doors, and run ${profile.hasHepaPurifier ? 'HEPA purifier on Medium/Auto in bedrooms' : 'sealed-room damp-cloth floor wipe & ceiling fan low'}.`
      : `Keep evening outdoor activity brief and low-intensity${profile.usesIncenseOrCoils ? '; skip evening incense/dhoop inside closed rooms' : ''}.`;

  const periods: Array<{
    period: RoutinePeriod;
    timeWindow: string;
    pm25: number;
    headline: string;
    action: string;
    whyItMatters: string;
    lowEmissionTip: string;
  }> = [
    {
      period: 'Morning',
      timeWindow: '06:00 – 10:30',
      pm25: morningPm,
      headline:
        morningPm >= 120
          ? 'Avoid Early-Morning Smog Trap & Protect Commute'
          : 'Smart Morning Mobility & Low-Emission Start',
      action: morningAction,
      whyItMatters: report.isInversionLikely
        ? `Calm winds (${report.weather.windSpeedKmh} km/h) and cool air (${report.weather.temperatureC}°C) trap overnight emissions near ground level (PM2.5 ~${morningPm} µg/m³).`
        : `Morning rush hour elevates PM2.5 (~${morningPm} µg/m³) and NO₂ (${Math.round(report.pollutants.no2)} µg/m³) along arterial roads.`,
      lowEmissionTip: commute.lowEmissionTip,
    },
    {
      period: 'Afternoon',
      timeWindow: '12:00 – 16:30',
      pm25: afternoonPm,
      headline: ventilationWindow.shouldOpenWindows
        ? `Clean-Air Window (${ventilationWindow.startLabel}–${ventilationWindow.endLabel})`
        : 'Peak Dispersion Errand Window',
      action: afternoonAction,
      whyItMatters:
        afternoonPm <= Math.min(morningPm, eveningPm)
          ? `Solar warming raises the atmospheric mixing height in early afternoon, lowering PM2.5 to ~${afternoonPm} µg/m³ compared to morning/night peaks.`
          : `Afternoon PM2.5 averages ~${afternoonPm} µg/m³ (with your cleanest daytime window at ${ventilationWindow.startLabel}–${ventilationWindow.endLabel}, ~${ventilationWindow.avgPm25} µg/m³) before evening cooling sets in.`,
      lowEmissionTip:
        'Chain grocery, pharmacy, and pickup errands into one afternoon trip; avoid idling engine while waiting.',
    },
    {
      period: 'Evening',
      timeWindow: '17:30 – 22:00',
      pm25: eveningPm,
      headline:
        eveningPm >= 110
          ? 'Seal Indoors Before Evening Smog Surge'
          : 'Low-Emission Evening & Clean Sleep Prep',
      action: eveningAction,
      whyItMatters: `Cooling air after 17:30 compresses the boundary layer again (~${eveningPm} µg/m³) while evening traffic and local burning add fine soot.`,
      lowEmissionTip:
        profile.cookingFuel === 'lpg'
          ? 'Pre-boil water in an electric kettle and use pressure cookers/lids to cut indoor NO₂ and LPG fuel burn by ~30%.'
          : 'Avoid burning garden waste, wood, or indoor incense; prefer LED diyas and electric mosquito vaporizers.',
    },
  ];

  return periods.map((item) => ({
    period: item.period,
    timeWindow: item.timeWindow,
    headline: item.headline,
    action: item.action,
    whyItMatters: item.whyItMatters,
    lowEmissionTip: item.lowEmissionTip,
    riskLevel: classifyRisk(item.pm25, vulnerable),
    expectedPm25: item.pm25,
  }));
}

