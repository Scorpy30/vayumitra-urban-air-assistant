import { SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import {
  loadSavedCompletedHacks,
  loadSavedProfile,
  saveCompletedHacks,
  saveProfile,
} from '../services/profileStorage';
import type { HouseholdProfile } from '../types/airQuality';

export const DEFAULT_COMPLETED_HACKS = [
  'ventilation-timing',
  'hepa-placement',
  'stop-indoor-smoke',
];

export interface HouseholdSliceState {
  profile: HouseholdProfile;
  completedHackIds: string[];
}

export type HouseholdAction =
  | { type: 'household/setProfile'; profile: HouseholdProfile }
  | {
      type: 'household/applyPreset';
      profile: HouseholdProfile;
      defaultHacks: string[];
    }
  | { type: 'household/toggleHack'; hackId: string };

export function createInitialHouseholdState(): HouseholdSliceState {
  return {
    profile: loadSavedProfile() ?? SAMPLE_HOUSEHOLD_PRESETS[0].profile,
    completedHackIds: loadSavedCompletedHacks() ?? DEFAULT_COMPLETED_HACKS,
  };
}

/**
 * Pure reducer managing household vulnerability profile and adopted indoor air hacks.
 */
export function householdReducer(
  state: HouseholdSliceState,
  action: HouseholdAction,
): HouseholdSliceState {
  switch (action.type) {
    case 'household/setProfile':
      saveProfile(action.profile);
      return { ...state, profile: action.profile };
    case 'household/applyPreset':
      saveProfile(action.profile);
      saveCompletedHacks(action.defaultHacks);
      return {
        profile: action.profile,
        completedHackIds: action.defaultHacks,
      };
    case 'household/toggleHack': {
      const nextHacks = state.completedHackIds.includes(action.hackId)
        ? state.completedHackIds.filter((id) => id !== action.hackId)
        : [...state.completedHackIds, action.hackId];
      saveCompletedHacks(nextHacks);
      return { ...state, completedHackIds: nextHacks };
    }
    default:
      return state;
  }
}

