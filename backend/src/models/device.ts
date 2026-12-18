import { Schema, model, Document } from 'mongoose';

export interface ICalibrationOffsets {
  delta_ax: number;
  delta_ay: number;
  delta_az: number;
  delta_gx: number;
  delta_gy: number;
  delta_gz: number;
  calibratedAt?: Date | null;
}

export interface IDevice extends Document {
  deviceId: string;
  organizationId: string;
  name: string;
  dataSource: 'LIVE' | 'DEMO';
  tokenHash: string;
  status: 'ONLINE' | 'OFFLINE';
  lastSeenAt: Date;
  calibrationOffsets: ICalibrationOffsets;
  gpsStatus: 'LOCKED' | 'NO_FIX';
  createdAt: Date;
}

const CalibrationOffsetsSchema = new Schema<ICalibrationOffsets>(
  {
    delta_ax: { type: Number, default: 0 },
    delta_ay: { type: Number, default: 0 },
    delta_az: { type: Number, default: 0 },
    delta_gx: { type: Number, default: 0 },
    delta_gy: { type: Number, default: 0 },
    delta_gz: { type: Number, default: 0 },
    calibratedAt: { type: Date, default: null }
  },
  { _id: false }
);

const DeviceSchema = new Schema<IDevice>(
  {
    deviceId: { type: String, required: true },
    organizationId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    dataSource: { type: String, enum: ['LIVE', 'DEMO'], required: true, index: true },
    tokenHash: { type: String, required: true },
    status: { type: String, enum: ['ONLINE', 'OFFLINE'], default: 'OFFLINE' },
    lastSeenAt: { type: Date, default: Date.now },
    calibrationOffsets: { type: CalibrationOffsetsSchema, default: () => ({}) },
    gpsStatus: { type: String, enum: ['LOCKED', 'NO_FIX'], default: 'NO_FIX' },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'devices',
    writeConcern: { w: 1, j: true }
  }
);

DeviceSchema.index({ organizationId: 1, deviceId: 1 }, { unique: true });
DeviceSchema.index({ tokenHash: 1 }, { unique: true });

export const DeviceModel = model<IDevice>('Device', DeviceSchema);
