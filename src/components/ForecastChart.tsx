import { Clock, ShieldCheck, ShieldOff } from 'lucide-react';
import { getAqiVisualMeta, getIndianAqiCategory } from '../domain/cpcbAqi';
import type { HourlyAirPoint, VentilationWindow } from '../types/airQuality';

interface ForecastChartProps {
  hourly: HourlyAirPoint[];
  ventilationWindow: VentilationWindow;
}

export function ForecastChart({
  hourly,
  ventilationWindow,
}: ForecastChartProps) {
  const points = hourly.slice(0, 24);
  if (points.length === 0) return null;

  const maxPm = Math.max(100, ...points.map((p) => p.pm2_5));

  return (
    <section
      aria-label="24-hour smog forecast and ventilation window"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            24-Hour PM2.5 Trend &amp; Clean-Air Window
          </h2>
          <p className="text-xs text-slate-600">
            Live hourly forecast showing when winter smog dips during daytime thermal mixing.
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
            ventilationWindow.shouldOpenWindows
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {ventilationWindow.shouldOpenWindows ? (
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ShieldOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {ventilationWindow.shouldOpenWindows
              ? `Open Windows: ${ventilationWindow.startLabel}–${ventilationWindow.endLabel}`
              : `Keep Sealed (Best slot: ${ventilationWindow.startLabel}–${ventilationWindow.endLabel})`}
          </span>
        </div>
      </div>

      <div
        className="mt-4 flex items-end gap-1.5 overflow-x-auto pb-1"
        role="img"
        aria-label={`24 hour PM2.5 bar chart ranging from ${Math.round(
          Math.min(...points.map((p) => p.pm2_5)),
        )} to ${Math.round(maxPm)} micrograms per cubic meter`}
      >
        {points.map((pt, index) => {
          const heightPct = Math.max(10, Math.round((pt.pm2_5 / maxPm) * 100));
          const category = getIndianAqiCategory(pt.indianAqi);
          const color = getAqiVisualMeta(category).barColor;
          const inBestWindow =
            pt.hourLabel >= ventilationWindow.startLabel &&
            pt.hourLabel <= ventilationWindow.endLabel;

          return (
            <div
              key={pt.timeIso}
              title={`${pt.hourLabel}: PM2.5 ${pt.pm2_5} µg/m³ (Indian AQI ${pt.indianAqi} - ${category})`}
              className="flex min-w-[18px] flex-1 flex-col items-center gap-1"
            >
              <span className="h-3.5 text-[10px] font-medium text-slate-600">
                {index % 3 === 0 ? Math.round(pt.pm2_5) : ''}
              </span>
              <div className="flex h-24 w-full items-end">
                <div
                  className={`w-full rounded-t-md transition-all ${
                    inBestWindow ? 'ring-2 ring-teal-700 ring-offset-1' : ''
                  }`}
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
              <span className="text-[10px] text-slate-500">
                {index % 3 === 0 ? pt.hourLabel.slice(0, 2) : ''}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        <span>{ventilationWindow.guidance}</span>
      </p>
    </section>
  );
}

