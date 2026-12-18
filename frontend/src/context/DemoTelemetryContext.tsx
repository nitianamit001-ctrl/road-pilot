import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  TelemetrySample,
  GpsFix,
  DetectionObservation,
  MappedHazard,
  DashboardKpiSummary,
  Device,
  AnomalyClass,
  ConnectionStatus,
  ModelServiceStatus,
  DefaultAddress
} from '../types';
import {
  getStoredDefaultAddress,
  storeDefaultAddress,
  clearStoredDefaultAddress
} from '../utils/location';
import {
  BACKEND_URL,
  BACKEND_PORT,
  apiFetchDashboardSummary,
  apiFetchHazards,
  apiFetchDetections,
  apiFetchDevices,
  apiInjectAnomaly,
  apiResetDemo
} from '../lib/api';

export interface DemoTelemetryContextType {
  mode: 'DEMO' | 'LIVE';
  setMode: (mode: 'DEMO' | 'LIVE') => void;
  modeNotice: { message: string; type: 'LIVE' | 'DEMO' } | null;
  livePacketCount: number;
  lastLivePacketAt: string | null;
  connectionStatus: ConnectionStatus;
  setConnectionStatus: (status: ConnectionStatus) => void;
  modelStatus: ModelServiceStatus;
  setModelStatus: (status: ModelServiceStatus) => void;
  isStreaming: boolean;
  setIsStreaming: (streaming: boolean) => void;
  toggleStreaming: () => void;
  isPaused: boolean;
  togglePause: () => void;
  flushBuffer: () => void;
  samplesBuffer: TelemetrySample[];
  currentSample: TelemetrySample;
  currentGps: GpsFix;
  currentPredictedClass: AnomalyClass;
  modelConfidence: number;
  vibrationRms: number;
  peakVerticalShockG: number;
  inferenceLatencyMs: number;
  activeObservations: DetectionObservation[];
  mappedHazards: MappedHazard[];
  kpis: DashboardKpiSummary;
  activeDevice: Device;
  selectedVehicle: string;
  setSelectedVehicle: (vehicle: string) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  resetDemo: () => void;
  triggerPresetAnomaly: (preset: 'pothole' | 'breaker' | 'cobble' | 'smooth') => void;
  defaultAddress: DefaultAddress | null;
  setDefaultAddress: (addr: DefaultAddress | null) => void;
}

const DemoTelemetryContext = createContext<DemoTelemetryContextType | undefined>(undefined);

const INITIAL_KPIS: DashboardKpiSummary = {
  potholesDetected: 1248,
  potholesChangePct: 14,
  criticalPotholesCount: 82,
  roadHealthScore: null,
  roadHealthStatus: 'Not available in Release 1',
  activeDevicesCount: 1,
  totalRegisteredDevices: 1,
  criticalAlertsCount: 4,
  unresolvedAlertsCount: 4
};

const EMPTY_LIVE_KPIS: DashboardKpiSummary = {
  potholesDetected: 0,
  potholesChangePct: 0,
  criticalPotholesCount: 0,
  roadHealthScore: null,
  roadHealthStatus: 'Calibrating Edge Node...',
  activeDevicesCount: 1,
  totalRegisteredDevices: 1,
  criticalAlertsCount: 0,
  unresolvedAlertsCount: 0
};

const initialStoredAddress = getStoredDefaultAddress();
const defaultRefLat = initialStoredAddress?.lat ?? 12.9716;
const defaultRefLng = initialStoredAddress?.lng ?? 77.5946;

const DEMO_DEFAULT_GPS: GpsFix = {
  status: 'LOCKED',
  lat: defaultRefLat,
  lng: defaultRefLng,
  speedKmh: 48.1,
  headingDeg: 88,
  hdop: 1.1,
  satellites: 14,
  gpsUtcTime: new Date().toISOString()
};

const EMPTY_LIVE_GPS: GpsFix = {
  status: 'NO_FIX',
  lat: null as any,
  lng: null as any,
  speedKmh: 0,
  headingDeg: 0,
  hdop: 0,
  satellites: 0,
  gpsUtcTime: new Date().toISOString()
};

