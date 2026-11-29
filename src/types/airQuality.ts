/**
 * Core domain types for VayuMitra Urban Air Quality Assistant.
 */

export type IndianAqiCategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe';

export interface CityLocation {
  id: string;
  name: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface PollutantSnapshot {
  pm2_5: number; // µg/m³
  pm10: number; // µg/m³
  no2: number; // µg/m³
  so2: number; // µg/m³
  co: number; // µg/m³ (converted to mg/m³ internally for CPCB)
  o3: number; // µg/m³
  dust: number; // µg/m³
  usAqi: number;
  europeanAqi: number;
}

export interface WeatherSnapshot {
  temperatureC: number;
  humidityPct: number;
  windSpeedKmh: number;
  apparentTempC: number;
}

export interface HourlyAirPoint {
  timeIso: string;
  hourLabel: string;
  pm2_5: number;
  pm10: number;
  usAqi: number;
  indianAqi: number;
}

export interface AirQualityReport {
  location: CityLocation;
  timestampIso: string;
  sourceLabel: string;
  pollutants: PollutantSnapshot;
  indianAqi: number;
  category: IndianAqiCategory;
  prominentPollutant: 'PM2.5' | 'PM10' | 'NO2' | 'O3' | 'SO2' | 'CO';
  weather: WeatherSnapshot;
  isInversionLikely: boolean;
  hourlyForecast: HourlyAirPoint[];
}

export type CommuteMode =
  | 'petrol_car'
  | 'two_wheeler'
  | 'metro_train'
  | 'bus'
  | 'ev_cab'
  | 'walk_cycle'
  | 'wfh';

export type CookingFuel = 'lpg' | 'induction' | 'mixed';

export interface HouseholdProfile {
  id: string;
  label: string;
  adults: number;
  childrenUnder12: number;
  seniorsOver60: number;
  hasRespiratorySensitivity: boolean;
  commuteMode: CommuteMode;
  dailyCommuteKm: number;
  hasHepaPurifier: boolean;
  hasKitchenChimney: boolean;
  cookingFuel: CookingFuel;
  usesIncenseOrCoils: boolean;
  hasIndoorPlants: boolean;
}

export type RoutinePeriod = 'Morning' | 'Afternoon' | 'Evening';

export type RiskLevel = 'low' | 'caution' | 'high' | 'critical';

export interface RoutineRecommendation {
  period: RoutinePeriod;
  timeWindow: string;
  headline: string;
  action: string;
  whyItMatters: string;
  lowEmissionTip: string;
  riskLevel: RiskLevel;
  expectedPm25: number;
}

export interface IndoorHack {
  id: string;
  title: string;
  category: 'Ventilation' | 'Filtration' | 'Source Control' | 'Cleaning & Plants';
  priority: 'Essential' | 'High Impact' | 'Bonus';
  actionDetail: string;
  whyItWorks: string;
  estimatedIndoorPmReductionPct: number;
  budgetTag: 'Free' | 'Low Cost' | 'Appliance';
}

export interface ImpactMetrics {
  baselineDailyInhaledUg: number;
  optimizedDailyInhaledUg: number;
  exposureAvoidedUg: number;
  exposureReductionPct: number;
  cigaretteEquivalentsAvoided: number;
  weeklyCo2SavedKg: number;
  weeklyPm25ExhaustSavedG: number;
  weeklyNoxSavedG: number;
  weeklyFuelCostSavedInr: number;
  assumptions: string[];
}

export interface VentilationWindow {
  startLabel: string;
  endLabel: string;
  avgPm25: number;
  avgIndianAqi: number;
  shouldOpenWindows: boolean;
  guidance: string;
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  engine?: 'gemini' | 'local-expert';
  timestampIso: string;
}

