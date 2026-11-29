import type {
  AirQualityReport,
  HouseholdProfile,
  ImpactMetrics,
  VentilationWindow,
} from '../types/airQuality';

interface AdvisorContext {
  report: AirQualityReport;
  profile: HouseholdProfile;
  ventilationWindow: VentilationWindow;
  impact: ImpactMetrics;
}

/**
 * Deterministic, live-data-grounded advisor used automatically when no Gemini key is active
 * or if an API token expires/rate-limits, ensuring 100% uptime for families & evaluators.
 */
export function generateLocalExpertReply(
  question: string,
  ctx: AdvisorContext,
): string {
  const q = question.toLowerCase();
  const { report, profile, ventilationWindow, impact } = ctx;
  const city = report.location.name;
  const pm25 = Math.round(report.pollutants.pm2_5);
  const aqi = report.indianAqi;
  const hasKids = profile.childrenUnder12 > 0;
  const hasSeniors = profile.seniorsOver60 > 0;

  if (q.includes('window') || q.includes('ventilat') || q.includes('open')) {
    return [
      `Ventilation guidance for ${city} (Indian AQI ${aqi} • ${report.category}, PM2.5 ${pm25} µg/m³):`,
      '',
      ventilationWindow.shouldOpenWindows
        ? `• Direct Answer: Yes, open opposite windows only between ${ventilationWindow.startLabel} and ${ventilationWindow.endLabel} for 20–30 minutes.`
        : `• Direct Answer: Keep exterior windows sealed right now. Even during ${ventilationWindow.startLabel}–${ventilationWindow.endLabel}, outdoor PM2.5 stays around ${ventilationWindow.avgPm25} µg/m³.`,
      `• Why: ${report.isInversionLikely ? `Cool air (${report.weather.temperatureC}°C) and calm wind (${report.weather.windSpeedKmh} km/h) are trapping smog near ground level.` : `Outdoor PM2.5 fluctuates strongly between midday dispersion and evening accumulation.`}`,
      `• Next Step: ${profile.hasHepaPurifier ? 'Run your HEPA purifier inside closed bedrooms after closing windows.' : 'Use wet-mopping and seal under-door gaps with draft stoppers.'}`,
    ].join('\n');
  }

  if (
    q.includes('kid') ||
    q.includes('child') ||
    q.includes('play') ||
    q.includes('school') ||
    q.includes('senior') ||
    q.includes('walk')
  ) {
    const safeOutdoor = aqi <= 150;
    return [
      `Outdoor activity advice for your household in ${city} (Indian AQI ${aqi} • PM2.5 ${pm25} µg/m³):`,
      '',
      safeOutdoor
        ? `• Direct Answer: Moderate outdoor play or a calm walk is acceptable during ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} (forecast ~${ventilationWindow.avgPm25} µg/m³), avoiding main-road traffic.`
        : `• Direct Answer: Shift ${hasKids ? 'children’s play' : 'outdoor walks'} indoors today—especially after 17:30 and before 10:00.`,
      `• Why: ${hasKids ? 'Children breathe more air per kg body weight and their lungs are still developing. ' : ''}${hasSeniors || profile.hasRespiratorySensitivity ? 'Seniors and respiratory-sensitive members face acute airway inflammation when PM2.5 crosses 90 µg/m³.' : `At PM2.5 ${pm25} µg/m³, vigorous outdoor exertion multiplies fine-particle lung deposition.`}`,
      `• Low-Emission Alternative: Schedule any essential school/errand trips during ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} and wear a fitted N95 mask for roadside transit.`,
    ].join('\n');
  }

  if (
    q.includes('commute') ||
    q.includes('office') ||
    q.includes('travel') ||
    q.includes('car') ||
    q.includes('metro') ||
    q.includes('emission')
  ) {
    return [
      `Low-emission commute plan for ${city} (${profile.dailyCommuteKm} km/day, current mode: ${profile.commuteMode.replace('_', ' ')}):`,
      '',
      `• Direct Answer: ${profile.commuteMode === 'petrol_car' || profile.commuteMode === 'two_wheeler' ? 'Shift 2–3 workdays/week to Metro/Rail or carpooling, and keep cabin AC on recirculation when driving.' : 'Your transit/low-emission mode is already cutting neighborhood exhaust—pair it with a fitted N95 mask at busy junctions.'}`,
      `• Why: Road traffic adds both NO₂ (currently ${Math.round(report.pollutants.no2)} µg/m³) and brake/exhaust PM2.5 right at commuter breathing height.`,
      `• Direct Impact: Adopting your recommended commute & indoor shifts saves ~${impact.weeklyCo2SavedKg} kg CO₂, ~${impact.weeklyPm25ExhaustSavedG} g tailpipe PM2.5, and ~₹${impact.weeklyFuelCostSavedInr}/week.`,
    ].join('\n');
  }

  if (
    q.includes('indoor') ||
    q.includes('purifier') ||
    q.includes('budget') ||
    q.includes('plant') ||
    q.includes('cook') ||
    q.includes('incense')
  ) {
    return [
      `Top indoor air quality actions for your ${city} home (outdoor PM2.5 ${pm25} µg/m³):`,
      '',
      `1. ${profile.usesIncenseOrCoils ? 'Stop agarbatti/dhoop/mosquito coils indoors immediately—burning one in a closed winter room spikes PM2.5 above 200 µg/m³.' : 'Keep indoor combustion zero—run kitchen exhaust 2 min before cooking.'}`,
      `2. ${profile.hasHepaPurifier ? 'Run your HEPA purifier continuously in closed sleeping bedrooms on Medium/Auto.' : 'Build a low-cost MERV-13/HEPA box-fan filter (~₹2,000–3,000) for bedrooms during severe smog weeks.'}`,
      `3. Switch from dry broom sweeping to daily wet mopping so settled PM10 (${Math.round(report.pollutants.pm10)} µg/m³) is not stirred back into the air.`,
      `• Direct Impact: Your active checklist cuts daily inhaled PM2.5 by ~${impact.exposureReductionPct}% (${impact.exposureAvoidedUg} µg/day avoided ≈ ${impact.cigaretteEquivalentsAvoided} cigarettes/day).`,
    ].join('\n');
  }

  return [
    `Personalized Smog Summary for ${profile.label} in ${city}:`,
    '',
    `• Live Telemetry (${report.timestampIso}): Indian AQI ${aqi} (${report.category}), Prominent Pollutant: ${report.prominentPollutant} (PM2.5: ${pm25} µg/m³, PM10: ${Math.round(report.pollutants.pm10)} µg/m³, Wind: ${report.weather.windSpeedKmh} km/h).`,
    `• Best Window Today: ${ventilationWindow.startLabel}–${ventilationWindow.endLabel} (~${ventilationWindow.avgPm25} µg/m³ PM2.5). ${ventilationWindow.shouldOpenWindows ? 'Brief cross-ventilation allowed.' : 'Keep windows closed and filter indoors.'}`,
    `• Direct Impact of Your Plan: Following the routine & indoor hacks avoids ${impact.exposureAvoidedUg} µg/day of inhaled PM2.5 (${impact.exposureReductionPct}% reduction) and saves ${impact.weeklyCo2SavedKg} kg CO₂/week.`,
  ].join('\n');
}

