import { useCallback, useEffect, useRef, useState } from 'react';
import { searchIndianCities } from '../services/airQualityApi';
import type { CityLocation } from '../types/airQuality';
import { useDebouncedValue } from './useDebouncedValue';

/**
 * Manages debounced Indian city search, dropdown visibility, outside-click dismissal, and geolocation.
 */
export function useCitySearch(onSelectCity: (city: CityLocation) => void) {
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
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const chooseCity = useCallback(
    (city: CityLocation) => {
      onSelectCity(city);
      setQuery('');
      setIsDropdownOpen(false);
    },
    [onSelectCity],
  );

  const requestCurrentLocation = useCallback(() => {
    setGeoError(null);
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported by this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        chooseCity({
          id: 'my-location',
          name: 'My Current Location',
          state: `${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E`,
          country: 'India',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          timezone: 'Asia/Kolkata',
        });
      },
      () => {
        setGeoError('Location permission denied. Search or pick any Indian city below.');
      },
      { timeout: 8000 },
    );
  }, [chooseCity]);

  return {
    query,
    setQuery,
    results,
    isSearching,
    isDropdownOpen,
    setIsDropdownOpen,
    geoError,
    containerRef,
    chooseCity,
    requestCurrentLocation,
  };
}

