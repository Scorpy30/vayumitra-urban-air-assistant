import { MapPin, Navigation, Search, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FEATURED_INDIAN_CITIES } from '../domain/presets';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { searchIndianCities } from '../services/airQualityApi';
import type { CityLocation } from '../types/airQuality';

interface CitySelectorProps {
  selectedCity: CityLocation;
  onSelectCity: (city: CityLocation) => void;
  isLoading: boolean;
}

/**
 * Accessible Indian city search with debounced geocoding, geolocation, and quick city chips.
 */
export function CitySelector({
  selectedCity,
  onSelectCity,
  isLoading,
}: CitySelectorProps) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300);
  const [results, setResults] = useState<CityLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsDropdownOpen(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    searchIndianCities(trimmed)
      .then((found) => {
        if (!cancelled) {
          setResults(found);
          setIsDropdownOpen(true);
        }
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setIsSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function handleUseMyLocation() {
    setGeoError(null);
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported by this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSelectCity({
          id: 'my-location',
          name: 'My Current Location',
          state: `${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E`,
          country: 'India',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          timezone: 'Asia/Kolkata',
        });
        setQuery('');
        setIsDropdownOpen(false);
      },
      () => {
        setGeoError('Location permission denied. Search or pick any Indian city below.');
      },
      { timeout: 8000 },
    );
  }

  return (
    <section
      aria-label="City and location selector"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div ref={containerRef} className="relative flex-1 max-w-xl">
          <label htmlFor="city-search-input" className="sr-only">
            Search any Indian city or town
          </label>
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="city-search-input"
              name="citySearch"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (results.length > 0) setIsDropdownOpen(true);
              }}
              placeholder="Search any Indian city (e.g., Kanpur, Chandigarh, Pune, Jaipur)..."
              aria-expanded={isDropdownOpen}
              aria-controls="city-search-listbox"
              aria-autocomplete="list"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
            {isSearching && (
              <Loader2
                className="absolute right-3 h-4 w-4 animate-spin text-teal-600"
                aria-label="Searching cities"
              />
            )}
          </div>

          {isDropdownOpen && (
            <ul
              id="city-search-listbox"
              role="listbox"
              aria-label="Matching Indian cities"
              className="absolute z-30 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
            >
              {results.length === 0 ? (
                <li className="px-4 py-2.5 text-sm text-slate-500">
                  No matching cities found. Try another spelling.
                </li>
              ) : (
                results.map((city) => (
                  <li key={city.id} role="option" aria-selected={city.id === selectedCity.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCity(city);
                        setQuery('');
                        setIsDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-teal-50 focus:bg-teal-50"
                    >
                      <span className="font-medium text-slate-900">
                        {city.name}
                      </span>
                      <span className="text-xs text-slate-500">
                        {city.state}, {city.country}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            Use My Location
          </button>
          <span className="inline-flex items-center gap-1 text-xs text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Active: <strong className="text-slate-900">{selectedCity.name}</strong>
          </span>
        </div>
      </div>

      {geoError && (
        <p role="status" className="mt-2 text-xs text-amber-800">
          {geoError}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick Indian cities">
        <span className="mr-1 text-xs font-medium text-slate-500">Quick cities:</span>
        {FEATURED_INDIAN_CITIES.map((city) => {
          const active = selectedCity.id === city.id;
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
    </section>
  );
}

