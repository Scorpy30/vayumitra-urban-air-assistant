import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { FEATURED_INDIAN_CITIES } from './domain/presets';
import * as airQualityApi from './services/airQualityApi';
import type { AirQualityReport } from './types/airQuality';

function buildReportForCity(cityIdx: number, pm25: number): AirQualityReport {
  return {
    location: FEATURED_INDIAN_CITIES[cityIdx],
    timestampIso: '2026-11-29T12:00',
    sourceLabel: 'Open-Meteo CAMS Global Air Quality & Weather',
    pollutants: {
      pm2_5: pm25,
      pm10: pm25 + 20,
      no2: 52,
      so2: 16,
      co: 950,
      o3: 44,
      dust: 2,
      usAqi: 185,
      europeanAqi: 82,
    },
    indianAqi: pm25 > 120 ? 320 : 120,
    category: pm25 > 120 ? 'Very Poor' : 'Moderate',
    prominentPollutant: 'PM2.5',
    weather: {
      temperatureC: 17,
      humidityPct: 68,
      windSpeedKmh: 5.2,
      apparentTempC: 16,
    },
    isInversionLikely: pm25 > 100,
    hourlyForecast: Array.from({ length: 24 }, (_, hour) => {
      const hh = String(hour).padStart(2, '0');
      return {
        timeIso: `2026-11-29T${hh}:00`,
        hourLabel: `${hh}:00`,
        pm2_5: hour >= 13 && hour <= 15 ? 65 : pm25,
        pm10: pm25 + 10,
        usAqi: 170,
        indianAqi: hour >= 13 && hour <= 15 ? 117 : 310,
      };
    }),
  };
}

describe('App integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders live telemetry, switches recommendation tabs, and answers advisor questions', async () => {
    vi.spyOn(airQualityApi, 'fetchLiveAirQuality').mockResolvedValue(
      buildReportForCity(0, 145),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Indian AQI: 320/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Winter Smog Inversion Alert/i)).toBeInTheDocument();

    // Switch to Indoor Air Hacks tab
    fireEvent.click(screen.getByRole('tab', { name: /Indoor Air Hacks/i }));
    expect(screen.getByText(/Run HEPA Purifier Continuously/i)).toBeInTheDocument();

    // Switch to Direct Impact & Savings tab
    fireEvent.click(screen.getByRole('tab', { name: /Direct Impact & Savings/i }));
    expect(screen.getByText(/PM2.5 Inhaled Avoided/i)).toBeInTheDocument();

    // Ask advisor a quick prompt
    fireEvent.click(screen.getByRole('button', { name: /Should I open windows right now\?/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ventilation guidance for Delhi/i)).toBeInTheDocument();
    });
  });
});

