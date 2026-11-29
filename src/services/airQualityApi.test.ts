import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FEATURED_INDIAN_CITIES } from '../domain/presets';
import {
  clearAirQualityCaches,
  fetchLiveAirQuality,
  searchIndianCities,
} from './airQualityApi';

describe('airQualityApi', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAirQualityCaches();
  });

  it('prioritizes Indian cities and caches repeated geocoding queries', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 1,
            name: 'Delhi',
            latitude: 42.27,
            longitude: -74.91,
            country_code: 'US',
            country: 'United States',
            admin1: 'New York',
          },
          {
            id: 2,
            name: 'Delhi',
            latitude: 28.65,
            longitude: 77.23,
            country_code: 'IN',
            country: 'India',
            admin1: 'National Capital Territory of Delhi',
            timezone: 'Asia/Kolkata',
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await searchIndianCities('Delhi');
    const second = await searchIndianCities('delhi');

    expect(first).toHaveLength(1);
    expect(first[0].country).toBe('India');
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fetches live air quality + weather, computes Indian NAQI, and caches by coordinates', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('air-quality-api')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            timezone: 'Asia/Kolkata',
            current: {
              time: '2026-11-29T18:00',
              us_aqi: 220,
              european_aqi: 92,
              pm2_5: 130,
              pm10: 145,
              carbon_monoxide: 1200,
              nitrogen_dioxide: 75,
              sulphur_dioxide: 25,
              ozone: 60,
              dust: 3,
            },
            hourly: {
              time: ['2026-11-29T18:00', '2026-11-29T19:00', '2026-11-29T20:00'],
              pm2_5: [130, 140, 150],
              pm10: [145, 155, 165],
              us_aqi: [220, 225, 230],
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          current: {
            temperature_2m: 17,
            relative_humidity_2m: 76,
            wind_speed_10m: 4.2,
            apparent_temperature: 16,
          },
        }),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const report = await fetchLiveAirQuality(FEATURED_INDIAN_CITIES[0]);
    expect(report.indianAqi).toBeGreaterThan(300);
    expect(report.category).toBe('Very Poor');
    expect(report.isInversionLikely).toBe(true);
    expect(report.hourlyForecast).toHaveLength(3);

    // Second call uses TTL cache
    await fetchLiveAirQuality(FEATURED_INDIAN_CITIES[0]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

