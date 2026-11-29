import { FEATURED_INDIAN_CITIES } from '../domain/presets';
import type { CityLocation } from '../types/airQuality';

interface QuickCityChipsProps {
  selectedCityId: string;
  onSelectCity: (city: CityLocation) => void;
}

/**
 * Renders 1-click quick selection chips for major Indian cities.
 */
export function QuickCityChips({
  selectedCityId,
  onSelectCity,
}: QuickCityChipsProps) {
  return (
    <div
      className="mt-3 flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Quick Indian cities"
    >
      <span className="mr-1 text-xs font-medium text-slate-500">Quick cities:</span>
      {FEATURED_INDIAN_CITIES.map((city) => {
        const active = selectedCityId === city.id;
        return (
          <button
            key={city.id}
            type="button"
            onClick={() => onSelectCity(city)}
            aria-pressed={active}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              active
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {city.name}
          </button>
        );
      })}
    </div>
  );
}

