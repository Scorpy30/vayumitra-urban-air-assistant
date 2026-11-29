import type {
  AirQualityReport,
  CommuteMode,
  HouseholdProfile,
  ImpactMetrics,
  IndoorHack,
  RiskLevel,
  RoutinePeriod,
  RoutineRecommendation,
  VentilationWindow,
} from '../types/airQuality';
import { computeIndianAqi } from './cpcbAqi';

const DEFAULT_VENTILATION: VentilationWindow = {
  startLabel: '13:00',
  endLabel: '16:00',
  avgPm25: 60,
  avgIndianAqi: 100,
  shouldOpenWindows: true,
  guidance: 'Open cross-ventilating windows briefly during midday thermal mixing.',
};

function parseHourFromIso(timeIso: string): number {
  const match = /T(\d{2}):/.exec(timeIso);
  return match ? Number(match[1]) : 12;
}

function classifyRisk(pm25: number, hasVulnerable: boolean): RiskLevel {
  const thresholdShift = hasVulnerable ? 0.8 : 1;
  if (pm25 >= 150 * thresholdShift) return 'critical';
  if (pm25 >= 90 * thresholdShift) return 'high';
  if (pm25 >= 50 * thresholdShift) return 'caution';
  return 'low';
}

function hasVulnerableMembers(profile: HouseholdProfile): boolean {
  return (
    profile.childrenUnder12 > 0 ||
    profile.seniorsOver60 > 0 ||
    profile.hasRespiratorySensitivity
  );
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
      shouldOpenWindows: report.pollutants.pm2_5 <= 90,
    };
  }

  let bestStartIdx = -1;
  let bestAvgPm = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= next24.length - 3; i++) {
    const startHour = parseHourFromIso(next24[i].timeIso);
    if (startHour < 9 || startHour > 15) continue;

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

  const shouldOpenWindows = avgPm25 <= 90;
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

function getPeriodAveragePm25(
  report: AirQualityReport,
  startHour: number,
  endHour: number,
): number {
  const matching = report.hourlyForecast.slice(0, 24).filter((pt) => {
    const h = parseHourFromIso(pt.timeIso);
    return h >= startHour && h <= endHour;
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

  const sensitiveGroupLabel = [
    profile.childrenUnder12 > 0 ? `${profile.childrenUnder12} child(ren)` : null,
    profile.seniorsOver60 > 0 ? `${profile.seniorsOver60} senior(s)` : null,
    profile.hasRespiratorySensitivity ? 'respiratory-sensitive member' : null,
  ]
    .filter(Boolean)
    .join(', ');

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

/**
 * Generates prioritized indoor air quality hacks tailored to the household's home setup.
 */
export function buildIndoorHacks(
  report: AirQualityReport,
  profile: HouseholdProfile,
  ventilationWindow: VentilationWindow,
): IndoorHack[] {
  const pm25 = report.pollutants.pm2_5;
  const vulnerable = hasVulnerableMembers(profile);

  const hacks: IndoorHack[] = [
    {
      id: 'ventilation-timing',
      title: ventilationWindow.shouldOpenWindows
        ? `Cross-Ventilate Only During ${ventilationWindow.startLabel}–${ventilationWindow.endLabel}`
        : 'Seal Window Gaps & Hold Natural Ventilation',
      category: 'Ventilation',
      priority: 'Essential',
      actionDetail: ventilationWindow.guidance,
      whyItWorks:
        'Outdoor PM2.5 swings 2–3× across 24 hours; timing airflow to the midday trough prevents overnight smog from saturating bedroom walls and curtains.',
      estimatedIndoorPmReductionPct: 16,
      budgetTag: 'Free',
    },
  ];

  if (profile.hasHepaPurifier) {
    hacks.push({
      id: 'hepa-placement',
      title: 'Run HEPA Purifier Continuously in Closed Sleeping Room',
      category: 'Filtration',
      priority: 'Essential',
      actionDetail: `Close bedroom doors/windows and run your True HEPA purifier at Medium–High 45 min before bedtime${vulnerable ? ' (prioritize kids/senior bedroom)' : ''}. Keep 30 cm clearance around intake.`,
      whyItWorks:
        'A correctly sized True HEPA purifier delivers 4–5 Air Changes per Hour (ACH), cutting indoor PM2.5 by 55–75% when doors stay shut.',
      estimatedIndoorPmReductionPct: 48,
      budgetTag: 'Appliance',
    });
  } else {
    hacks.push({
      id: 'diy-corsi-rosenthal',
      title: 'Build a Low-Cost Box-Fan + MERV-13 / HEPA Filter Unit',
      category: 'Filtration',
      priority: pm25 >= 90 ? 'Essential' : 'High Impact',
      actionDetail:
        'Tape a MERV-13 / replacement HEPA filter panel cleanly behind a standard 16–20" box/table fan (seal frame gaps with masking tape) for the main sleeping room.',
      whyItWorks:
        'Independent lab tests show DIY fan-filter boxes achieve CADR comparable to mid-range purifiers at ~25% of the cost during winter smog episodes.',
      estimatedIndoorPmReductionPct: 36,
      budgetTag: 'Low Cost',
    });
  }

  if (profile.usesIncenseOrCoils) {
    hacks.push({
      id: 'stop-indoor-smoke',
      title: 'Pause Agarbatti, Dhoop & Mosquito Coils Indoors',
      category: 'Source Control',
      priority: 'Essential',
      actionDetail:
        'Switch from burning incense/dhoop or mosquito coils to electric liquid vaporizers, window mesh screens, or non-smoke camphor/essential-oil water diffusers.',
      whyItWorks:
        'One burning mosquito coil or dhoop stick in a closed winter room spikes indoor PM2.5 by 150–400 µg/m³—often worse than peak outdoor Delhi traffic.',
      estimatedIndoorPmReductionPct: 24,
      budgetTag: 'Free',
    });
  }

  hacks.push({
    id: 'kitchen-exhaust',
    title: profile.hasKitchenChimney
      ? 'Pre-Run Chimney 2 Min Before Tadka & Keep Kitchen Door Shut'
      : 'Run Exhaust Fan + Crack Kitchen Window During Tadka/Frying',
    category: 'Source Control',
    priority: 'High Impact',
    actionDetail:
      profile.cookingFuel === 'induction'
        ? 'Keep lids on pans and run exhaust during high-heat frying to capture cooking oil aerosols.'
        : 'Turn on exhaust before lighting LPG, use back burners under the hood, and boil/steam with electric appliances where possible.',
    whyItWorks:
      'High-heat Indian tadka/frying and gas combustion generate ultrafine PM2.5 and NO₂ spikes inside the home that linger for hours without local capture.',
    estimatedIndoorPmReductionPct: 18,
    budgetTag: 'Free',
  });

  hacks.push({
    id: 'wet-mopping',
    title: 'Replace Dry Broom Sweeping with Daily Wet Mopping',
    category: 'Cleaning & Plants',
    priority: 'High Impact',
    actionDetail:
      'Wet-mop floors and wipe window sills with a damp microfiber cloth every morning instead of dry jhadu sweeping.',
    whyItWorks:
      `Dry sweeping re-suspends settled PM10 road dust (currently ${Math.round(report.pollutants.pm10)} µg/m³ outdoors) right into children’s breathing zone.`,
    estimatedIndoorPmReductionPct: 12,
    budgetTag: 'Free',
  });

  hacks.push({
    id: 'indoor-plants-reality',
    title: profile.hasIndoorPlants
      ? 'Maintain Existing Areca Palm / Snake Plant Leaves Dust-Free'
      : 'Add Wipeable Snake Plant & Areca Palm (With Honest Limits)',
    category: 'Cleaning & Plants',
    priority: 'Bonus',
    actionDetail:
      'Keep Areca Palm, Snake Plant, or Money Plant leaves wiped weekly with a damp cloth; pair with filtration rather than relying on plants alone for PM2.5.',
    whyItWorks:
      'Plants slightly buffer indoor humidity and trace VOCs, though sealed rooms need mechanical HEPA/MERV filtration to meaningfully remove fine PM2.5 soot.',
    estimatedIndoorPmReductionPct: 4,
    budgetTag: 'Low Cost',
  });

  return hacks;
}

/**
 * Computes transparent personal exposure avoided & community emissions saved.
 */
export function calculateImpactMetrics(
  report: AirQualityReport,
  profile: HouseholdProfile,
  completedHackIds: string[],
  allHacks: IndoorHack[],
): ImpactMetrics {
  const outdoorPm = Math.max(10, report.pollutants.pm2_5);
  const dailyBreathingVolumeM3 = 14.4; // Average adult/family-weighted daily air intake (~10 L/min)
  const outdoorHoursBaseline = profile.commuteMode === 'wfh' ? 1.5 : 3.0;
  const indoorHoursBaseline = 24 - outdoorHoursBaseline;

  // Unmitigated Indian urban indoor infiltration factor ~0.72 + indoor cooking/incense load
  const indoorSourceAdd =
    (profile.usesIncenseOrCoils ? 35 : 0) +
    (profile.cookingFuel === 'lpg' && !profile.hasKitchenChimney ? 18 : 6);
  const baselineIndoorPm = outdoorPm * 0.72 + indoorSourceAdd;

  const baselineDailyInhaledUg = Math.round(
    (outdoorHoursBaseline / 24) * dailyBreathingVolumeM3 * outdoorPm +
      (indoorHoursBaseline / 24) * dailyBreathingVolumeM3 * baselineIndoorPm,
  );

  // Reduction from checked indoor hacks (diminishing multiplicative combination, capped at 78%)
  const checkedHacks = allHacks.filter((h) => completedHackIds.includes(h.id));
  let remainingFraction = 1;
  for (const hack of checkedHacks) {
    remainingFraction *= 1 - hack.estimatedIndoorPmReductionPct / 100;
  }
  const indoorMitigationPct = Math.min(0.78, 1 - remainingFraction);

  // Commute & mask exposure mitigation outdoors
  const maskFactor = report.indianAqi > 200 ? 0.35 : 0.6; // N95 cuts outdoor intake by ~65% when worn
  const optimizedOutdoorHours = Math.max(0.75, outdoorHoursBaseline * 0.65);
  const optimizedIndoorHours = 24 - optimizedOutdoorHours;
  const optimizedIndoorPm = Math.max(8, baselineIndoorPm * (1 - indoorMitigationPct));

  const optimizedDailyInhaledUg = Math.round(
    (optimizedOutdoorHours / 24) * dailyBreathingVolumeM3 * outdoorPm * maskFactor +
      (optimizedIndoorHours / 24) * dailyBreathingVolumeM3 * optimizedIndoorPm,
  );

  const exposureAvoidedUg = Math.max(0, baselineDailyInhaledUg - optimizedDailyInhaledUg);
  const exposureReductionPct =
    baselineDailyInhaledUg > 0
      ? Math.round((exposureAvoidedUg / baselineDailyInhaledUg) * 100)
      : 0;

  // Berkeley Earth benchmark: ~22 µg/m³ over 24h (~316.8 µg inhaled) ≈ 1 cigarette equivalent
  const cigaretteEquivalentsAvoided =
    Math.round((exposureAvoidedUg / 316.8) * 10) / 10;

  // Weekly community emissions saved by shifting/optimizing commute & cutting indoor combustion
  const workDaysPerWeek = 5;
  const kmPerWeek = profile.dailyCommuteKm * workDaysPerWeek;
  let weeklyCo2SavedKg = 0;
  let weeklyPm25ExhaustSavedG = 0;
  let weeklyNoxSavedG = 0;
  let weeklyFuelCostSavedInr = 0;

  if (profile.commuteMode === 'petrol_car') {
    // Shifting 3 of 5 days to metro/carpool saves ~60% of car tailpipe emissions
    const shiftedKm = kmPerWeek * 0.6;
    weeklyCo2SavedKg = Math.round(shiftedKm * 0.145 * 10) / 10; // Net savings vs metro
    weeklyPm25ExhaustSavedG = Math.round(shiftedKm * 0.018 * 10) / 10;
    weeklyNoxSavedG = Math.round(shiftedKm * 0.14 * 10) / 10;
    weeklyFuelCostSavedInr = Math.round(shiftedKm * 5.2);
  } else if (profile.commuteMode === 'two_wheeler') {
    const shiftedKm = kmPerWeek * 0.4;
    weeklyCo2SavedKg = Math.round(shiftedKm * 0.055 * 10) / 10;
    weeklyPm25ExhaustSavedG = Math.round(shiftedKm * 0.022 * 10) / 10;
    weeklyNoxSavedG = Math.round(shiftedKm * 0.11 * 10) / 10;
    weeklyFuelCostSavedInr = Math.round(shiftedKm * 2.1);
  } else {
    // Low-emission base commute + trip-chaining & energy savings
    weeklyCo2SavedKg = Math.round((kmPerWeek * 0.015 + 1.8) * 10) / 10;
    weeklyPm25ExhaustSavedG = Math.round((kmPerWeek * 0.004 + 0.6) * 10) / 10;
    weeklyNoxSavedG = Math.round((kmPerWeek * 0.02 + 2.5) * 10) / 10;
    weeklyFuelCostSavedInr = 120;
  }

  if (profile.usesIncenseOrCoils && completedHackIds.includes('stop-indoor-smoke')) {
    weeklyPm25ExhaustSavedG = Math.round((weeklyPm25ExhaustSavedG + 2.1) * 10) / 10;
  }

  return {
    baselineDailyInhaledUg,
    optimizedDailyInhaledUg,
    exposureAvoidedUg,
    exposureReductionPct,
    cigaretteEquivalentsAvoided,
    weeklyCo2SavedKg,
    weeklyPm25ExhaustSavedG,
    weeklyNoxSavedG,
    weeklyFuelCostSavedInr,
    assumptions: [
      'Average daily breathing rate: 14.4 m³/day (light/moderate family activity).',
      'Unmitigated urban indoor PM2.5 infiltration factor: 0.72× outdoor + cooking/combustion load.',
      'Cigarette equivalent uses Berkeley Earth reference (22 µg/m³ 24h ≈ 1 cigarette ≈ 317 µg inhaled).',
      'Commute emission factors reflect Indian urban petrol car/two-wheeler vs Delhi/city Metro averages.',
    ],
  };
}

