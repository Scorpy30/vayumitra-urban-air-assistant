import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_HOUSEHOLD_PRESETS } from '../domain/presets';
import {
  loadSavedCompletedHacks,
  loadSavedProfile,
  saveCompletedHacks,
  saveProfile,
} from './profileStorage';

describe('profileStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and loads a valid household profile and checked hacks', () => {
    const sample = SAMPLE_HOUSEHOLD_PRESETS[0].profile;
    saveProfile(sample);
    saveCompletedHacks(['ventilation-timing', 'hepa-placement']);

    expect(loadSavedProfile()).toEqual(sample);
    expect(loadSavedCompletedHacks()).toEqual([
      'ventilation-timing',
      'hepa-placement',
    ]);
  });

  it('safely returns null when localStorage contains malformed or invalid data', () => {
    localStorage.setItem('vayumitra_household_profile_v1', '{bad-json');
    localStorage.setItem('vayumitra_completed_hacks_v1', '12345');

    expect(loadSavedProfile()).toBeNull();
    expect(loadSavedCompletedHacks()).toBeNull();
  });
});

