import { Schema, model, Document } from 'mongoose';

export interface IMappedHazard extends Document {
  hazardId: string;
  organizationId: string;
  dataSource: 'LIVE' | 'DEMO' | 'REPLAY';
  anomalyClass: 'Pothole' | 'Speed Breaker' | 'Rough Road';
  centerLat: number;
  centerLng: number;
  observationCount: number;
  firstDetectedAt: Date;
  lastObservedAt: Date;
  meanImpactIntensity: number;
  travelHeadingDeg?: number | null;
  createdAt: Date;
}

const MappedHazardSchema = new Schema<IMappedHazard>(
  {
    hazardId: { type: String, required: true },
    organizationId: { type: String, required: true, index: true },
    dataSource: { type: String, enum: ['LIVE', 'DEMO', 'REPLAY'], required: true, index: true },
    anomalyClass: {
      type: String,
      enum: ['Pothole', 'Speed Breaker', 'Rough Road'],
      required: true,
      index: true
    },
    centerLat: { type: Number, required: true },
    centerLng: { type: Number, required: true },
    observationCount: { type: Number, default: 1 },
    firstDetectedAt: { type: Date, default: Date.now },
    lastObservedAt: { type: Date, default: Date.now },
    meanImpactIntensity: { type: Number, required: true },
    travelHeadingDeg: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'mapped_hazards',
    writeConcern: { w: 1, j: true }
  }
);

// Compound Unique Index per hazardId within organization and datasource
MappedHazardSchema.index(
  { organizationId: 1, dataSource: 1, hazardId: 1 },
  { unique: true, name: 'unique_hazard_idx' }
);

// Geospatial / Coordinate index for map queries
MappedHazardSchema.index(
  { organizationId: 1, dataSource: 1, centerLat: 1, centerLng: 1 },
  { name: 'hazard_spatial_idx' }
);

export const MappedHazardModel = model<IMappedHazard>('MappedHazard', MappedHazardSchema);

