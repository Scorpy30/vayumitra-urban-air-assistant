import { z } from 'zod';
import type { HouseholdProfile } from '../types/airQuality';

const PROFILE_STORAGE_KEY = 'vayumitra_household_profile_v1';
const HACKS_STORAGE_KEY = 'vayumitra_completed_hacks_v1';

const HouseholdProfileSchema = z.object({
  id: z.string(),
  label: z.string(),
  adults: z.number().int().min(1).max(10),
  childrenUnder12: z.number().int().min(0).max(8),
  seniorsOver60: z.number().int().min(0).max(8),
  hasRespiratorySensitivity: z.boolean(),
  commuteMode: z.enum([
    'petrol_car',
    'two_wheeler',
    'metro_train',
    'bus',
    'ev_cab',
    'walk_cycle',
    'wfh',
  ]),
  dailyCommuteKm: z.number().min(0).max(80),
  hasHepaPurifier: z.boolean(),
  hasKitchenChimney: z.boolean(),
  cookingFuel: z.enum(['lpg', 'induction', 'mixed']),
  usesIncenseOrCoils: z.boolean(),
  hasIndoorPlants: z.boolean(),
});

const CompletedHacksSchema = z.array(z.string().min(1)).max(20);

/**
 * Safely loads a previously saved household profile from localStorage using Zod validation.
 */
export function loadSavedProfile(): HouseholdProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = HouseholdProfileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Persists the user's household profile locally (no PII or credentials stored).
 */
export function saveProfile(profile: HouseholdProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

/**
 * Safely loads previously checked indoor hack IDs from localStorage.
 */
export function loadSavedCompletedHacks(): string[] | null {
  try {
    const raw = localStorage.getItem(HACKS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = CompletedHacksSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Persists checked indoor hack IDs locally.
 */
export function saveCompletedHacks(hackIds: string[]): void {
  try {
    localStorage.setItem(HACKS_STORAGE_KEY, JSON.stringify(hackIds));
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

