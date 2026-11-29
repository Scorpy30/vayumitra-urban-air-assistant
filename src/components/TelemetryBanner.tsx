import {
  AlertTriangle,
  Clock,
  Droplets,
  Info,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Wind,
} from 'lucide-react';
import { getAqiVisualMeta, getGrapStageAdvisory } from '../domain/cpcbAqi';
import type { AirQualityReport } from '../types/airQuality';

interface TelemetryBannerProps {
  report: AirQualityReport;
  isRefreshing: boolean;
  onRefresh: () => void;
}

/**
 * Displays live Indian CPCB NAQI, meteorological inversion alerts, GRAP guidance, and pollutants.
 */
export function TelemetryBanner({
  report,
  isRefreshing,
  onRefresh,
}: TelemetryBannerProps) {
  const meta = getAqiVisualMeta(report.category);
  const grapAdvisory = getGrapStageAdvisory(report.indianAqi);

  const pollutantCards = [
    { label: 'PM2.5', value: `${report.pollutants.pm2_5.toFixed(1)}`, unit: 'µg/m³' },
    { label: 'PM10', value: `${report.pollutants.pm10.toFixed(1)}`, unit: 'µg/m³' },
    { label: 'NO₂', value: `${report.pollutants.no2.toFixed(1)}`, unit: 'µg/m³' },
    { label: 'O₃', value: `${report.pollutants.o3.toFixed(1)}`, unit: 'µg/m³' },
    { label: 'SO₂', value: `${report.pollutants.so2.toFixed(1)}`, unit: 'µg/m³' },
    { label: 'CO', value: `${(report.pollutants.co / 1000).toFixed(2)}`, unit: 'mg/m³' },
  ];

  return (
    <section
      aria-label="Live air quality telemetry"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Live Air Telemetry • {report.location.name}, {report.location.state}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badgeClasses}`}
            >
              {meta.maskRequired && <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />}
              Indian AQI: {report.indianAqi} ({report.category})
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              US AQI: {report.pollutants.usAqi}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-4">
            <div>
              <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                {report.indianAqi}
              </span>
              <span className="ml-2 text-xs font-medium text-slate-500">
                CPCB NAQI • Prominent: <strong className="text-slate-800">{report.prominentPollutant}</strong>
              </span>
            </div>
          </div>

          <p className="max-w-2xl text-sm text-slate-700">{meta.healthSummary}</p>
        </div>

        <div className="flex flex-col items-start gap-2 lg:items-end">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh Live Data
          </button>

          <div className="flex flex-wrap gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
              <Thermometer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {report.weather.temperatureC}°C
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
              <Droplets className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {report.weather.humidityPct}% RH
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
              <Wind className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {report.weather.windSpeedKmh} km/h wind
            </span>
          </div>

          <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Source: {report.sourceLabel} • Observed {report.timestampIso.replace('T', ' ')}
          </p>
        </div>
      </div>

      {report.isInversionLikely && (
        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <strong>Winter Smog Inversion Alert:</strong> Low wind ({report.weather.windSpeedKmh} km/h)
            and cool temperatures ({report.weather.temperatureC}°C) are trapping fine particulates close to
            street level. Expect sharp evening &amp; early-morning PM2.5 spikes.
          </div>
        </div>
      )}

      {grapAdvisory && (
        <div
          role="note"
          className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-950"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-700" aria-hidden="true" />
          <div>
            <strong>CPCB Action Advisory:</strong> {grapAdvisory}
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {pollutantCards.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {item.label}
            </div>
            <div className="mt-0.5 text-base font-bold text-slate-900">
              {item.value}{' '}
              <span className="text-[11px] font-normal text-slate-500">{item.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

