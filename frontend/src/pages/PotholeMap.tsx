import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  AlertTriangle,
  Layers,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Compass,
  Crosshair,
  Globe,
  Locate,
  LocateFixed,
  Maximize2,
  Minimize2,
  Home,
  Search,
  Loader2,
  Trash2,
  Sparkles
} from 'lucide-react';
import { useDemoTelemetry } from '../context/DemoTelemetryContext';
import { MappedHazard, DefaultAddress } from '../types';
import { BorderBeam } from '../components/ui/BorderBeam';
import { reverseGeocode, searchAddress, getStoredDefaultAddress } from '../utils/location';

type MapTileLayer = 'STREETS' | 'SATELLITE' | 'DARK';

const TILE_PROVIDERS: Record<MapTileLayer, { url: string; attribution: string; maxZoom: number }> = {
  STREETS: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    maxZoom: 20
  },
  SATELLITE: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, Maxar',
    maxZoom: 19
  },
  DARK: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; CARTO',
    maxZoom: 20
  }
};

const ZOOM_PRESETS = [
  { label: 'City', level: 12 },
  { label: 'Area', level: 15 },
  { label: 'Street', level: 17 },
  { label: 'Close', level: 19 }
];

export const PotholeMap: React.FC = () => {
  const { mappedHazards, currentGps, mode, setMode, defaultAddress, setDefaultAddress } = useDemoTelemetry();
  const [selectedHazard, setSelectedHazard] = useState<MappedHazard | null>(null);
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [tileLayer, setTileLayer] = useState<MapTileLayer>('STREETS');
  const [followVehicle, setFollowVehicle] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(15);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // User Geolocation State
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locError, setLocError] = useState<string | null>(null);

  // Default Address & Search Modal State
  const [showAddressModal, setShowAddressModal] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<
    Array<{ displayName: string; lat: number; lng: number; road?: string; city?: string; state?: string }>
  >([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isSettingGpsAddress, setIsSettingGpsAddress] = useState<boolean>(false);
  const [showManualCoords, setShowManualCoords] = useState<boolean>(false);
  const [manualLat, setManualLat] = useState<string>('');
  const [manualLng, setManualLng] = useState<string>('');
  const [manualName, setManualName] = useState<string>('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const hazardsLayerRef = useRef<L.LayerGroup | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userAccuracyCircleRef = useRef<L.Circle | null>(null);
  const homeMarkerRef = useRef<L.Marker | null>(null);

  const filtered = mappedHazards.filter((h) => {
    if (filterClass === 'ALL') return true;
    return h.anomalyClass.toUpperCase() === filterClass;
  });

  const totalPotholes = mappedHazards.filter((h) => h.anomalyClass === 'Pothole').length;
  const totalBreakers = mappedHazards.filter((h) => h.anomalyClass === 'Speed Breaker').length;

  // 1. Initialize Real Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Check user default address first
    const stored = getStoredDefaultAddress();
    let initialLat = 12.9716;
    let initialLng = 77.5946;
    let initialZoom = 15;

    if (stored) {
      initialLat = stored.lat;
      initialLng = stored.lng;
      initialZoom = 16;
    } else if (currentGps.lat && currentGps.lng) {
      initialLat = currentGps.lat;
      initialLng = currentGps.lng;
    } else if (mappedHazards.length > 0 && mappedHazards[0].centerLat && mappedHazards[0].centerLng) {
      initialLat = mappedHazards[0].centerLat;
      initialLng = mappedHazards[0].centerLng;
    }

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
      minZoom: 3,
      maxZoom: 20,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true
    });

    const currentTile = TILE_PROVIDERS[tileLayer];
    const initialLayer = L.tileLayer(currentTile.url, {
      attribution: currentTile.attribution,
      maxZoom: currentTile.maxZoom
    }).addTo(map);

    tileLayerRef.current = initialLayer;

    // LayerGroup for hazards
    const hazardsLayer = L.layerGroup().addTo(map);
    hazardsLayerRef.current = hazardsLayer;

    map.on('zoomend', () => {
      setCurrentZoom(map.getZoom());
    });

    mapInstanceRef.current = map;

    // Automatically prompt for user location on first mount
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          setUserLocation({ lat: latitude, lng: longitude, accuracy });

          const existingDefault = getStoredDefaultAddress();
          if (!existingDefault) {
            // Automatically make this user location the default address!
            const geo = await reverseGeocode(latitude, longitude);
            const newDefault: DefaultAddress = {
              lat: latitude,
              lng: longitude,
              displayName: geo.displayName,
              road: geo.road,
              city: geo.city,
              state: geo.state,
              postcode: geo.postcode,
              source: 'GPS',
              savedAt: Date.now()
            };
            setDefaultAddress(newDefault);
            map.flyTo([latitude, longitude], 16, { animate: true, duration: 1.2 });
          } else {
            // Already has default, fly to default or vehicle
            if (!currentGps.lat) {
              map.flyTo([existingDefault.lat, existingDefault.lng], 16, { animate: true, duration: 1.2 });
            }
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      hazardsLayerRef.current = null;
      vehicleMarkerRef.current = null;
      userMarkerRef.current = null;
      userAccuracyCircleRef.current = null;
      homeMarkerRef.current = null;
    };
  }, []);

  // 2. Responsive Invalidation: Handle Dynamic Container Resize & Orientation
  useEffect(() => {
    if (!mapContainerRef.current || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });

    resizeObserver.observe(mapContainerRef.current);

    const handleWindowResize = () => {
      map.invalidateSize();
    };

    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('orientationchange', handleWindowResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('orientationchange', handleWindowResize);
    };
  }, []);

  // 3. Smooth Layout Invalidation on Drawer Open / Fullscreen Toggle
  useEffect(() => {
    if (mapInstanceRef.current) {
      const timer = setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [selectedHazard, isFullscreen]);

  // 4. Switch Tile Provider (Streets vs Satellite vs Dark)
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const provider = TILE_PROVIDERS[tileLayer];
    const newLayer = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom
    }).addTo(map);

    tileLayerRef.current = newLayer;
  }, [tileLayer]);

  // 5. User Location Functionality (Locate Me)
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    setLocError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude, accuracy } = pos.coords;
        setUserLocation({ lat: latitude, lng: longitude, accuracy });

        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 17, { animate: true, duration: 1.5 });
          setFollowVehicle(false);
        }
      },
      () => {
        setIsLocating(false);
        setLocError('Location permission denied. Please allow location access in your browser settings.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
    );
  };

  // 6. Render User Location Pin & Accuracy Circle
  useEffect(() => {
    if (!mapInstanceRef.current || !userLocation) return;
    const map = mapInstanceRef.current;
    const { lat, lng, accuracy } = userLocation;

    const userPinHtml = `
      <div style="display: flex; flex-direction: column; align-items: center; cursor: pointer;">
        <div style="
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: #06b6d4;
          color: white;
          border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(6,182,212,0.4), 0 4px 12px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          animation: pulse 1.8s infinite;
        ">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
        </div>
        <span style="
          margin-top: 3px;
          padding: 1px 5px;
          border-radius: 5px;
          font-size: 9px;
          font-weight: 800;
          background: #0891b2;
          color: white;
          border: 1px solid rgba(255,255,255,0.3);
          box-shadow: 0 2px 4px rgba(0,0,0,0.25);
          white-space: nowrap;
        ">
          YOU
        </span>
      </div>
    `;

    const userIcon = L.divIcon({
      className: 'custom-user-marker',
      html: userPinHtml,
      iconSize: [36, 46],
      iconAnchor: [18, 23]
    });

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 900 }).addTo(map);
      userMarkerRef.current.bindPopup(`
        <div style="font-size: 12px; font-family: inherit;">
          <strong style="color: #0891b2; font-size: 13px;">Your Current Location</strong><br/>
          <strong>Lat/Lng:</strong> ${lat.toFixed(5)}°, ${lng.toFixed(5)}°<br/>
          <strong>Accuracy:</strong> &plusmn;${Math.round(accuracy)}m
        </div>
      `);
    } else {
      userMarkerRef.current.setLatLng([lat, lng]);
    }

    if (!userAccuracyCircleRef.current) {
      userAccuracyCircleRef.current = L.circle([lat, lng], {
        radius: Math.min(accuracy, 250),
        color: '#06b6d4',
        fillColor: '#06b6d4',
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '4, 4'
      }).addTo(map);
    } else {
      userAccuracyCircleRef.current.setLatLng([lat, lng]);
      userAccuracyCircleRef.current.setRadius(Math.min(accuracy, 250));
    }
  }, [userLocation]);

  // 6b. Render Default Address / Home Base Marker
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (!defaultAddress) {
      if (homeMarkerRef.current) {
        map.removeLayer(homeMarkerRef.current);
        homeMarkerRef.current = null;
      }
      return;
    }

    const homePinHtml = `
      <div style="display: flex; flex-direction: column; align-items: center; cursor: pointer;">
        <div style="
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #0284c7;
          color: white;
          border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(2,132,199,0.35), 0 4px 12px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
        </div>
        <span style="
          margin-top: 3px;
          padding: 1.5px 6px;
          border-radius: 5px;
          font-size: 9px;
          font-weight: 800;
          background: #0369a1;
          color: white;
          border: 1px solid rgba(255,255,255,0.3);
          box-shadow: 0 2px 4px rgba(0,0,0,0.25);
          white-space: nowrap;
        ">
          DEFAULT ADDRESS
        </span>
      </div>
    `;

    const homeIcon = L.divIcon({
      className: 'custom-home-marker',
      html: homePinHtml,
      iconSize: [42, 52],
      iconAnchor: [21, 26]
    });

    if (!homeMarkerRef.current) {
      homeMarkerRef.current = L.marker([defaultAddress.lat, defaultAddress.lng], { icon: homeIcon, zIndexOffset: 950 }).addTo(map);
      homeMarkerRef.current.bindPopup(`
        <div style="font-size: 12px; font-family: inherit;">
          <strong style="color: #0284c7; font-size: 13px;">🏠 My Default Address</strong><br/>
          <span style="font-weight: 600;">${defaultAddress.displayName}</span><br/>
          <strong>Coordinates:</strong> ${defaultAddress.lat.toFixed(5)}°, ${defaultAddress.lng.toFixed(5)}°
        </div>
      `);
    } else {
      homeMarkerRef.current.setLatLng([defaultAddress.lat, defaultAddress.lng]);
    }
  }, [defaultAddress]);

  // 7. Render Real Geolocated Hazard Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !hazardsLayerRef.current) return;
    const hazardsLayer = hazardsLayerRef.current;
    hazardsLayer.clearLayers();

    filtered.forEach((hazard) => {
      if (!hazard.centerLat || !hazard.centerLng) return;

      const isPothole = hazard.anomalyClass === 'Pothole';
      const isBreaker = hazard.anomalyClass === 'Speed Breaker';
      const isSelected = selectedHazard?.hazardId === hazard.hazardId;

      const bgColor = isPothole ? '#ef4444' : isBreaker ? '#f59e0b' : '#8b5cf6';
      const borderColor = isSelected ? '#ffffff' : 'rgba(255,255,255,0.7)';
      const scale = isSelected ? 1.25 : 1.0;

      const iconHtml = `
        <div style="
          transform: scale(${scale});
          transform-origin: bottom center;
          transition: transform 0.2s ease;
          display: flex;
          flex-direction: column;
          align-items: center;
          cursor: pointer;
        ">
          <div style="
            width: 30px;
            height: 30px;
            border-radius: 50% 50% 50% 0;
            background: ${bgColor};
            transform: rotate(-45deg);
            border: 2px solid ${borderColor};
            box-shadow: 0 4px 10px rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <span style="
              transform: rotate(45deg);
              color: white;
              font-size: 11px;
              font-weight: bold;
              font-family: monospace;
            ">
              ${isPothole ? '!' : isBreaker ? '▲' : '≈'}
            </span>
          </div>
          <span style="
            margin-top: 2px;
            padding: 1px 4px;
            border-radius: 4px;
            font-size: 9px;
            font-weight: 700;
            background: rgba(15, 23, 42, 0.85);
            color: #ffffff;
            border: 1px solid rgba(255,255,255,0.2);
            white-space: nowrap;
          ">
            ${isPothole ? 'Pothole' : isBreaker ? 'Breaker' : 'Rough'} (${hazard.observationCount})
          </span>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-hazard-marker',
        html: iconHtml,
        iconSize: [34, 46],
        iconAnchor: [17, 46]
      });

      const marker = L.marker([hazard.centerLat, hazard.centerLng], { icon: customIcon });

      marker.on('click', () => {
        setSelectedHazard(hazard);
        mapInstanceRef.current?.setView([hazard.centerLat, hazard.centerLng], 18, { animate: true });
      });

      marker.addTo(hazardsLayer);
    });
  }, [filtered, selectedHazard]);

  // 8. Render Real Live Vehicle Marker
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    if (!currentGps.lat || !currentGps.lng) {
      if (vehicleMarkerRef.current) {
        map.removeLayer(vehicleMarkerRef.current);
        vehicleMarkerRef.current = null;
      }
      return;
    }

    const { lat, lng, headingDeg, speedKmh } = currentGps;
    const rotation = headingDeg ?? 0;

    const vehicleIconHtml = `
      <div style="display: flex; flex-direction: column; align-items: center;">
        <div style="
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #10b981;
          color: white;
          border: 3px solid white;
          box-shadow: 0 0 0 4px rgba(16,185,129,0.35), 0 4px 12px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          transform: rotate(${rotation}deg);
          transition: transform 0.3s ease;
        ">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 19 21 12 17 5 21 12 2"/>
          </svg>
        </div>
        <span style="
          margin-top: 3px;
          padding: 1px 5px;
          border-radius: 5px;
          font-size: 9px;
          font-weight: 800;
          background: #0f172a;
          color: #34d399;
          border: 1px solid rgba(52,211,153,0.4);
          box-shadow: 0 2px 4px rgba(0,0,0,0.25);
          white-space: nowrap;
        ">
          RC CAR ${speedKmh ? `· ${speedKmh.toFixed(1)} km/h` : ''}
        </span>
      </div>
    `;

    const vehicleIcon = L.divIcon({
      className: 'custom-vehicle-marker',
      html: vehicleIconHtml,
      iconSize: [36, 48],
      iconAnchor: [18, 24]
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker([lat, lng], { icon: vehicleIcon, zIndexOffset: 1000 }).addTo(map);
    } else {
      vehicleMarkerRef.current.setLatLng([lat, lng]);
      vehicleMarkerRef.current.setIcon(vehicleIcon);
    }

    if (followVehicle) {
      map.setView([lat, lng], map.getZoom(), { animate: true });
    }
  }, [currentGps, followVehicle]);

  // Center on Vehicle
  const handleCenterVehicle = () => {
    if (!mapInstanceRef.current || !currentGps.lat || !currentGps.lng) return;
    mapInstanceRef.current.setView([currentGps.lat, currentGps.lng], 18, { animate: true });
    setFollowVehicle(true);
  };

  // Center on Default Address
  const handleFlyToDefaultAddress = () => {
    if (defaultAddress && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([defaultAddress.lat, defaultAddress.lng], 17, { animate: true, duration: 1.2 });
      setFollowVehicle(false);
    } else {
      setShowAddressModal(true);
    }
  };

  // Set Current GPS as Default Address
  const handleSetCurrentGpsAsDefault = async () => {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by your browser.');
      return;
    }

    setIsSettingGpsAddress(true);
    setLocError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setUserLocation({ lat: latitude, lng: longitude, accuracy });

        const geo = await reverseGeocode(latitude, longitude);
        const newDefault: DefaultAddress = {
          lat: latitude,
          lng: longitude,
          displayName: geo.displayName,
          road: geo.road,
          city: geo.city,
          state: geo.state,
          postcode: geo.postcode,
          source: 'GPS',
          savedAt: Date.now()
        };

        setDefaultAddress(newDefault);
        setIsSettingGpsAddress(false);
        setShowAddressModal(false);

        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 17, { animate: true, duration: 1.2 });
          setFollowVehicle(false);
        }
      },
      () => {
        setIsSettingGpsAddress(false);
        setLocError('Could not retrieve GPS coordinates. Please allow location permissions in your browser.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Search Address handler
  const handleSearchAddress = async (q: string) => {
    setSearchQuery(q);
    if (!q || q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    const results = await searchAddress(q);
    setSearchResults(results);
    setIsSearching(false);
  };

  // Select Searched Address
  const handleSelectSearchedAddress = (item: {
    displayName: string;
    lat: number;
    lng: number;
    road?: string;
    city?: string;
    state?: string;
  }) => {
    const newDefault: DefaultAddress = {
      lat: item.lat,
      lng: item.lng,
      displayName: item.displayName,
      road: item.road,
      city: item.city,
      state: item.state,
      source: 'MANUAL_SEARCH',
      savedAt: Date.now()
    };

    setDefaultAddress(newDefault);
    setShowAddressModal(false);
    setSearchQuery('');
    setSearchResults([]);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([item.lat, item.lng], 17, { animate: true, duration: 1.2 });
      setFollowVehicle(false);
    }
  };

  // Manual Coordinates Save
  const handleManualCoordsSave = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setLocError('Invalid coordinates. Latitude must be between -90 and 90, Longitude between -180 and 180.');
      return;
    }

    const newDefault: DefaultAddress = {
      lat,
      lng,
      displayName: manualName.trim() || `${lat.toFixed(5)}°, ${lng.toFixed(5)}°`,
      source: 'MANUAL_SEARCH',
      savedAt: Date.now()
    };

    setDefaultAddress(newDefault);
    setShowAddressModal(false);
    setShowManualCoords(false);
    setManualLat('');
    setManualLng('');
    setManualName('');

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 17, { animate: true, duration: 1.2 });
      setFollowVehicle(false);
    }
  };

  // Fit All Bounds
  const handleFitBounds = () => {
    if (!mapInstanceRef.current) return;
    const points: [number, number][] = [];

    filtered.forEach((h) => {
      if (h.centerLat && h.centerLng) points.push([h.centerLat, h.centerLng]);
    });

    if (currentGps.lat && currentGps.lng) {
      points.push([currentGps.lat, currentGps.lng]);
    }

    if (defaultAddress) {
      points.push([defaultAddress.lat, defaultAddress.lng]);
    } else if (userLocation) {
      points.push([userLocation.lat, userLocation.lng]);
    }

    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 18 });
      setFollowVehicle(false);
    }
  };

  // Zoom to preset level
  const handleZoomPreset = (level: number) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setZoom(level);
  };

  return (
    <div
      className={`flex flex-col w-full gap-3 sm:gap-4 max-w-7xl mx-auto transition-all duration-300 ${
        isFullscreen
          ? 'fixed inset-0 z-[2000] bg-surface p-2 sm:p-4 max-w-none h-screen'
          : 'h-[calc(100dvh-115px)] sm:h-[calc(100vh-140px)] min-h-[500px]'
      }`}
    >
      {/* 1. Responsive Header & Filter Controls */}
      <div className="flex flex-col gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-2xl font-bold font-headline text-on-surface tracking-tight">
              Pothole &amp; Hazard Map
            </h1>
            <button
              onClick={() => setMode(mode === 'DEMO' ? 'LIVE' : 'DEMO')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-label font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                mode === 'LIVE'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25'
                  : 'bg-primary-fixed text-on-primary-fixed border-transparent'
              }`}
              title="Click to toggle between Demo and Live ESP32 Hardware map"
            >
              {mode === 'LIVE' ? '⚡ Live' : '🧪 Demo'}
            </button>
            <span className="hidden xs:inline-flex px-2 py-0.5 rounded-full text-[10px] font-label font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 whitespace-nowrap items-center gap-1">
              <Globe size={11} /> Real GPS
            </span>
          </div>

          {/* Quick Action Buttons (Set Address, Locate Me & Layer Selector) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* DEFAULT ADDRESS BUTTON */}
            <button
              onClick={() => setShowAddressModal(true)}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer border shrink-0 bg-surface-container-lowest hover:border-primary/50 border-outline-variant/30 text-on-surface"
              title="Click to view or set your default home/work address for the map"
            >
              <Home size={14} className="text-primary" />
              <span className="hidden xs:inline max-w-[120px] sm:max-w-[180px] truncate">
                {defaultAddress
                  ? defaultAddress.road || defaultAddress.city || defaultAddress.displayName.split(',')[0]
                  : 'Set My Address'}
              </span>
            </button>

            {/* LOCATE ME BUTTON */}
            <button
              onClick={handleLocateMe}
              disabled={isLocating}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer border shrink-0 ${
                userLocation
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/40 hover:bg-cyan-500/25'
                  : 'bg-primary text-white hover:bg-primary/90 border-transparent'
              }`}
              title="Detect and fly to your exact physical location"
            >
              {userLocation ? <LocateFixed size={14} /> : <Locate size={14} className={isLocating ? 'animate-spin' : ''} />}
              <span className="hidden xs:inline">{isLocating ? 'Locating...' : userLocation ? 'My Location' : 'Locate Me'}</span>
            </button>

            {/* Layer Selector */}
            <div className="flex items-center bg-surface-container-lowest p-0.5 rounded-lg border border-outline-variant/30 shadow-xs shrink-0">
              <button
                onClick={() => setTileLayer('STREETS')}
                className={`px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors ${
                  tileLayer === 'STREETS' ? 'bg-primary text-white' : 'text-outline hover:text-on-surface'
                }`}
              >
                Streets
              </button>
              <button
                onClick={() => setTileLayer('SATELLITE')}
                className={`px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors ${
                  tileLayer === 'SATELLITE' ? 'bg-primary text-white' : 'text-outline hover:text-on-surface'
                }`}
              >
                Satellite
              </button>
              <button
                onClick={() => setTileLayer('DARK')}
                className={`px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors ${
                  tileLayer === 'DARK' ? 'bg-primary text-white' : 'text-outline hover:text-on-surface'
                }`}
              >
                Dark
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Filter Chips for Category Filtering */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {['ALL', 'POTHOLE', 'SPEED BREAKER', 'ROUGH ROAD'].map((cls) => (
            <button
              key={cls}
              onClick={() => setFilterClass(cls)}
              className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all shrink-0 ${
                filterClass === cls
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container border border-outline-variant/30'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {locError && (
        <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs flex items-center justify-between shrink-0">
          <span className="truncate">{locError}</span>
          <button onClick={() => setLocError(null)} className="font-bold underline text-xs ml-2 shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Responsive Metrics Ribbon (Adapts to Address, GPS, and Stats) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 shrink-0">
        <div className="bg-surface-container-lowest p-2.5 sm:p-3 rounded-xl border border-outline-variant/20 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase">Active Corridors</span>
            <div className="text-base sm:text-lg font-headline font-bold text-on-surface">
              {mode === 'LIVE' ? (mappedHazards.length > 0 ? '1 Live' : '0 Corridors') : '3 Corridors'}
            </div>
          </div>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-surface-container text-secondary flex items-center justify-center shrink-0">
            <Compass size={16} />
          </div>
        </div>

        <div className="bg-surface-container-lowest p-2.5 sm:p-3 rounded-xl border border-outline-variant/20 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase">Potholes Mapped</span>
            <div className="text-base sm:text-lg font-headline font-bold text-error">{totalPotholes} Clusters</div>
          </div>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-error-container/40 text-error flex items-center justify-center shrink-0">
            <AlertTriangle size={16} />
          </div>
        </div>

        <div className="bg-surface-container-lowest p-2.5 sm:p-3 rounded-xl border border-outline-variant/20 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase">Speed Breakers</span>
            <div className="text-base sm:text-lg font-headline font-bold text-amber-600">{totalBreakers} Units</div>
          </div>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <MapPin size={16} />
          </div>
        </div>

        <div
          onClick={() => setShowAddressModal(true)}
          className="bg-surface-container-lowest p-2.5 sm:p-3 rounded-xl border border-outline-variant/20 hover:border-primary/40 shadow-xs flex items-center justify-between cursor-pointer transition-colors"
          title="Click to view or change your default address"
        >
          <div className="min-w-0 pr-1">
            <span className="text-[9px] sm:text-[10px] font-label font-bold text-outline uppercase truncate block">
              {defaultAddress ? 'Default Address' : userLocation ? 'Your Location' : 'Vehicle GPS'}
            </span>
            <div className="text-xs sm:text-sm font-headline font-bold text-primary truncate mt-0.5">
              {defaultAddress
                ? defaultAddress.road || defaultAddress.city || defaultAddress.displayName.split(',')[0]
                : userLocation
                ? `${userLocation.lat.toFixed(3)}°, ${userLocation.lng.toFixed(3)}°`
                : currentGps.lat && currentGps.lng
                ? `${currentGps.lat.toFixed(3)}°, ${currentGps.lng.toFixed(3)}°`
                : '12.971°, 77.594°'}
            </div>
          </div>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Home size={16} />
          </div>
        </div>
      </div>

      {/* 3. Main Responsive Real Map Container */}
      <div className="relative flex-1 bg-surface-container-lowest rounded-2xl shadow-sm border border-outline-variant/20 overflow-hidden flex flex-col sm:flex-row min-h-[350px]">
        {/* Real Leaflet Map Viewport */}
        <div className="relative flex-1 w-full h-full z-0">
          <div ref={mapContainerRef} className="w-full h-full min-h-[350px]" />

          {/* Floating Map Zoom & Action Controls */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-[500] flex flex-col gap-1.5 bg-surface-container-lowest/95 backdrop-blur-md rounded-xl border border-outline-variant/30 shadow-md p-1 sm:p-1.5">
            {/* Zoom In */}
            <button
              onClick={() => mapInstanceRef.current?.zoomIn()}
              title="Zoom In"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <ZoomIn size={16} />
            </button>

            {/* Current Zoom Indicator */}
            <div
              className="w-8 h-5 sm:h-6 flex items-center justify-center text-[10px] font-mono font-bold text-primary bg-primary/10 rounded"
              title={`Current Zoom: ${currentZoom}x`}
            >
              {currentZoom}x
            </div>

            {/* Zoom Out */}
            <button
              onClick={() => mapInstanceRef.current?.zoomOut()}
              title="Zoom Out"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <ZoomOut size={16} />
            </button>

            <div className="h-px bg-outline-variant/30 my-0.5" />

            {/* Fly to Default Address */}
            <button
              onClick={handleFlyToDefaultAddress}
              title={defaultAddress ? `Fly to Default Address (${defaultAddress.displayName})` : 'Set Default Address'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                defaultAddress ? 'text-sky-600 hover:bg-sky-500/20' : 'text-outline hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              <Home size={16} />
            </button>

            {/* Locate User Button on Map */}
            <button
              onClick={handleLocateMe}
              title="Fly to My Current Location"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                userLocation
                  ? 'bg-cyan-500 text-white shadow-xs'
                  : 'text-cyan-600 hover:bg-cyan-500/20'
              }`}
            >
              <Locate size={16} className={isLocating ? 'animate-spin' : ''} />
            </button>

            {/* Center on Vehicle */}
            <button
              onClick={handleCenterVehicle}
              title={currentGps.lat ? 'Center on Vehicle (ESP32)' : 'Vehicle GPS Awaiting Fix'}
              disabled={!currentGps.lat}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                currentGps.lat
                  ? followVehicle
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-primary hover:bg-primary-fixed/20'
                  : 'text-outline-variant opacity-40 cursor-not-allowed'
              }`}
            >
              <Crosshair size={16} />
            </button>

            {/* Fit All */}
            <button
              onClick={handleFitBounds}
              title="Fit All Hazards & Points in View"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <RotateCcw size={15} />
            </button>

            {/* Fullscreen Map Toggle */}
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>

          {/* Quick Zoom Presets Bar at Bottom Center */}
          <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-1 bg-surface-container-lowest/90 backdrop-blur-md rounded-xl border border-outline-variant/30 shadow-md p-1 max-w-[90vw]">
            <span className="hidden xs:inline text-[9px] font-bold text-outline px-1.5 uppercase font-mono">Zoom:</span>
            {ZOOM_PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => handleZoomPreset(preset.level)}
                className={`px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-bold rounded-lg transition-all ${
                  currentZoom === preset.level
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-outline hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Real Map Attribution Indicator */}
          <div className="hidden sm:flex absolute bottom-4 left-4 z-[500] px-3 py-1.5 rounded-lg bg-surface-container-lowest/90 backdrop-blur-md border border-outline-variant/30 text-[11px] text-outline items-center gap-2 shadow-xs pointer-events-none">
            <Layers size={14} className="text-primary" />
            <span className="font-medium truncate max-w-[180px] lg:max-w-none">
              {tileLayer === 'STREETS'
                ? 'OpenStreetMap Real World Vector'
                : tileLayer === 'SATELLITE'
                ? 'Esri High-Res Satellite Imagery'
                : 'CartoDB Dark Navigation'}
            </span>
          </div>
        </div>

        {/* Hazard Detail Drawer / Bottom Sheet on Mobile */}
        {selectedHazard && (
          <>
            {/* Mobile Backdrop */}
            <div
              className="fixed inset-0 bg-black/40 sm:hidden z-[999]"
              onClick={() => setSelectedHazard(null)}
            />

            <div className="group relative overflow-hidden w-full sm:w-80 fixed sm:relative inset-x-0 bottom-0 sm:inset-auto z-[1000] bg-surface-container-lowest rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-outline-variant/30 p-4 sm:p-6 flex flex-col justify-between shrink-0 shadow-2xl sm:shadow-none animate-in slide-in-from-bottom sm:slide-in-from-right duration-200 max-h-[75vh] sm:max-h-none overflow-y-auto">
              {/* Mobile Drag Indicator Handle */}
              <div className="w-10 h-1 bg-outline-variant/50 rounded-full mx-auto mb-3 sm:hidden shrink-0" />

              {/* Border Beam Animation */}
              <BorderBeam
                size={180}
                duration={selectedHazard.anomalyClass === 'Pothole' ? 6 : 10}
                colorFrom={selectedHazard.anomalyClass === 'Pothole' ? '#ef4444' : '#f59e0b'}
                colorTo={selectedHazard.anomalyClass === 'Pothole' ? '#f97316' : '#fde047'}
                borderWidth={1.5}
                hoverOnly={true}
              />
              <div>
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <span className="text-[11px] sm:text-xs font-label font-bold uppercase tracking-wider text-outline">
                    Hazard Details
                  </span>
                  <button
                    onClick={() => setSelectedHazard(null)}
                    className="w-7 h-7 rounded-lg hover:bg-surface-container flex items-center justify-center text-outline"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="flex items-center gap-3 mb-4 sm:mb-6">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white shrink-0 ${
                      selectedHazard.anomalyClass === 'Pothole'
                        ? 'bg-red-500'
                        : selectedHazard.anomalyClass === 'Speed Breaker'
                        ? 'bg-amber-500'
                        : 'bg-purple-600'
                    }`}
                  >
                    <MapPin size={18} />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h3 className="font-headline font-bold text-base sm:text-lg text-on-surface truncate">
                      {selectedHazard.anomalyClass}
                    </h3>
                    <span className="text-[11px] sm:text-xs text-outline font-mono truncate">
                      ID: {selectedHazard.hazardId}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 sm:gap-3 text-xs">
                  <div className="p-2.5 sm:p-3 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:justify-between">
                    <span className="text-outline text-[11px] sm:text-xs">Encounters</span>
                    <span className="font-bold text-on-surface">{selectedHazard.observationCount} hits</span>
                  </div>
                  <div className="p-2.5 sm:p-3 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:justify-between">
                    <span className="text-outline text-[11px] sm:text-xs">Mean Impact</span>
                    <span className="font-bold text-on-surface">{selectedHazard.meanImpactIntensity} m/s²</span>
                  </div>
                  <div className="p-2.5 sm:p-3 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:justify-between col-span-2 sm:col-span-1">
                    <span className="text-outline text-[11px] sm:text-xs">GPS Location</span>
                    <span className="font-mono text-on-surface font-semibold text-[11px] truncate">
                      {selectedHazard.centerLat.toFixed(5)}, {selectedHazard.centerLng.toFixed(5)}
                    </span>
                  </div>
                  <div className="p-2.5 sm:p-3 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:justify-between col-span-2 sm:col-span-1">
                    <span className="text-outline text-[11px] sm:text-xs">Travel Heading</span>
                    <span className="font-bold text-on-surface">{selectedHazard.travelHeadingDeg ?? 88}°</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 sm:pt-4 mt-3 sm:mt-0 border-t border-outline-variant/20 flex flex-col gap-2 shrink-0">
                <span className="text-[10px] sm:text-[11px] text-outline">
                  Last Observed: {new Date(selectedHazard.lastObservedAt).toLocaleTimeString()}
                </span>
                <button
                  onClick={() => setSelectedHazard(null)}
                  className="w-full py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors shadow-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 4. Default Address Configuration Modal */}
      {showAddressModal && (
        <div className="fixed inset-0 z-[3000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-2xl p-5 sm:p-6 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Home size={18} />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-headline font-bold text-on-surface">
                    Set Default Address
                  </h2>
                  <p className="text-[11px] text-outline">The map will automatically open at this location</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddressModal(false)}
                className="w-7 h-7 rounded-lg hover:bg-surface-container flex items-center justify-center text-outline"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 flex flex-col gap-4">
              {/* Current Default Address Card */}
              {defaultAddress ? (
                <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
                      <Sparkles size={13} /> Active Default Address
                    </div>
                    <div className="text-sm font-bold text-on-surface truncate">{defaultAddress.displayName}</div>
                    <div className="text-[11px] font-mono text-outline mt-0.5">
                      {defaultAddress.lat.toFixed(5)}°, {defaultAddress.lng.toFixed(5)}°
                    </div>
                  </div>
                  <button
                    onClick={() => setDefaultAddress(null)}
                    title="Remove default address"
                    className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/40 transition-colors shrink-0"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-surface-container-low text-xs text-outline border border-outline-variant/20">
                  No custom address set yet. You can use your physical GPS or type any address below.
                </div>
              )}

              {/* Action 1: One-Click Use My Current GPS Location */}
              <button
                onClick={handleSetCurrentGpsAsDefault}
                disabled={isSettingGpsAddress}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isSettingGpsAddress ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />}
                <span>{isSettingGpsAddress ? 'Detecting & Reverse Geocoding...' : 'Use My Current GPS as Default'}</span>
              </button>

              <div className="flex items-center gap-2 text-[11px] text-outline uppercase font-mono">
                <div className="flex-1 h-px bg-outline-variant/30" />
                <span>OR SEARCH ANY ADDRESS</span>
                <div className="flex-1 h-px bg-outline-variant/30" />
              </div>

              {/* Action 2: Live Search Input */}
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchAddress(e.target.value)}
                  placeholder="Search city, road, colony, area or PIN code..."
                  className="w-full pl-9 pr-9 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary placeholder:text-outline/70"
                />
                {isSearching && (
                  <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-primary animate-spin" />
                )}
              </div>

              {/* Search Suggestions Dropdown */}
              {searchResults.length > 0 && (
                <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest overflow-hidden shadow-md divide-y divide-outline-variant/15 max-h-48 overflow-y-auto">
                  {searchResults.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectSearchedAddress(item)}
                      className="w-full p-2.5 text-left hover:bg-surface-container-low transition-colors flex items-start gap-2.5 group cursor-pointer"
                    >
                      <MapPin size={15} className="text-primary shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-on-surface truncate">{item.displayName}</div>
                        <div className="text-[10px] text-outline font-mono">
                          {item.lat.toFixed(4)}°, {item.lng.toFixed(4)}°
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        Select
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Action 3: Manual Coordinates Accordion */}
              <div className="border-t border-outline-variant/20 pt-3">
                <button
                  onClick={() => setShowManualCoords(!showManualCoords)}
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>{showManualCoords ? 'Hide Manual Coordinates' : '+ Enter Exact Coordinates (Lat/Lng)'}</span>
                </button>

                {showManualCoords && (
                  <div className="mt-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col gap-2.5">
                    <input
                      type="text"
                      placeholder="Label (e.g. My Home, University, Lab)"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="any"
                        placeholder="Latitude (e.g. 28.6139)"
                        value={manualLat}
                        onChange={(e) => setManualLat(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary font-mono"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Longitude (e.g. 77.2090)"
                        value={manualLng}
                        onChange={(e) => setManualLng(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary font-mono"
                      />
                    </div>
                    <button
                      onClick={handleManualCoordsSave}
                      className="w-full py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors"
                    >
                      Save Coordinates as Default
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-outline-variant/20 flex justify-end">
              <button
                onClick={() => setShowAddressModal(false)}
                className="px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-xs font-semibold text-on-surface transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