export const generateHazardsAround = (centerLat: number, centerLng: number): MappedHazard[] => [
  {
    hazardId: 'haz-001',
    organizationId: 'org_demo_01',
    dataSource: 'DEMO',
    anomalyClass: 'Pothole',
    centerLat: centerLat + 0.0016,
    centerLng: centerLng + 0.0026,
    observationCount: 18,
    firstDetectedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    lastObservedAt: new Date(Date.now() - 120000).toISOString(),
    meanImpactIntensity: 14.8,
    travelHeadingDeg: 88
  },
  {
    hazardId: 'haz-002',
    organizationId: 'org_demo_01',
    dataSource: 'DEMO',
    anomalyClass: 'Speed Breaker',
    centerLat: centerLat + 0.0032,
    centerLng: centerLng + 0.0042,
    observationCount: 32,
    firstDetectedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    lastObservedAt: new Date(Date.now() - 600000).toISOString(),
    meanImpactIntensity: 8.4,
    travelHeadingDeg: 92
  },
  {
    hazardId: 'haz-003',
    organizationId: 'org_demo_01',
    dataSource: 'DEMO',
    anomalyClass: 'Pothole',
    centerLat: centerLat - 0.0018,
    centerLng: centerLng - 0.0022,
    observationCount: 9,
    firstDetectedAt: new Date(Date.now() - 86400000).toISOString(),
    lastObservedAt: new Date(Date.now() - 1800000).toISOString(),
    meanImpactIntensity: 16.2,
    travelHeadingDeg: 270
  },
  {
    hazardId: 'haz-004',
    organizationId: 'org_demo_01',
    dataSource: 'DEMO',
    anomalyClass: 'Rough Road',
    centerLat: centerLat + 0.0045,
    centerLng: centerLng - 0.0035,
    observationCount: 44,
    firstDetectedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    lastObservedAt: new Date(Date.now() - 3600000).toISOString(),
    meanImpactIntensity: 6.9,
    travelHeadingDeg: 85
  }
];

const INITIAL_HAZARDS: MappedHazard[] = generateHazardsAround(defaultRefLat, defaultRefLng);

const generateLiveBaselineBuffer = (): TelemetrySample[] => {
  const buf: TelemetrySample[] = [];
  const now = Date.now();
  for (let i = 0; i < 50; i++) {
    buf.push({
      timeMs: now - (50 - i) * 40,
      sampleIndex: i,
      ax: 0,
      ay: 0,
      az: 9.807,
      gx: 0,
      gy: 0,
      gz: 0
    });
  }
  return buf;
};

const INITIAL_DEVICE: Device = {
  deviceId: 'ESP32-DEMO-01',
  organizationId: 'org_demo_01',
  name: 'Unit-ESP32-A4 (Ford Transit #04)',
  dataSource: 'DEMO',
  status: 'ONLINE',
  lastSeenAt: new Date().toISOString(),
  calibrationOffsets: {
    delta_ax: 0.042,
    delta_ay: -0.018,
    delta_az: 0.115,
    delta_gx: -0.002,
    delta_gy: 0.004,
    delta_gz: 0.001,
    calibratedAt: new Date(Date.now() - 3600000).toISOString()
  },
  gpsStatus: 'LOCKED'
};



const generateInitialBuffer = (): TelemetrySample[] => {
  const buf: TelemetrySample[] = [];
  const now = Date.now();
  for (let i = 0; i < 100; i++) {
    const t = i;
    buf.push({
      timeMs: now - (100 - i) * 40,
      sampleIndex: i,
      ax: Number((Math.sin(t * 0.08) * 0.25 + (Math.sin(t * 0.3) * 0.08)).toFixed(3)),
      ay: Number((Math.cos(t * 0.06) * 0.2 + (Math.cos(t * 0.25) * 0.06)).toFixed(3)),
      az: Number((9.80665 + Math.sin(t * 0.25) * 0.4).toFixed(3)),
      gx: Number((Math.sin(t * 0.12) * 1.4).toFixed(2)),
      gy: Number((Math.cos(t * 0.1) * 1.1).toFixed(2)),
      gz: Number((Math.sin(t * 0.06) * 0.6).toFixed(2))
    });
  }
  return buf;
};

