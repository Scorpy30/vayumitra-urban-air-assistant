import type {
  AirQualityReport,
  CommuteMode,
  HouseholdProfile,
  ImpactMetrics,
  IndoorHack,
} from '../types/airQuality';
import {
  CIGARETTE_EQUIVALENT_UG_PER_DAY,
  DAILY_BREATHING_VOLUME_M3,
  INCENSE_COIL_PM25_LOAD,
  MASK_TRANSMISSION_FACTOR_MODERATE_AQI,
  MAX_INDOOR_MITIGATION_FRACTION,
  N95_TRANSMISSION_FACTOR_HIGH_AQI,
  UNMITIGATED_INDOOR_INFILTRATION_FACTOR,
  UNVENTED_LPG_PM25_LOAD,
  VENTED_COOKING_PM25_LOAD,
  WORK_DAYS_PER_WEEK,
} from './constants';

interface CommuteSavings {
  weeklyCo2SavedKg: number;
  weeklyPm25ExhaustSavedG: number;
  weeklyNoxSavedG: number;
  weeklyFuelCostSavedInr: number;
}

const COMMUTE_SHIFT_FACTORS: Partial<
  Record<
    CommuteMode,
    {
      shiftShare: number;
      co2KgPerKm: number;
      pm25GPerKm: number;
      noxGPerKm: number;
      inrPerKm: number;
    }
  >
> = {
  petrol_car: {
    shiftShare: 0.6,
    co2KgPerKm: 0.145,
    pm25GPerKm: 0.018,
    noxGPerKm: 0.14,
    inrPerKm: 5.2,
  },
  two_wheeler: {
    shiftShare: 0.4,
    co2KgPerKm: 0.055,
    pm25GPerKm: 0.022,
    noxGPerKm: 0.11,
    inrPerKm: 2.1,
  },
};

function computeWeeklyCommuteSavings(
  mode: CommuteMode,
  dailyCommuteKm: number,
  stoppedIndoorSmoke: boolean,
): CommuteSavings {
  const kmPerWeek = dailyCommuteKm * WORK_DAYS_PER_WEEK;
  const factor = COMMUTE_SHIFT_FACTORS[mode];

  let savings: CommuteSavings;
  if (factor) {
    const shiftedKm = kmPerWeek * factor.shiftShare;
    savings = {
      weeklyCo2SavedKg: Math.round(shiftedKm * factor.co2KgPerKm * 10) / 10,
      weeklyPm25ExhaustSavedG: Math.round(shiftedKm * factor.pm25GPerKm * 10) / 10,
      weeklyNoxSavedG: Math.round(shiftedKm * factor.noxGPerKm * 10) / 10,
      weeklyFuelCostSavedInr: Math.round(shiftedKm * factor.inrPerKm),
    };
  } else {
    savings = {
      weeklyCo2SavedKg: Math.round((kmPerWeek * 0.015 + 1.8) * 10) / 10,
      weeklyPm25ExhaustSavedG: Math.round((kmPerWeek * 0.004 + 0.6) * 10) / 10,
      weeklyNoxSavedG: Math.round((kmPerWeek * 0.02 + 2.5) * 10) / 10,
      weeklyFuelCostSavedInr: 120,
    };
  }

  if (stoppedIndoorSmoke) {
    savings.weeklyPm25ExhaustSavedG =
      Math.round((savings.weeklyPm25ExhaustSavedG + 2.1) * 10) / 10;
  }

  return savings;
}

/**
 * Computes transparent personal PM2.5 exposure avoided & community emissions saved.
 */
export function calculateImpactMetrics(
  report: AirQualityReport,
  profile: HouseholdProfile,
  completedHackIds: string[],
  allHacks: IndoorHack[],
): ImpactMetrics {
  const outdoorPm = Math.max(10, report.pollutants.pm2_5);
  const outdoorHoursBaseline = profile.commuteMode === 'wfh' ? 1.5 : 3.0;
  const indoorHoursBaseline = 24 - outdoorHoursBaseline;

  const indoorSourceAdd =
    (profile.usesIncenseOrCoils ? INCENSE_COIL_PM25_LOAD : 0) +
    (profile.cookingFuel === 'lpg' && !profile.hasKitchenChimney
      ? UNVENTED_LPG_PM25_LOAD
      : VENTED_COOKING_PM25_LOAD);
  const baselineIndoorPm =
    outdoorPm * UNMITIGATED_INDOOR_INFILTRATION_FACTOR + indoorSourceAdd;

  const baselineDailyInhaledUg = Math.round(
    (outdoorHoursBaseline / 24) * DAILY_BREATHING_VOLUME_M3 * outdoorPm +
      (indoorHoursBaseline / 24) * DAILY_BREATHING_VOLUME_M3 * baselineIndoorPm,
  );

  const checkedHacks = allHacks.filter((h) => completedHackIds.includes(h.id));
  const remainingFraction = checkedHacks.reduce(
    (acc, hack) => acc * (1 - hack.estimatedIndoorPmReductionPct / 100),
    1,
  );
  const indoorMitigationPct = Math.min(
    MAX_INDOOR_MITIGATION_FRACTION,
    1 - remainingFraction,
  );

  const maskFactor =
    report.indianAqi > 200
      ? N95_TRANSMISSION_FACTOR_HIGH_AQI
      : MASK_TRANSMISSION_FACTOR_MODERATE_AQI;
  const optimizedOutdoorHours = Math.max(0.75, outdoorHoursBaseline * 0.65);
  const optimizedIndoorHours = 24 - optimizedOutdoorHours;
  const optimizedIndoorPm = Math.max(
    8,
    baselineIndoorPm * (1 - indoorMitigationPct),
  );

  const optimizedDailyInhaledUg = Math.round(
    (optimizedOutdoorHours / 24) *
      DAILY_BREATHING_VOLUME_M3 *
      outdoorPm *
      maskFactor +
      (optimizedIndoorHours / 24) *
        DAILY_BREATHING_VOLUME_M3 *
        optimizedIndoorPm,
  );

  const exposureAvoidedUg = Math.max(
    0,
    baselineDailyInhaledUg - optimizedDailyInhaledUg,
  );
  const exposureReductionPct =
    baselineDailyInhaledUg > 0
      ? Math.round((exposureAvoidedUg / baselineDailyInhaledUg) * 100)
      : 0;

  const cigaretteEquivalentsAvoided =
    Math.round((exposureAvoidedUg / CIGARETTE_EQUIVALENT_UG_PER_DAY) * 10) / 10;

  const commuteSavings = computeWeeklyCommuteSavings(
    profile.commuteMode,
    profile.dailyCommuteKm,
    profile.usesIncenseOrCoils && completedHackIds.includes('stop-indoor-smoke'),
  );

  return {
    baselineDailyInhaledUg,
    optimizedDailyInhaledUg,
    exposureAvoidedUg,
    exposureReductionPct,
    cigaretteEquivalentsAvoided,
    ...commuteSavings,
    assumptions: [
      `Average daily breathing rate: ${DAILY_BREATHING_VOLUME_M3} m³/day (light/moderate family activity).`,
      `Unmitigated urban indoor PM2.5 infiltration factor: ${UNMITIGATED_INDOOR_INFILTRATION_FACTOR}× outdoor + cooking/combustion load.`,
      `Cigarette equivalent uses Berkeley Earth reference (22 µg/m³ 24h ≈ 1 cigarette ≈ ${Math.round(CIGARETTE_EQUIVALENT_UG_PER_DAY)} µg inhaled).`,
      'Commute emission factors reflect Indian urban petrol car/two-wheeler vs Delhi/city Metro averages.',
    ],
  };
}

