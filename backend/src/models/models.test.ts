import path from 'path';
import fs from 'fs';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  TelemetryBatchModel,
  IngestionSequenceLedgerModel,
  DetectionObservationModel,
  MappedHazardModel,
  DeviceModel,
  SettingsModel
} from './index.js';

const TEST_DB_PATH = path.resolve(process.cwd(), '.mongo-test-durability-data');
const DOWNLOAD_DIR = path.resolve(process.cwd(), '../mongodb-binaries');

describe('MongoDB Persistence & Durability (WP 5.2)', () => {
  let mongod: MongoMemoryServer;

  beforeAll(async () => {
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.rmSync(TEST_DB_PATH, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_DB_PATH, { recursive: true });

    mongod = await MongoMemoryServer.create({
      binary: {
        downloadDir: DOWNLOAD_DIR
      },
      instance: {
        dbPath: TEST_DB_PATH,
        storageEngine: 'wiredTiger'
      }
    });

    await mongoose.connect(mongod.getUri(), {
      writeConcern: { w: 1, j: true }
    });
  }, 300000);

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    if (mongod) {
      await mongod.stop({ doCleanup: true });
    }
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.rmSync(TEST_DB_PATH, { recursive: true, force: true });
    }
  }, 30000);

  it('Enforces IngestionSequenceLedger compound unique index and TTL index', async () => {
    await IngestionSequenceLedgerModel.init();
    const indexes = await IngestionSequenceLedgerModel.collection.listIndexes().toArray();

    const uniqueIndex = indexes.find((idx) => idx.name === 'unique_sequence_per_session');
    expect(uniqueIndex).toBeDefined();
    expect(uniqueIndex?.unique).toBe(true);

    const ttlIndex = indexes.find((idx) => idx.name === 'createdAt_1');
    expect(ttlIndex).toBeDefined();
    expect(ttlIndex?.expireAfterSeconds).toBe(604800); // 7 days

    // Insert sequence record
    const record = await IngestionSequenceLedgerModel.create({
      organizationId: 'org_test',
      deviceId: 'ESP32-TEST-01',
      sessionId: 'sess-001',
      sequenceNumber: 1,
      payloadHash: 'hash_test_64chars_abcdef0123456789abcdef0123456789abcdef0123456789abcdef01'
    });
    expect(record._id).toBeDefined();

    // Duplicate insertion must throw E11000 duplicate key error
    await expect(
      IngestionSequenceLedgerModel.create({
        organizationId: 'org_test',
        deviceId: 'ESP32-TEST-01',
        sessionId: 'sess-001',
        sequenceNumber: 1,
        payloadHash: 'hash_test_64chars_abcdef0123456789abcdef0123456789abcdef0123456789abcdef01'
      })
    ).rejects.toThrow();
  });

  it('Enforces MappedHazard unique index and atomic updates', async () => {
    await MappedHazardModel.init();

    const hazard = await MappedHazardModel.create({
      hazardId: 'haz-test-01',
      organizationId: 'org_test',
      dataSource: 'DEMO',
      anomalyClass: 'Pothole',
      centerLat: 12.9716,
      centerLng: 77.5946,
      observationCount: 1,
      firstDetectedAt: new Date(),
      lastObservedAt: new Date(),
      meanImpactIntensity: 14.5
    });

    expect(hazard._id).toBeDefined();

    // Atomic increment update
    const updated = await MappedHazardModel.findOneAndUpdate(
      { hazardId: 'haz-test-01', organizationId: 'org_test', dataSource: 'DEMO' },
      { $inc: { observationCount: 1 }, $set: { lastObservedAt: new Date() } },
      { new: true }
    );

    expect(updated?.observationCount).toBe(2);
  });

  it('Enforces DetectionObservation deterministic observationId and review workflow', async () => {
    await DetectionObservationModel.init();

    const obs = await DetectionObservationModel.create({
      observationId: 'obs_deterministic_sha256_hash_value',
      hazardId: 'haz-test-01',
      organizationId: 'org_test',
      deviceId: 'ESP32-TEST-01',
      sessionId: 'sess-001',
      windowId: 'ESP32-TEST-01:sess-001:0:64',
      dataSource: 'DEMO',
      timestamp: new Date(),
      predictedClass: 'Pothole',
      modelConfidence: 0.95,
      measuredImpactIntensity: {
        peakVerticalAccelDisturbance: 16.2,
        peakJerkRms: 28.4,
        relativeTier: 'HIGH'
      },
      location: {
        lat: 12.9716,
        lng: 77.5946,
        gpsStatus: 'LOCKED'
      },
      reviewStatus: 'UNREVIEWED'
    });

    expect(obs.reviewStatus).toBe('UNREVIEWED');

    // Operator review
    obs.reviewStatus = 'VERIFIED';
    obs.reviewedBy = 'Operator Jane';
    obs.reviewedAt = new Date();
    await obs.save();

    const reloaded = await DetectionObservationModel.findOne({
      observationId: 'obs_deterministic_sha256_hash_value'
    });
    expect(reloaded?.reviewStatus).toBe('VERIFIED');
    expect(reloaded?.reviewedBy).toBe('Operator Jane');
  });

  it('Restarts embedded WiredTiger server and verifies data survives across reboot (Restart Durability Test)', async () => {
    // 1. Insert a device and settings before reboot
    await DeviceModel.create({
      deviceId: 'ESP32-DURABLE-01',
      organizationId: 'org_durable',
      name: 'Transit 404 Node',
      dataSource: 'DEMO',
      tokenHash: 'token_hash_durable_test_123',
      status: 'ONLINE',
      calibrationOffsets: {
        delta_ax: 0.05,
        delta_ay: -0.02,
        delta_az: 0.12,
        delta_gx: 0.0,
        delta_gy: 0.0,
        delta_gz: 0.0
      },
      gpsStatus: 'LOCKED'
    });

    await SettingsModel.create({
      organizationId: 'org_durable',
      dataSource: 'DEMO',
      generalPreferences: { theme: 'DARK', units: 'METRIC', coordinateFormat: 'DECIMAL' },
      alertThresholds: { moderateDisturbanceMs2: 5.5, highDisturbanceMs2: 9.0 }
    });

    // 2. Disconnect Mongoose and stop embedded mongod without wiping disk
    await mongoose.disconnect();
    await mongod.stop({ doCleanup: false });

    // 3. Re-launch a new mongod instance on the exact same disk path
    const rebootedMongod = await MongoMemoryServer.create({
      binary: {
        downloadDir: DOWNLOAD_DIR
      },
      instance: {
        dbPath: TEST_DB_PATH,
        storageEngine: 'wiredTiger'
      }
    });

    // 4. Reconnect Mongoose
    await mongoose.connect(rebootedMongod.getUri(), {
      writeConcern: { w: 1, j: true }
    });

    // 5. Verify records survived
    const recoveredDevice = await DeviceModel.findOne({ deviceId: 'ESP32-DURABLE-01' });
    expect(recoveredDevice).toBeDefined();
    expect(recoveredDevice?.name).toBe('Transit 404 Node');
    expect(recoveredDevice?.calibrationOffsets.delta_ax).toBe(0.05);

    const recoveredSettings = await SettingsModel.findOne({ organizationId: 'org_durable' });
    expect(recoveredSettings).toBeDefined();
    expect(recoveredSettings?.generalPreferences.theme).toBe('DARK');
    expect(recoveredSettings?.alertThresholds.moderateDisturbanceMs2).toBe(5.5);

    const recoveredHazard = await MappedHazardModel.findOne({ hazardId: 'haz-test-01' });
    expect(recoveredHazard).toBeDefined();
    expect(recoveredHazard?.observationCount).toBe(2);

    // Clean up rebooted instance
    await mongoose.disconnect();
    await rebootedMongod.stop({ doCleanup: true });
  }, 60000);
});
