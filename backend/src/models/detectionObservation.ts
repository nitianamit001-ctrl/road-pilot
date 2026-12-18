import { Schema, model, Document } from 'mongoose';

export interface IMeasuredImpactIntensity {
  peakVerticalAccelDisturbance: number; // m/s² (max |ãz|)
  peakJerkRms: number;                 // m/s³
  relativeTier: 'MODERATE' | 'HIGH';
}

export interface IObservationLocation {
  lat: number | null;
  lng: number | null;
  gpsStatus: 'LOCKED' | 'NO_FIX';
  headingDeg?: number | null;
  hdop?: number | null;
}

export interface IDetectionObservation extends Document {
  observationId: string;
  hazardId?: string | null;
  organizationId: string;
  deviceId: string;
  sessionId: string;
  windowId: string;
  windowStartSampleIndex?: number;
  windowEndSampleIndex?: number;
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  timestamp: Date;
  predictedClass: 'Smooth Road' | 'Pothole' | 'Speed Breaker' | 'Rough Road';
  modelConfidence: number;
  measuredImpactIntensity: IMeasuredImpactIntensity;
  location: IObservationLocation;
  reviewStatus: 'UNREVIEWED' | 'VERIFIED' | 'REJECTED';
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
  reviewNotes?: string | null;
  createdAt: Date;
}

const MeasuredImpactIntensitySchema = new Schema<IMeasuredImpactIntensity>(
  {
    peakVerticalAccelDisturbance: { type: Number, required: true },
    peakJerkRms: { type: Number, required: true },
    relativeTier: { type: String, enum: ['MODERATE', 'HIGH'], required: true }
  },
  { _id: false }
);

const ObservationLocationSchema = new Schema<IObservationLocation>(
  {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    gpsStatus: { type: String, enum: ['LOCKED', 'NO_FIX'], required: true },
    headingDeg: { type: Number, default: null },
    hdop: { type: Number, default: null }
  },
  { _id: false }
);

const DetectionObservationSchema = new Schema<IDetectionObservation>(
  {
    observationId: { type: String, required: true, unique: true },
    hazardId: { type: String, default: null, index: true },
    organizationId: { type: String, required: true, index: true },
    deviceId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true },
    windowId: { type: String, required: true },
    windowStartSampleIndex: { type: Number },
    windowEndSampleIndex: { type: Number },
    dataSource: { type: String, enum: ['LIVE', 'DEMO', 'REPLAY'], required: true, index: true },
    timestamp: { type: Date, required: true, index: true },
    predictedClass: {
      type: String,
      enum: ['Smooth Road', 'Pothole', 'Speed Breaker', 'Rough Road'],
      required: true,
      index: true
    },
    modelConfidence: { type: Number, required: true },
    measuredImpactIntensity: { type: MeasuredImpactIntensitySchema, required: true },
    location: { type: ObservationLocationSchema, required: true },
    reviewStatus: {
      type: String,
      enum: ['UNREVIEWED', 'VERIFIED', 'REJECTED'],
      default: 'UNREVIEWED',
      index: true
    },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, default: null },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'detection_observations',
    writeConcern: { w: 1, j: true }
  }
);

// Compound index for paginated audit list filtering
DetectionObservationSchema.index(
  { organizationId: 1, dataSource: 1, timestamp: -1 },
  { name: 'history_query_idx' }
);

export const DetectionObservationModel = model<IDetectionObservation>(
  'DetectionObservation',
  DetectionObservationSchema
);