export const DemoTelemetryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<'DEMO' | 'LIVE'>(() => {
    const saved = localStorage.getItem('roadpilot_mode');
    return saved === 'DEMO' ? 'DEMO' : 'LIVE';
  });
  const modeRef = useRef<'DEMO' | 'LIVE'>(mode);
  const [modeNotice, setModeNotice] = useState<{ message: string; type: 'LIVE' | 'DEMO' } | null>(null);
  const [livePacketCount, setLivePacketCount] = useState<number>(0);
  const [lastLivePacketAt, setLastLivePacketAt] = useState<string | null>(null);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('CONNECTED');
  const [modelStatus, setModelStatus] = useState<ModelServiceStatus>('AVAILABLE');
  const [isStreaming, setIsStreaming] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [selectedVehicle, setSelectedVehicle] = useState<string>(() => {
    return mode === 'LIVE' ? 'ESP32-LIVE-01 (Field Sensor Unit)' : 'Unit-ESP32-A4 (Ford Transit #04)';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  const [samplesBuffer, setSamplesBuffer] = useState<TelemetrySample[]>(() => {
    return mode === 'LIVE' ? generateLiveBaselineBuffer() : generateInitialBuffer();
  });
  const [currentPredictedClass, setCurrentPredictedClass] = useState<AnomalyClass>(() => {
    return mode === 'LIVE' ? 'Smooth Road' : 'Pothole';
  });
  const [modelConfidence, setModelConfidence] = useState<number>(() => {
    return mode === 'LIVE' ? 0.99 : 0.974;
  });
  const [vibrationRms, setVibrationRms] = useState<number>(() => {
    return mode === 'LIVE' ? 0.0 : 3.42;
  });
  const [peakVerticalShockG, setPeakVerticalShockG] = useState<number>(() => {
    return mode === 'LIVE' ? 1.0 : 2.84;
  });
  const [inferenceLatencyMs, setInferenceLatencyMs] = useState<number>(() => {
    return mode === 'LIVE' ? 0.0 : 4.09;
  });

  const [activeObservations, setActiveObservations] = useState<DetectionObservation[]>([]);
  const [mappedHazards, setMappedHazards] = useState<MappedHazard[]>(() => {
    return mode === 'LIVE' ? [] : INITIAL_HAZARDS;
  });
  const [kpis, setKpis] = useState<DashboardKpiSummary>(() => {
    return mode === 'LIVE' ? EMPTY_LIVE_KPIS : INITIAL_KPIS;
  });

  const sampleCounterRef = useRef<number>(100);
  const tickRef = useRef<number>(0);
  const forcedAnomalyRef = useRef<{
    type: 'pothole' | 'breaker' | 'cobble' | 'smooth';
    step: number;
    totalSteps: number;
  } | null>(mode === 'LIVE' ? null : { type: 'pothole', step: 0, totalSteps: 22 });
  const currentRoadProfileRef = useRef<'smooth' | 'cobble'>('smooth');

  const [currentSample, setCurrentSample] = useState<TelemetrySample>(() => {
    return mode === 'LIVE'
      ? {
          timeMs: Date.now(),
          sampleIndex: 0,
          ax: 0,
          ay: 0,
          az: 9.807,
          gx: 0,
          gy: 0,
          gz: 0
        }
      : {
          timeMs: Date.now(),
          sampleIndex: 100,
          ax: 0.12,
          ay: -0.08,
          az: 18.04,
          gx: -4.8,
          gy: 2.1,
          gz: 0.4
        };
  });

  const [currentGps, setCurrentGps] = useState<GpsFix>(() => {
    return mode === 'LIVE' ? EMPTY_LIVE_GPS : DEMO_DEFAULT_GPS;
  });

  const [defaultAddress, setDefaultAddressState] = useState<DefaultAddress | null>(() => {
    return getStoredDefaultAddress();
  });

  const setDefaultAddress = (addr: DefaultAddress | null) => {
    if (addr) {
      storeDefaultAddress(addr);
      setDefaultAddressState(addr);
      if (modeRef.current === 'DEMO') {
        setCurrentGps((prev) => ({
          ...prev,
          lat: addr.lat,
          lng: addr.lng
        }));
        setMappedHazards(generateHazardsAround(addr.lat, addr.lng));
      }
    } else {
      clearStoredDefaultAddress();
      setDefaultAddressState(null);
    }
  };

  const setMode = (newMode: 'DEMO' | 'LIVE') => {
    localStorage.setItem('roadpilot_mode', newMode);
    modeRef.current = newMode;
    setModeState(newMode);

    if (newMode === 'LIVE') {
      // 1. Purge synthetic demonstration data
      setSamplesBuffer(generateLiveBaselineBuffer());
      setCurrentPredictedClass('Smooth Road');
      setModelConfidence(0.99);
      setVibrationRms(0.0);
      setPeakVerticalShockG(1.0);
      setInferenceLatencyMs(0.0);
      setSelectedVehicle('ESP32-LIVE-01 (Field Sensor Unit)');
      setCurrentGps(EMPTY_LIVE_GPS);
      forcedAnomalyRef.current = null;

      // 2. Hydrate from live backend database
      apiFetchDashboardSummary('LIVE').then((res) => {
        if (res?.data?.kpis) {
          setKpis(res.data.kpis);
        } else {
          setKpis(EMPTY_LIVE_KPIS);
        }
      });

      apiFetchHazards(undefined, 'LIVE').then((res) => {
        const raw = res?.data || [];
        const storedAddr = getStoredDefaultAddress();
        const adjusted = raw.map((h: MappedHazard) => {
          if (
            storedAddr &&
            Math.abs(h.centerLat - 12.9716) < 0.001 &&
            Math.abs(h.centerLng - 77.5946) < 0.001
          ) {
            return { ...h, centerLat: storedAddr.lat, centerLng: storedAddr.lng };
          }
          return h;
        });
        setMappedHazards(adjusted);
      });

      apiFetchDetections(1, 20, 'LIVE').then((res) => {
        setActiveObservations(res?.data || []);
      });

      setModeNotice({
        type: 'LIVE',
        message: `⚡ Live ESP32 Hardware Mode Active — Purged mock data. Listening for real-time telemetry on port ${BACKEND_PORT}.`
      });
    } else {
      // Restore Exhibition Demonstration dataset
      setSamplesBuffer(generateInitialBuffer());
      setCurrentPredictedClass('Pothole');
      setModelConfidence(0.974);
      setVibrationRms(3.42);
      setPeakVerticalShockG(2.84);
      setSelectedVehicle('Unit-ESP32-A4 (Ford Transit #04)');
      setCurrentGps(DEMO_DEFAULT_GPS);
      forcedAnomalyRef.current = { type: 'pothole', step: 0, totalSteps: 22 };

      apiFetchDashboardSummary('DEMO').then((res) => {
        if (res?.data?.kpis) {
          setKpis(res.data.kpis);
        } else {
          setKpis(INITIAL_KPIS);
        }
      });

      apiFetchHazards(undefined, 'DEMO').then((res) => {
        if (res?.data && res.data.length > 0) {
          setMappedHazards(res.data);
        } else {
          setMappedHazards(INITIAL_HAZARDS);
        }
      });

      apiFetchDetections(1, 20, 'DEMO').then((res) => {
        setActiveObservations(res?.data || []);
      });

      setModeNotice({
        type: 'DEMO',
        message: '🧪 Exhibition Demo Mode Active — 50Hz synthetic vehicle dynamics & test hazards loaded.'
      });
    }

    setTimeout(() => {
      setModeNotice(null);
    }, 4500);
  };

  const triggerPresetAnomaly = (preset: 'pothole' | 'breaker' | 'cobble' | 'smooth') => {
    if (preset === 'pothole') {
      forcedAnomalyRef.current = { type: 'pothole', step: 0, totalSteps: 24 };
      apiInjectAnomaly('Pothole', 16.5).catch(() => {});
    } else if (preset === 'breaker') {
      forcedAnomalyRef.current = { type: 'breaker', step: 0, totalSteps: 28 };
      apiInjectAnomaly('Speed Breaker', 8.5).catch(() => {});
    } else if (preset === 'cobble') {
      currentRoadProfileRef.current = 'cobble';
      forcedAnomalyRef.current = { type: 'cobble', step: 0, totalSteps: 36 };
      apiInjectAnomaly('Rough Road', 6.2).catch(() => {});
    } else if (preset === 'smooth') {
      currentRoadProfileRef.current = 'smooth';
      forcedAnomalyRef.current = null;
      setCurrentPredictedClass('Smooth Road');
      setModelConfidence(0.992);
      setVibrationRms(0.78);
      setPeakVerticalShockG(1.04);
    }
  };

  // Backend Socket.IO & Initial REST Hydration Effect
  useEffect(() => {
    // 1. Initial REST Hydration scoped strictly to active user mode
    apiFetchDashboardSummary(modeRef.current).then((res) => {
      if (res?.data?.kpis) {
        setKpis(res.data.kpis);
      }
    });

    apiFetchHazards(undefined, modeRef.current).then((res) => {
      if (res?.data) {
        const storedAddr = getStoredDefaultAddress();
        const adjusted = res.data.map((h: MappedHazard) => {
          if (
            modeRef.current === 'LIVE' &&
            storedAddr &&
            Math.abs(h.centerLat - 12.9716) < 0.001 &&
            Math.abs(h.centerLng - 77.5946) < 0.001
          ) {
            return { ...h, centerLat: storedAddr.lat, centerLng: storedAddr.lng };
          }
          return h;
        });
        setMappedHazards(adjusted);
      }
    });

    apiFetchDetections(1, 20, modeRef.current).then((res) => {
      if (res?.data) {
        setActiveObservations(res.data);
      }
    });

    apiFetchDevices(modeRef.current).then((res: any) => {
      if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
        const liveDev = res.data.find((d: any) => d.deviceId === 'ESP32-LIVE-01') || res.data[0];
        if (liveDev) {
          if (liveDev.status === 'ONLINE') {
            setConnectionStatus('CONNECTED');
          }
          if (liveDev.lastSeenAt) {
            setLastLivePacketAt(new Date(liveDev.lastSeenAt).toLocaleTimeString());
          }
        }
      }
    });

    // 2. Connect to Socket.IO Server using dynamically resolved BACKEND_URL
    let socket: Socket | null = null;
    try {
      socket = io(BACKEND_URL, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
        timeout: 3000
      });

      socket.on('connect', () => {
        // Subscribe to both demo and live hardware rooms
        socket?.emit('join:stream', 'stream:demo');
        socket?.emit('join:stream', 'stream:live');
      });

      socket.on('telemetry:stream', (data: { room?: string; dataSource?: string; samples: TelemetrySample[]; gpsFix?: GpsFix }) => {
        if (data?.samples && data.samples.length > 0) {
          const isLive = data.room === 'stream:live' || data.dataSource === 'LIVE';
          if (isLive) {
            setLivePacketCount((prev) => prev + 1);
            setLastLivePacketAt(new Date().toLocaleTimeString());
            setConnectionStatus('CONNECTED');
            const fix = data.gpsFix;
            if (fix) {
              const storedAddr = getStoredDefaultAddress();
              const effectiveLat = fix.lat ?? (storedAddr?.lat ?? null);
              const effectiveLng = fix.lng ?? (storedAddr?.lng ?? null);

              setCurrentGps((prev) => ({
                ...prev,
                ...fix,
                status: fix.status || 'NO_FIX',
                speedKmh: fix.speedKmh ?? prev.speedKmh,
                satellites: fix.satellites ?? prev.satellites,
                lat: effectiveLat,
                lng: effectiveLng
              }));
            }

            // Cause 2 Fix: Auto-promote to LIVE mode when real ESP32 hardware packets arrive
            if (modeRef.current === 'DEMO') {
              localStorage.setItem('roadpilot_mode', 'LIVE');
              modeRef.current = 'LIVE';
              setModeState('LIVE');
              setModeNotice({
                type: 'LIVE',
                message: '⚡ Live ESP32 Hardware Detected — Automatically Switched to Live Physical Stream!'
              });
            }
          }

          // Filter by active user mode:
          // In LIVE mode, only consume real hardware stream
          // In DEMO mode, only consume synthetic demo stream
          if (modeRef.current === 'LIVE' && !isLive) {
            return;
          }
          if (modeRef.current === 'DEMO' && isLive) {
            return;
          }

          const latest = data.samples[data.samples.length - 1];
          setCurrentSample(latest);
          setSamplesBuffer((prev) => {
            const next = [...prev.slice(-data.samples.length), ...data.samples].slice(-100);

            // Dynamically compute vibration RMS and peak shock in LIVE mode from actual physical samples
            if (next.length > 0) {
              const detrendedSquares = next.map((s) => Math.pow(s.az - 9.80665, 2));
              const meanSq = detrendedSquares.reduce((a, b) => a + b, 0) / next.length;
              const liveVib = Math.sqrt(meanSq);
              setVibrationRms(Number(liveVib.toFixed(2)));

              const maxDev = Math.max(...next.map((s) => Math.abs(s.az - 9.80665)));
              const peakG = 1.0 + maxDev / 9.80665;
              setPeakVerticalShockG(Number(peakG.toFixed(2)));
            }

            return next;
          });
        }
      });

      socket.on('detection:provisional', (obs: any) => {
        const obsSource = obs.dataSource || (obs.room === 'stream:live' ? 'LIVE' : 'DEMO');
        if (obsSource !== modeRef.current) return;

        // Cause 3 Solved: Directly trust and render genuine Python AI Classifier predictions
        if (obs.predictedClass) {
          setCurrentPredictedClass(obs.predictedClass);
        }
        if (typeof obs.modelConfidence === 'number') {
          setModelConfidence(obs.modelConfidence);
        }
        if (typeof obs.inferenceLatencyMs === 'number' && obs.inferenceLatencyMs > 0) {
          setInferenceLatencyMs(Number(obs.inferenceLatencyMs.toFixed(2)));
        }
      });

      socket.on('detection:finalized', (obs: DetectionObservation & { room?: string }) => {
        const obsSource = obs.dataSource || (obs.room === 'stream:live' ? 'LIVE' : 'DEMO');
        if (obsSource !== modeRef.current) return;

        let adjustedObs = { ...obs };
        const storedAddr = getStoredDefaultAddress();
        if (
          obsSource === 'LIVE' &&
          storedAddr &&
          (obs.location?.lat == null || Math.abs(obs.location.lat - 12.9716) < 0.001) &&
          (obs.location?.lng == null || Math.abs(obs.location.lng - 77.5946) < 0.001)
        ) {
          adjustedObs.location = {
            ...obs.location,
            lat: storedAddr.lat,
            lng: storedAddr.lng
          };
        }

        setActiveObservations((prev) => [adjustedObs, ...prev.slice(0, 49)]);
        setKpis((prev) => ({
          ...prev,
          potholesDetected: prev.potholesDetected + 1,
          criticalAlertsCount: prev.criticalAlertsCount + 1
        }));
      });

      socket.on('hazard:updated', (hazard: MappedHazard) => {
        const hazardSource = hazard.dataSource || (modeRef.current === 'LIVE' ? 'LIVE' : 'DEMO');
        if (hazardSource !== modeRef.current) return;

        let adjustedHazard = { ...hazard };
        const storedAddr = getStoredDefaultAddress();
        if (
          hazardSource === 'LIVE' &&
          storedAddr &&
          Math.abs(hazard.centerLat - 12.9716) < 0.001 &&
          Math.abs(hazard.centerLng - 77.5946) < 0.001
        ) {
          adjustedHazard.centerLat = storedAddr.lat;
          adjustedHazard.centerLng = storedAddr.lng;
        }

        setMappedHazards((prev) => {
          const idx = prev.findIndex((h) => h.hazardId === adjustedHazard.hazardId);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = adjustedHazard;
            return next;
          }
          return [adjustedHazard, ...prev];
        });
      });
    } catch {
      // Fallback cleanly to internal browser simulation
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  // High-frequency 25Hz (40ms) telemetry tick (Active in DEMO mode only)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isStreaming || isPaused || connectionStatus !== 'CONNECTED') {
        return;
      }

      // Do NOT run browser math simulation when user is inspecting LIVE physical hardware!
      if (mode === 'LIVE') {
        return;
      }

      tickRef.current += 1;
      sampleCounterRef.current += 1;
      const t = tickRef.current;

      // Realistic vehicle dynamics baseline
      let baseAx = Math.sin(t * 0.08) * 0.22 + (Math.random() - 0.5) * 0.18;
      let baseAy = Math.cos(t * 0.06) * 0.18 + (Math.random() - 0.5) * 0.15;
      let baseAz = 9.80665 + Math.sin(t * 0.25) * 0.45 + (Math.random() - 0.5) * 0.25;
      let baseGx = (Math.random() - 0.5) * 1.5;
      let baseGy = (Math.random() - 0.5) * 1.2;
      let baseGz = (Math.random() - 0.5) * 0.8;

      let anomaly: AnomalyClass = 'Smooth Road';
      let conf = 0.96;

      // Check for forced user preset anomaly
      if (forcedAnomalyRef.current) {
        const { type, step, totalSteps } = forcedAnomalyRef.current;
        forcedAnomalyRef.current.step += 1;
        const progress = step / totalSteps;

        if (type === 'pothole') {
          anomaly = 'Pothole';
          conf = 0.974;
          // Sharp impulse waveform with secondary rebound oscillation
          const impulse = Math.sin(progress * Math.PI);
          const rebound = Math.sin(progress * Math.PI * 3) * 0.4;
          baseAz = 9.80665 + (impulse + rebound) * 18.0 + (Math.random() - 0.5) * 1.5;
          baseAx += (Math.random() - 0.5) * 3.5;
          baseGy += Math.sin(progress * Math.PI) * 20.0;
          baseGx -= Math.sin(progress * Math.PI) * 14.0;

          if (step === Math.floor(totalSteps / 2)) {
            // Emitting observation
            const newObs: DetectionObservation = {
              observationId: `obs-sim-${Date.now()}`,
              organizationId: 'org_demo_01',
              deviceId: 'ESP32-DEMO-01',
              sessionId: 'sess-demo-active',
              windowId: `ESP32-DEMO-01:sess-demo-active:${sampleCounterRef.current - 64}:${sampleCounterRef.current}`,
              windowStartSampleIndex: sampleCounterRef.current - 64,
              windowEndSampleIndex: sampleCounterRef.current,
              dataSource: 'DEMO',
              timestamp: new Date().toISOString(),
              predictedClass: 'Pothole',
              modelConfidence: 0.974,
              measuredImpactIntensity: {
                peakVerticalAccelDisturbance: 18.0,
                peakJerkRms: 34.2,
                relativeTier: 'HIGH'
              },
              location: {
                lat: 37.7749 + (Math.random() - 0.5) * 0.003,
                lng: -122.4194 + (Math.random() - 0.5) * 0.003,
                gpsStatus: 'LOCKED',
                headingDeg: 88,
                hdop: 1.1
              },
              reviewStatus: 'UNREVIEWED'
            };
            setActiveObservations(prev => [newObs, ...prev.slice(0, 49)]);
            setKpis(prev => ({
              ...prev,
              potholesDetected: prev.potholesDetected + 1,
              criticalAlertsCount: prev.criticalAlertsCount + 1
            }));
          }

          if (step >= totalSteps) {
            forcedAnomalyRef.current = null;
          }
        } else if (type === 'breaker') {
          anomaly = 'Speed Breaker';
          conf = 0.958;
          // Smooth trapezoidal crest wave
          const wave = Math.sin(progress * Math.PI);
          baseAz = 9.80665 + wave * 7.5;
          baseGx = Math.cos(progress * Math.PI) * 9.2;
          baseGy = (Math.random() - 0.5) * 1.5;

          if (step >= totalSteps) {
            forcedAnomalyRef.current = null;
          }
        } else if (type === 'cobble') {
          anomaly = 'Rough Road';
          conf = 0.941;
          baseAz = 9.80665 + Math.sin(t * 1.4) * 3.8 + (Math.random() - 0.5) * 3.2;
          baseAx = (Math.random() - 0.5) * 2.2;
          baseAy = (Math.random() - 0.5) * 2.0;
          baseGx = (Math.random() - 0.5) * 4.2;
          baseGy = (Math.random() - 0.5) * 4.0;

          if (step >= totalSteps) {
            forcedAnomalyRef.current = null;
          }
        }
      } else if (currentRoadProfileRef.current === 'cobble') {
        // Continuous rough surface
        anomaly = 'Rough Road';
        conf = 0.941;
        baseAz = 9.80665 + Math.sin(t * 1.4) * 3.8 + (Math.random() - 0.5) * 3.2;
        baseAx = (Math.random() - 0.5) * 2.2;
        baseAy = (Math.random() - 0.5) * 2.0;
        baseGx = (Math.random() - 0.5) * 4.2;
        baseGy = (Math.random() - 0.5) * 4.0;
      } else {
        // Natural periodic event every 350 ticks (~14 seconds) to keep stream alive
        if (t % 350 >= 0 && t % 350 <= 16) {
          anomaly = 'Pothole';
          conf = 0.95;
          const bump = (t % 350) / 16;
          baseAz = 9.80665 + Math.sin(bump * Math.PI) * 15.5;
          baseGy += Math.sin(bump * Math.PI) * 18.0;
          baseGx -= Math.sin(bump * Math.PI) * 10.0;
        } else {
          anomaly = 'Smooth Road';
          conf = 0.985;
        }
      }

      setCurrentPredictedClass(anomaly);
      setModelConfidence(conf);
      setInferenceLatencyMs(Number((4.05 + Math.random() * 0.15).toFixed(2)));

      const sample: TelemetrySample = {
        timeMs: Date.now(),
        sampleIndex: sampleCounterRef.current,
        ax: Number(baseAx.toFixed(3)),
        ay: Number(baseAy.toFixed(3)),
        az: Number(baseAz.toFixed(3)),
        gx: Number(baseGx.toFixed(2)),
        gy: Number(baseGy.toFixed(2)),
        gz: Number(baseGz.toFixed(2))
      };

      setCurrentSample(sample);

      setSamplesBuffer(prev => {
        const next = [...prev.slice(-99), sample];
        // Calculate rolling vibration RMS of detrended Z
        const detrendedSquares = next.map(s => Math.pow(s.az - 9.80665, 2));
        const meanSq = detrendedSquares.reduce((a, b) => a + b, 0) / next.length;
        setVibrationRms(Number(Math.sqrt(meanSq).toFixed(2)));

        // Peak Z shock in G
        const maxDev = Math.max(...next.map(s => Math.abs(s.az - 9.80665)));
        setPeakVerticalShockG(Number((1.0 + maxDev / 9.80665).toFixed(2)));

        return next;
      });

      // Subtle GPS updates
      if (t % 25 === 0) {
        setCurrentGps(prev => ({
          ...prev,
          lat: Number(((prev.lat || 37.7749) + 0.00004).toFixed(6)),
          lng: Number(((prev.lng || -122.4194) - 0.00003).toFixed(6)),
          speedKmh: Number((48.0 + Math.sin(t * 0.02) * 2.5).toFixed(1)),
          gpsUtcTime: new Date().toISOString()
        }));
      }
    }, 40);

    return () => clearInterval(interval);
  }, [isStreaming, isPaused, connectionStatus]);

  const toggleStreaming = () => setIsStreaming(prev => !prev);
  const togglePause = () => setIsPaused(prev => !prev);
  const flushBuffer = () => setSamplesBuffer(generateInitialBuffer());

  const resetDemo = () => {
    apiResetDemo().catch(() => {});
    setActiveObservations([]);
    setSamplesBuffer(generateInitialBuffer());
    setKpis(INITIAL_KPIS);
    setMappedHazards(INITIAL_HAZARDS);
    setConnectionStatus('CONNECTED');
    setModelStatus('AVAILABLE');
    setIsStreaming(true);
    setIsPaused(false);
    forcedAnomalyRef.current = null;
    currentRoadProfileRef.current = 'smooth';
    setCurrentPredictedClass('Smooth Road');
    setModelConfidence(0.992);
    setVibrationRms(0.78);
    setPeakVerticalShockG(1.04);
    setCurrentGps({
      status: 'LOCKED',
      lat: 37.7749,
      lng: -122.4194,
      speedKmh: 48.1,
      headingDeg: 88,
      hdop: 1.1,
      satellites: 14,
      gpsUtcTime: new Date().toISOString()
    });
  };

  return (
    <DemoTelemetryContext.Provider
      value={{
        mode,
        setMode,
        modeNotice,
        livePacketCount,
        lastLivePacketAt,
        connectionStatus,
        setConnectionStatus,
        modelStatus,
        setModelStatus,
        isStreaming,
        setIsStreaming,
        toggleStreaming,
        isPaused,
        togglePause,
        flushBuffer,
        samplesBuffer,
        currentSample,
        currentGps,
        currentPredictedClass,
        modelConfidence,
        vibrationRms,
        peakVerticalShockG,
        inferenceLatencyMs,
        activeObservations,
        mappedHazards,
        kpis,
        activeDevice: INITIAL_DEVICE,
        selectedVehicle,
        setSelectedVehicle,
        mobileNavOpen,
        setMobileNavOpen,
        resetDemo,
        triggerPresetAnomaly,
        defaultAddress,
        setDefaultAddress
      }}
    >
      {children}
    </DemoTelemetryContext.Provider>
  );
};

export const useDemoTelemetry = (): DemoTelemetryContextType => {
  const context = useContext(DemoTelemetryContext);
  if (!context) {
    throw new Error('useDemoTelemetry must be used within a DemoTelemetryProvider');
  }
  return context;
};
