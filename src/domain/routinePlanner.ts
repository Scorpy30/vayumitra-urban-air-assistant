import type {
  AirQualityReport,
  CommuteMode,
  HouseholdProfile,
  RiskLevel,
  RoutineRecommendation,
  VentilationWindow,
} from '../types/airQuality';
import { parseHourFromIso } from './ventilationPlanner';

type CommuteAdviceBuilder = (
  distanceKm: number,
  pm25: number,
) => { action: string; lowEmissionTip: string };

const TRANSIT_ADVICE: CommuteAdviceBuilder = (distanceKm) => ({
  action: `Use a well-sealed N95 mask at stations and junctions during your ${distanceKm} km transit commute.`,
  lowEmissionTip:
    'Taking Metro/Bus already reduces per-passenger urban tailpipe PM2.5 by ~65–80% compared to a solo petrol car.',
});

const COMMUTE_ADVICE_STRATEGIES: Record<CommuteMode, CommuteAdviceBuilder> = {
  wfh: () => ({
    action:
      'Work from home keeps your household off peak traffic corridors during morning inversion.',
    lowEmissionTip:
      'Batch any essential neighborhood errands into one afternoon trip to avoid cold-start vehicle emissions.',
  }),
  petrol_car: (distanceKm, pm25) => ({
    action: `Switch cabin AC to internal recirculation mode for your ${distanceKm} km drive so tunnel/road PM2.5 does not flood the car.`,
    lowEmissionTip:
      pm25 >= 90
        ? 'Shift 2–3 days/week to Metro/Rail or carpool with 2 colleagues — cuts ~3.4 kg CO₂ and exhaust PM per 20 km trip.'
        : 'Combine school drop-off and grocery errands into a single warm-engine loop to cut cold-start NOₓ.',
  }),
  two_wheeler: (distanceKm) => ({
    action: `Wear a snug N95/KN95 mask under your helmet on your ${distanceKm} km two-wheeler ride — riders inhale 2–3× higher roadside PM2.5.`,
    lowEmissionTip:
      'Use Metro or feeder bus on Poor/Severe days (Indian AQI > 200) or stagger departure 45 min post-rush-hour.',
  }),
  walk_cycle: (distanceKm, pm25) => ({
    action:
      pm25 >= 90
        ? `Pause high-exertion outdoor cycling/brisk walking (${distanceKm} km); deep breathing during exercise increases fine-particle lung deposition 4×.`
        : 'Stick to shaded tree-lined internal lanes away from arterial diesel traffic and wear a breathable N95 valve-free mask if needed.',
    lowEmissionTip:
      'Zero tailpipe emissions already! On high-smog days, shift your workout indoors and use Metro/e-rickshaw for long hops.',
  }),
  metro_train: TRANSIT_ADVICE,
  bus: TRANSIT_ADVICE,
  ev_cab: TRANSIT_ADVICE,
};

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

function formatSensitiveGroupSummary(profile: HouseholdProfile): string {
  return [
    profile.childrenUnder12 > 0 ? `${profile.childrenUnder12} child(ren)` : null,
    profile.seniorsOver60 > 0 ? `${profile.seniorsOver60} senior(s)` : null,
    profile.hasRespiratorySensitivity ? 'respiratory-sensitive member' : null,
  ]
    .filter(Boolean)
    .join(', ');
}

function buildMorningSlot(
  report: AirQualityReport,
  profile: HouseholdProfile,
  morningPm: number,
  vulnerable: boolean,
): RoutineRecommendation {
  const commute = COMMUTE_ADVICE_STRATEGIES[profile.commuteMode](
    profile.dailyCommuteKm,
    morningPm,
  );
  const sensitiveLabel = formatSensitiveGroupSummary(profile);
  const action =
    morningPm >= 90
      ? `${sensitiveLabel ? `Keep ${sensitiveLabel} indoors for morning exercise; ` : 'Skip outdoor morning jogs; '}do light indoor stretching instead. ${commute.action}`
      : `Gentle morning walk is feasible${sensitiveLabel ? ` (keep intensity moderate for ${sensitiveLabel})` : ''}. ${commute.action}`;

  return {
    period: 'Morning',
    timeWindow: '06:00 – 10:30',
    headline:
      morningPm >= 120
        ? 'Avoid Early-Morning Smog Trap & Protect Commute'
        : 'Smart Morning Mobility & Low-Emission Start',
    action,
    whyItMatters: report.isInversionLikely
      ? `Calm winds (${report.weather.windSpeedKmh} km/h) and cool air (${report.weather.temperatureC}°C) trap overnight emissions near ground level (PM2.5 ~${morningPm} µg/m³).`
      : `Morning rush hour elevates PM2.5 (~${morningPm} µg/m³) and NO₂ (${Math.round(report.pollutants.no2)} µg/m³) along arterial roads.`,
    lowEmissionTip: commute.lowEmissionTip,
    riskLevel: classifyRisk(morningPm, vulnerable),
    expectedPm25: morningPm,
  };
}

