export type DataSource = 'LIVE' | 'DEMO' | 'REPLAY';
export type UserRole = 'DEMO_VIEWER' | 'OPERATOR' | 'ADMIN';
export type AnomalyClass = 'Smooth Road' | 'Pothole' | 'Speed Breaker' | 'Rough Road';
export type GpsStatus = 'LOCKED' | 'NO_FIX';
export type ReviewStatus = 'UNREVIEWED' | 'VERIFIED' | 'REJECTED';
export type ImpactTier = 'MODERATE' | 'HIGH';
export type ConnectionStatus = 'CONNECTED' | 'DISCONNECTED' | 'RECONNECTING';
export type ModelServiceStatus = 'AVAILABLE' | 'UNAVAILABLE';

export interface TelemetrySample {
  timeMs: number;
  sampleIndex?: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
}

export interface GpsFix {
  status: GpsStatus;
  lat: number | null;
  lng: number | null;
  speedKmh: number | null;
  headingDeg?: number | null;
  hdop?: number | null;
  satellites?: number | null;
  gpsUtcTime?: string;
}

export interface DetectionObservation {
  observationId: string;
  hazardId?: string;
  organizationId: string;
  deviceId: string;
  sessionId: string;
  windowId: string;
  windowStartSampleIndex?: number;
  windowEndSampleIndex?: number;
  dataSource: DataSource;
  timestamp: string;
  predictedClass: AnomalyClass;
  modelConfidence: number;
  measuredImpactIntensity: {
    peakVerticalAccelDisturbance: number; // m/s²
    peakJerkRms: number;                 // m/s³
    relativeTier: ImpactTier;
  };
  location: {
    lat: number | null;
    lng: number | null;
    gpsStatus: GpsStatus;
    headingDeg?: number;
    hdop?: number;
  };
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface MappedHazard {
  hazardId: string;
  organizationId: string;
  dataSource: DataSource;
  anomalyClass: 'Pothole' | 'Speed Breaker' | 'Rough Road';
  centerLat: number;
  centerLng: number;
  observationCount: number;
  firstDetectedAt: string;
  lastObservedAt: string;
  meanImpactIntensity: number;
  travelHeadingDeg?: number;
}

export interface Device {
  deviceId: string;
  organizationId: string;
  name: string;
  dataSource: DataSource;
  status: 'ONLINE' | 'OFFLINE';
  lastSeenAt: string;
  calibrationOffsets: {
    delta_ax: number;
    delta_ay: number;
    delta_az: number;
    delta_gx: number;
    delta_gy: number;
    delta_gz: number;
    calibratedAt?: string;
  };
  gpsStatus: GpsStatus;
}

export interface Settings {
  organizationId: string;
  dataSource: DataSource;
  generalPreferences: {
    theme: 'LIGHT' | 'DARK';
    units: 'METRIC' | 'IMPERIAL';
    coordinateFormat: 'DECIMAL' | 'DMS';
  };
  alertThresholds: {
    moderateDisturbanceMs2: number;
    highDisturbanceMs2: number;
  };
}

export interface DashboardKpiSummary {
  potholesDetected: number;
  potholesChangePct: number;
  criticalPotholesCount: number;
  roadHealthScore: number | null;
  roadHealthStatus: string;
  activeDevicesCount: number;
  totalRegisteredDevices: number;
  criticalAlertsCount: number;
  unresolvedAlertsCount: number;
}

export interface DefaultAddress {
  lat: number;
  lng: number;
  displayName: string;
  road?: string;
  city?: string;
  state?: string;
  postcode?: string;
  source: 'GPS' | 'MANUAL_SEARCH' | 'MAP_CLICK' | 'DEFAULT';
  savedAt: number;
}
