import { z } from 'zod';
import { computeIndianAqi, detectWinterInversion } from '../domain/cpcbAqi';
import type {
  AirQualityReport,
  CityLocation,
  HourlyAirPoint,
  PollutantSnapshot,
  WeatherSnapshot,
} from '../types/airQuality';

const GeocodingResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country_code: z.string().optional(),
  country: z.string().optional(),
  admin1: z.string().optional(),
  timezone: z.string().optional(),
});

const GeocodingResponseSchema = z.object({
  results: z.array(GeocodingResultSchema).optional(),
});

const AirQualityResponseSchema = z.object({
  timezone: z.string().optional(),
  current: z.object({
    time: z.string(),
    us_aqi: z.number().nullable().optional(),
    european_aqi: z.number().nullable().optional(),
    pm10: z.number().nullable().optional(),
    pm2_5: z.number().nullable().optional(),
    carbon_monoxide: z.number().nullable().optional(),
    nitrogen_dioxide: z.number().nullable().optional(),
    sulphur_dioxide: z.number().nullable().optional(),
    ozone: z.number().nullable().optional(),
    dust: z.number().nullable().optional(),
  }),
  hourly: z.object({
    time: z.array(z.string()),
    pm2_5: z.array(z.number().nullable()),
    pm10: z.array(z.number().nullable()),
    us_aqi: z.array(z.number().nullable()),
  }),
});

const WeatherResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number().nullable().optional(),
    relative_humidity_2m: z.number().nullable().optional(),
    wind_speed_10m: z.number().nullable().optional(),
    apparent_temperature: z.number().nullable().optional(),
  }),
});

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const REPORT_CACHE_TTL_MS = 10 * 60 * 1000;
const GEO_CACHE_TTL_MS = 5 * 60 * 1000;
const reportCache = new Map<string, CacheEntry<AirQualityReport>>();
const geoCache = new Map<string, CacheEntry<CityLocation[]>>();

function nvl(value: number | null | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function formatHourLabel(timeIso: string): string {
  const match = /T(\d{2}:\d{2})/.exec(timeIso);
  return match ? match[1] : timeIso;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 9000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from upstream data provider`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Searches Indian cities/towns using Open-Meteo Geocoding API with caching.
 */
export async function searchIndianCities(rawQuery: string): Promise<CityLocation[]> {
  const query = rawQuery.trim();
  if (query.length < 2) return [];

  const cacheKey = query.toLowerCase();
  const cached = geoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query,
  )}&count=12&language=en&format=json`;
  const json = await fetchJsonWithTimeout(url);
  const parsed = GeocodingResponseSchema.parse(json);

  const allResults = parsed.results ?? [];
  const indianOnly = allResults.filter((item) => item.country_code === 'IN');
  const selected = indianOnly.length > 0 ? indianOnly : allResults;

  const mapped: CityLocation[] = selected.slice(0, 6).map((item) => ({
    id: `${item.id}`,
    name: item.name,
    state: item.admin1 ?? 'India',
    country: item.country ?? 'India',
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone ?? 'Asia/Kolkata',
  }));

  geoCache.set(cacheKey, {
    value: mapped,
    expiresAt: Date.now() + GEO_CACHE_TTL_MS,
  });

  return mapped;
}

/**
 * Fetches live real-time air quality, 48h forecast, and meteorological inversion signals.
 */
export async function fetchLiveAirQuality(
  location: CityLocation,
  bypassCache = false,
): Promise<AirQualityReport> {
  const cacheKey = `${location.latitude.toFixed(3)},${location.longitude.toFixed(3)}`;
  if (!bypassCache) {
    const cached = reportCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.value, location };
    }
  }

  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${location.latitude}&longitude=${location.longitude}&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust&hourly=pm2_5,pm10,us_aqi&forecast_days=2&timezone=auto`;
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,apparent_temperature&timezone=auto`;

  const [aqRaw, weatherRaw] = await Promise.all([
    fetchJsonWithTimeout(aqUrl),
    fetchJsonWithTimeout(weatherUrl).catch(() => null),
  ]);

  const aqData = AirQualityResponseSchema.parse(aqRaw);
  const weatherParsed = weatherRaw ? WeatherResponseSchema.safeParse(weatherRaw) : null;

  const pollutants: PollutantSnapshot = {
    pm2_5: nvl(aqData.current.pm2_5),
    pm10: nvl(aqData.current.pm10),
    no2: nvl(aqData.current.nitrogen_dioxide),
    so2: nvl(aqData.current.sulphur_dioxide),
    co: nvl(aqData.current.carbon_monoxide),
    o3: nvl(aqData.current.ozone),
    dust: nvl(aqData.current.dust),
    usAqi: Math.round(nvl(aqData.current.us_aqi)),
    europeanAqi: Math.round(nvl(aqData.current.european_aqi)),
  };

  const weather: WeatherSnapshot = {
    temperatureC: Math.round(nvl(weatherParsed?.success ? weatherParsed.data.current.temperature_2m : 18)),
    humidityPct: Math.round(nvl(weatherParsed?.success ? weatherParsed.data.current.relative_humidity_2m : 68)),
    windSpeedKmh: Math.round(nvl(weatherParsed?.success ? weatherParsed.data.current.wind_speed_10m : 6) * 10) / 10,
    apparentTempC: Math.round(nvl(weatherParsed?.success ? weatherParsed.data.current.apparent_temperature : 18)),
  };

  const { indianAqi, category, prominentPollutant } = computeIndianAqi(pollutants);

  // Align hourly forecast starting from the current local hour
  const currentHourPrefix = aqData.current.time.slice(0, 13);
  const startIdx = Math.max(
    0,
    aqData.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix)),
  );

  const hourlyForecast: HourlyAirPoint[] = [];
  for (let i = startIdx; i < Math.min(aqData.hourly.time.length, startIdx + 24); i++) {
    const pm25 = nvl(aqData.hourly.pm2_5[i], pollutants.pm2_5);
    const pm10 = nvl(aqData.hourly.pm10[i], pollutants.pm10);
    const { indianAqi: hrIndianAqi } = computeIndianAqi({
      pm2_5: pm25,
      pm10,
      no2: pollutants.no2,
      so2: pollutants.so2,
      co: pollutants.co,
      o3: pollutants.o3,
    });
    hourlyForecast.push({
      timeIso: aqData.hourly.time[i],
      hourLabel: formatHourLabel(aqData.hourly.time[i]),
      pm2_5: Math.round(pm25 * 10) / 10,
      pm10: Math.round(pm10 * 10) / 10,
      usAqi: Math.round(nvl(aqData.hourly.us_aqi[i], pollutants.usAqi)),
      indianAqi: hrIndianAqi,
    });
  }

  const report: AirQualityReport = {
    location,
    timestampIso: aqData.current.time,
    sourceLabel: 'Open-Meteo CAMS Global Air Quality & Weather',
    pollutants,
    indianAqi,
    category,
    prominentPollutant,
    weather,
    isInversionLikely: detectWinterInversion(weather, pollutants.pm2_5),
    hourlyForecast,
  };

  reportCache.set(cacheKey, {
    value: report,
    expiresAt: Date.now() + REPORT_CACHE_TTL_MS,
  });

  return report;
}

export function clearAirQualityCaches(): void {
  reportCache.clear();
  geoCache.clear();
}

