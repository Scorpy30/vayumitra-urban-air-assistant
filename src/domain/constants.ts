/**
 * Domain constants for CPCB air quality thresholds, indoor infiltration modeling,
 * respiratory intake, and urban Indian commute emission benchmarks.
 */

/** Minimum daytime hour (inclusive) evaluated for natural cross-ventilation. */
export const VENTILATION_WINDOW_START_HOUR = 9;

/** Maximum starting hour (inclusive) for a 3-hour daytime ventilation window. */
export const VENTILATION_WINDOW_MAX_START_HOUR = 15;

/** Outdoor PM2.5 threshold (µg/m³) at or below which brief cross-ventilation is safe. */
export const SAFE_VENTILATION_PM25_THRESHOLD = 90;

/** Weighted average daily inhalation volume (m³/day) for light/moderate family activity. */
export const DAILY_BREATHING_VOLUME_M3 = 14.4;

/** Baseline indoor-to-outdoor PM2.5 infiltration factor in unsealed urban homes. */
export const UNMITIGATED_INDOOR_INFILTRATION_FACTOR = 0.72;

/** Additional indoor PM2.5 (µg/m³) from daily agarbatti, dhoop, or mosquito coils. */
export const INCENSE_COIL_PM25_LOAD = 35;

/** Additional indoor PM2.5 (µg/m³) from unvented vs vented LPG cooking. */
export const UNVENTED_LPG_PM25_LOAD = 18;
export const VENTED_COOKING_PM25_LOAD = 6;

/** Maximum combined indoor PM2.5 mitigation fraction capped for physical realism. */
export const MAX_INDOOR_MITIGATION_FRACTION = 0.78;

/** Berkeley Earth benchmark: 22 µg/m³ × 14.4 m³/day ≈ 316.8 µg/day ≈ 1 cigarette. */
export const CIGARETTE_EQUIVALENT_UG_PER_DAY = 316.8;

/** Standard workdays per week for commute impact calculations. */
export const WORK_DAYS_PER_WEEK = 5;

/** N95 mask outdoor intake transmission factor when worn vs unmasked. */
export const N95_TRANSMISSION_FACTOR_HIGH_AQI = 0.35;
export const MASK_TRANSMISSION_FACTOR_MODERATE_AQI = 0.6;

/** Minimum wind speed & temperature bounds for winter inversion alerts. */
export const INVERSION_MAX_WIND_KMH = 8;
export const INVERSION_MIN_PM25 = 60;
export const INVERSION_MAX_TEMP_C = 26;

