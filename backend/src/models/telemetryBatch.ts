import { Schema, model, Document } from 'mongoose';
import { env } from '../config/env.js';

export interface ITelemetrySample {
  timeMs: number;
  sampleIndex?: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
}

export interface IGpsFix {
  status: 'LOCKED' | 'NO_FIX';
  lat: number | null;
  lng: number | null;
  speedKmh: number | null;
  headingDeg?: number | null;
  hdop?: number | null;
  satellites?: number | null;
  gpsUtcTime?: string;
}

export interface ITelemetryBatch extends Document {
  organizationId: string;
  deviceId: string;
  sessionId: string;
  sequenceNumber: number;
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  payloadHash: string;
  samples: ITelemetrySample[];
  gpsFix: IGpsFix;
  droppedBatchesCount: number;
  droppedSequenceRange?: { from: number; to: number } | null;
  analyzed: boolean;
  inferenceStatus: 'PENDING' | 'ANALYZED' | 'FAILED';
  receivedAt: Date;
  createdAt: Date;
}

const TelemetrySampleSchema = new Schema<ITelemetrySample>(
  {
    timeMs: { type: Number, required: true },
    sampleIndex: { type: Number },
    ax: { type: Number, required: true },
    ay: { type: Number, required: true },
    az: { type: Number, required: true },
    gx: { type: Number, required: true },
    gy: { type: Number, required: true },
    gz: { type: Number, required: true }
  },
  { _id: false }
);

const GpsFixSchema = new Schema<IGpsFix>(
  {
    status: { type: String, enum: ['LOCKED', 'NO_FIX'], required: true },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    speedKmh: { type: Number, default: null },
    headingDeg: { type: Number, default: null },
    hdop: { type: Number, default: null },
    satellites: { type: Number, default: null },
    gpsUtcTime: { type: String }
  },
  { _id: false }
);

const TelemetryBatchSchema = new Schema<ITelemetryBatch>(
  {
    organizationId: { type: String, required: true, index: true },
    deviceId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true },
    sequenceNumber: { type: Number, required: true },
    dataSource: { type: String, enum: ['LIVE', 'DEMO', 'REPLAY'], required: true, index: true },
    payloadHash: { type: String, required: true },
    samples: { type: [TelemetrySampleSchema], required: true },
    gpsFix: { type: GpsFixSchema, required: true },
    droppedBatchesCount: { type: Number, default: 0 },
    droppedSequenceRange: {
      from: { type: Number },
      to: { type: Number }
    },
    analyzed: { type: Boolean, default: false, index: true },
    inferenceStatus: {
      type: String,
      enum: ['PENDING', 'ANALYZED', 'FAILED'],
      default: 'PENDING'
    },
    receivedAt: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'telemetry_batches',
    writeConcern: { w: 1, j: true }
  }
);

// TTL Index: expires after configured hours (default 168 hours = 7 days for exhibition)
const ttlSeconds = env.TELEMETRY_RETENTION_HOURS * 3600;
TelemetryBatchSchema.index({ createdAt: 1 }, { expireAfterSeconds: ttlSeconds });

// Compound query index for session sequence retrieval
TelemetryBatchSchema.index(
  { organizationId: 1, deviceId: 1, sessionId: 1, sequenceNumber: 1 },
  { name: 'session_sequence_idx' }
);

export const TelemetryBatchModel = model<ITelemetryBatch>('TelemetryBatch', TelemetryBatchSchema);

