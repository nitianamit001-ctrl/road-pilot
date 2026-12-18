import { Schema, model, Document } from 'mongoose';

export interface IGeneralPreferences {
  theme: 'LIGHT' | 'DARK';
  units: 'METRIC' | 'IMPERIAL';
  coordinateFormat: 'DECIMAL' | 'DMS';
}

export interface IAlertThresholds {
  moderateDisturbanceMs2: number;
  highDisturbanceMs2: number;
}

export interface ISettings extends Document {
  organizationId: string;
  dataSource: 'LIVE' | 'DEMO';
  generalPreferences: IGeneralPreferences;
  alertThresholds: IAlertThresholds;
  updatedAt: Date;
  createdAt: Date;
}

const GeneralPreferencesSchema = new Schema<IGeneralPreferences>(
  {
    theme: { type: String, enum: ['LIGHT', 'DARK'], default: 'LIGHT' },
    units: { type: String, enum: ['METRIC', 'IMPERIAL'], default: 'METRIC' },
    coordinateFormat: { type: String, enum: ['DECIMAL', 'DMS'], default: 'DECIMAL' }
  },
  { _id: false }
);

const AlertThresholdsSchema = new Schema<IAlertThresholds>(
  {
    moderateDisturbanceMs2: { type: Number, default: 4.0 },
    highDisturbanceMs2: { type: Number, default: 8.0 }
  },
  { _id: false }
);

const SettingsSchema = new Schema<ISettings>(
  {
    organizationId: { type: String, required: true },
    dataSource: { type: String, enum: ['LIVE', 'DEMO'], required: true },
    generalPreferences: { type: GeneralPreferencesSchema, default: () => ({}) },
    alertThresholds: { type: AlertThresholdsSchema, default: () => ({}) },
    updatedAt: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'settings',
    writeConcern: { w: 1, j: true }
  }
);

SettingsSchema.index({ organizationId: 1, dataSource: 1 }, { unique: true });

export const SettingsModel = model<ISettings>('Settings', SettingsSchema);

