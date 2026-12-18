import { DefaultAddress } from '../types';

const STORAGE_KEY = 'roadpilot_default_address';

export function getStoredDefaultAddress(): DefaultAddress | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
      return parsed as DefaultAddress;
    }
  } catch (err) {
    console.error('Failed to parse stored default address:', err);
  }
  return null;
}

export function storeDefaultAddress(addr: DefaultAddress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(addr));
  } catch (err) {
    console.error('Failed to store default address:', err);
  }
}

export function clearStoredDefaultAddress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error('Failed to remove default address:', err);
  }
}

/**
 * Reverse geocodes GPS coordinates into a human-readable street/neighborhood/city name
 * using OpenStreetMap Nominatim. Falls back gracefully if offline or rate limited.
 */
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ displayName: string; road?: string; city?: string; state?: string; postcode?: string }> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json'
      }
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const road =
      data.address?.road ||
      data.address?.pedestrian ||
      data.address?.suburb ||
      data.address?.neighbourhood ||
      '';

    const city =
      data.address?.city ||
      data.address?.town ||
      data.address?.village ||
      data.address?.county ||
      data.address?.state_district ||
      '';

    const state = data.address?.state || '';
    const postcode = data.address?.postcode || '';

    let shortName = road;
    if (city) {
      shortName = shortName ? `${shortName}, ${city}` : city;
    } else if (state) {
      shortName = shortName ? `${shortName}, ${state}` : state;
    }

    return {
      displayName: shortName || data.display_name?.split(',').slice(0, 3).join(',') || `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
      road,
      city,
      state,
      postcode
    };
  } catch (err) {
    console.warn('[Geocode] Reverse geocoding fallback to coords:', err);
    return {
      displayName: `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`
    };
  }
}

/**
 * Searches for addresses, cities, or areas using OpenStreetMap Nominatim.
 */
export async function searchAddress(
  query: string
): Promise<Array<{ displayName: string; lat: number; lng: number; road?: string; city?: string; state?: string }>> {
  if (!query || query.trim().length < 2) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      query.trim()
    )}&limit=5&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json'
      }
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = await res.json();

    return list.map((item: any) => {
      const road =
        item.address?.road ||
        item.address?.suburb ||
        item.address?.neighbourhood ||
        '';
      const city =
        item.address?.city ||
        item.address?.town ||
        item.address?.village ||
        item.address?.state ||
        '';
      const state = item.address?.state || '';

      return {
        displayName: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        road,
        city,
        state
      };
    });
  } catch (err) {
    console.warn('[Geocode] Address search failed:', err);
    return [];
  }
}