function buildAfternoonSlot(
  ventilationWindow: VentilationWindow,
  morningPm: number,
  afternoonPm: number,
  eveningPm: number,
  vulnerable: boolean,
): RoutineRecommendation {
  const action = ventilationWindow.shouldOpenWindows
    ? `Use the ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} cleaner-air window for school/senior outdoor break (20–30 min) and cross-ventilate rooms.`
    : `Schedule essential errands during ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} when dispersion peaks (~${afternoonPm} µg/m³), but keep outdoor play minimal and windows closed.`;

  return {
    period: 'Afternoon',
    timeWindow: '12:00 – 16:30',
    headline: ventilationWindow.shouldOpenWindows
      ? `Clean-Air Window (${ventilationWindow.startLabel}–${ventilationWindow.endLabel})`
      : 'Peak Dispersion Errand Window',
    action,
    whyItMatters:
      afternoonPm <= Math.min(morningPm, eveningPm)
        ? `Solar warming raises the atmospheric mixing height in early afternoon, lowering PM2.5 to ~${afternoonPm} µg/m³ compared to morning/night peaks.`
        : `Afternoon PM2.5 averages ~${afternoonPm} µg/m³ (with your cleanest daytime window at ${ventilationWindow.startLabel}–${ventilationWindow.endLabel}, ~${ventilationWindow.avgPm25} µg/m³) before evening cooling sets in.`,
    lowEmissionTip:
      'Chain grocery, pharmacy, and pickup errands into one afternoon trip; avoid idling engine while waiting.',
    riskLevel: classifyRisk(afternoonPm, vulnerable),
    expectedPm25: afternoonPm,
  };
}

function buildEveningSlot(
  profile: HouseholdProfile,
  eveningPm: number,
  vulnerable: boolean,
): RoutineRecommendation {
  const action =
    eveningPm >= 110
      ? `Winter smog traps rapidly after sunset (~${eveningPm} µg/m³). Bring children inside before 17:30, close balcony doors, and run ${profile.hasHepaPurifier ? 'HEPA purifier on Medium/Auto in bedrooms' : 'sealed-room damp-cloth floor wipe & ceiling fan low'}.`
      : `Keep evening outdoor activity brief and low-intensity${profile.usesIncenseOrCoils ? '; skip evening incense/dhoop inside closed rooms' : ''}.`;

  return {
    period: 'Evening',
    timeWindow: '17:30 – 22:00',
    headline:
      eveningPm >= 110
        ? 'Seal Indoors Before Evening Smog Surge'
        : 'Low-Emission Evening & Clean Sleep Prep',
    action,
    whyItMatters: `Cooling air after 17:30 compresses the boundary layer again (~${eveningPm} µg/m³) while evening traffic and local burning add fine soot.`,
    lowEmissionTip:
      profile.cookingFuel === 'lpg'
        ? 'Pre-boil water in an electric kettle and use pressure cookers/lids to cut indoor NO₂ and LPG fuel burn by ~30%.'
        : 'Avoid burning garden waste, wood, or indoor incense; prefer LED diyas and electric mosquito vaporizers.',
    riskLevel: classifyRisk(eveningPm, vulnerable),
    expectedPm25: eveningPm,
  };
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

  return [
    buildMorningSlot(report, profile, morningPm, vulnerable),
    buildAfternoonSlot(ventilationWindow, morningPm, afternoonPm, eveningPm, vulnerable),
    buildEveningSlot(profile, eveningPm, vulnerable),
  ];
}
