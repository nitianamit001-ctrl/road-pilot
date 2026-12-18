import { Schema, model, Document } from 'mongoose';

export interface IIngestionSequenceLedger extends Document {
  organizationId: string;
  deviceId: string;
  sessionId: string;
  sequenceNumber: number;
  payloadHash: string;
  acknowledgedAt: Date;
  createdAt: Date;
}

const IngestionSequenceLedgerSchema = new Schema<IIngestionSequenceLedger>(
  {
    organizationId: { type: String, required: true },
    deviceId: { type: String, required: true },
    sessionId: { type: String, required: true },
    sequenceNumber: { type: Number, required: true },
    payloadHash: { type: String, required: true },
    acknowledgedAt: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'ingestion_sequence_ledger',
    writeConcern: { w: 1, j: true }
  }
);

// Compound Unique Index to prevent duplicate sequence insertion per device session
IngestionSequenceLedgerSchema.index(
  { organizationId: 1, deviceId: 1, sessionId: 1, sequenceNumber: 1 },
  { unique: true, name: 'unique_sequence_per_session' }
);

// 7-Day TTL Index (604,800 seconds) decoupled from raw telemetry TTL
IngestionSequenceLedgerSchema.index({ createdAt: 1 }, { expireAfterSeconds: 604800 });

export const IngestionSequenceLedgerModel = model<IIngestionSequenceLedger>(
  'IngestionSequenceLedger',
  IngestionSequenceLedgerSchema
);

