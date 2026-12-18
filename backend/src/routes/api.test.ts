import path from 'path';
import fs from 'fs';
import http from 'http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { DeviceModel } from '../models/device.js';
import { DetectionObservationModel } from '../models/detectionObservation.js';
import { MappedHazardModel } from '../models/mappedHazard.js';
import { TelemetryBatchModel } from '../models/telemetryBatch.js';
import { IngestionSequenceLedgerModel } from '../models/sequenceLedger.js';

const TEST_DB_PATH = path.resolve(process.cwd(), '.mongo-test-api-data');
const DOWNLOAD_DIR = path.resolve(process.cwd(), '../mongodb-binaries');

describe('Ingestion Pipeline & REST APIs (WP 5.3)', () => {
  let mongod: MongoMemoryServer;
  let server: http.Server;
  let baseUrl: string;

  let demoToken: string;
  let adminToken: string;
  let deviceApiKey: string;
  let createdObsId: string;

  beforeAll(async () => {
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.rmSync(TEST_DB_PATH, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_DB_PATH, { recursive: true });

    mongod = await MongoMemoryServer.create({
      binary: { downloadDir: DOWNLOAD_DIR },
      instance: { dbPath: TEST_DB_PATH, storageEngine: 'wiredTiger' }
    });

    await mongoose.connect(mongod.getUri(), {
      writeConcern: { w: 1, j: true }
    });

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  }, 120000);

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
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

  // 1. Authentication Tests
  it('POST /auth/demo-login returns DEMO_VIEWER JWT', async () => {
    const res = await fetch(`${baseUrl}/auth/demo-login`, { method: 'POST' });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.token).toBeDefined();
    expect(body.user.role).toBe('DEMO_VIEWER');
    demoToken = body.token;
  });

  it('POST /auth/login returns ADMIN JWT with valid credentials', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'RoadPilot2026!' })
    });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.token).toBeDefined();
    expect(body.user.role).toBe('ADMIN');
    adminToken = body.token;
  });

  // 2. Device Registration & RBAC
  it('POST /devices creates new device and returns secret token (ADMIN only)', async () => {
    // Attempt with DEMO_VIEWER -> Expect 403 Forbidden
    const deniedRes = await fetch(`${baseUrl}/devices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${demoToken}`
      },
      body: JSON.stringify({ deviceId: 'ESP32-TEST-HW01', name: 'Fleet Test Van #01', dataSource: 'LIVE' })
    });
    expect(deniedRes.status).toBe(403);

    // Attempt with ADMIN -> Expect 201 Created
    const res = await fetch(`${baseUrl}/devices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ deviceId: 'ESP32-TEST-HW01', name: 'Fleet Test Van #01', dataSource: 'LIVE' })
    });
    expect(res.status).toBe(201);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.deviceId).toBe('ESP32-TEST-HW01');
    expect(body.data.token).toMatch(/^rpd_live_/);
    deviceApiKey = body.data.token;
  });

  // 3. Telemetry Ingestion & Sequence Deduplication
  it('POST /telemetry ingests valid batch with X-Device-Token (HTTP 201)', async () => {
    const validHash = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f01234';
    const batchPayload = {
      sessionId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      sequenceNumber: 101,
      payloadHash: validHash,
      samples: [
        { timeMs: 1000, ax: 0.1, ay: 0.2, az: 9.81, gx: 0.0, gy: 0.0, gz: 0.0 },
        { timeMs: 1020, ax: 0.15, ay: 0.22, az: 9.85, gx: 0.1, gy: -0.1, gz: 0.0 }
      ],
      gpsFix: {
        status: 'LOCKED',
        lat: 12.9716,
        lng: 77.5946,
        speedKmh: 42.5
      }
    };

    const res = await fetch(`${baseUrl}/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Token': deviceApiKey
      },
      body: JSON.stringify(batchPayload)
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.status).toBe('BATCH_COMMITTED');
    expect(body.sequenceNumber).toBe(101);

    // Verify stored in MongoDB
    const storedBatch = await TelemetryBatchModel.findOne({ sequenceNumber: 101 });
    expect(storedBatch).toBeDefined();
    expect(storedBatch?.deviceId).toBe('ESP32-TEST-HW01');

    const storedLedger = await IngestionSequenceLedgerModel.findOne({ sequenceNumber: 101 });
    expect(storedLedger).toBeDefined();
  });

  it('POST /telemetry handles duplicate sequence with identical hash (HTTP 200 DUPLICATE_ACKNOWLEDGED)', async () => {
    const validHash = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f01234';
    const identicalPayload = {
      sessionId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      sequenceNumber: 101,
      payloadHash: validHash,
      samples: [{ timeMs: 1000, ax: 0.1, ay: 0.2, az: 9.81, gx: 0, gy: 0, gz: 0 }],
      gpsFix: { status: 'LOCKED', lat: 12.9716, lng: 77.5946, speedKmh: 42.5 }
    };

    const res = await fetch(`${baseUrl}/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Token': deviceApiKey
      },
      body: JSON.stringify(identicalPayload)
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.status).toBe('DUPLICATE_STREAMED');
    expect(body.stored).toBe(false);
  });

  it('POST /telemetry handles duplicate sequence with mismatched hash without error (HTTP 200 DUPLICATE_STREAMED)', async () => {
    const conflictingHash = 'f0e1d2c3b4a59876543210fedcba9876543210fedcba9876543210fedcba9876';
    const conflictingPayload = {
      sessionId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
      sequenceNumber: 101,
      payloadHash: conflictingHash,
      samples: [{ timeMs: 1000, ax: 0.1, ay: 0.2, az: 9.81, gx: 0, gy: 0, gz: 0 }],
      gpsFix: { status: 'LOCKED', lat: 12.9716, lng: 77.5946, speedKmh: 42.5 }
    };

    const res = await fetch(`${baseUrl}/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Token': deviceApiKey
      },
      body: JSON.stringify(conflictingPayload)
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.status).toBe('DUPLICATE_STREAMED');
    expect(body.stored).toBe(false);
  });

  // 4. Preset Anomaly Injection & Spatial Clustering
  it('POST /telemetry/inject-anomaly clusters observation into MappedHazard (HTTP 201)', async () => {
    const res = await fetch(`${baseUrl}/telemetry/inject-anomaly`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${demoToken}`
      },
      body: JSON.stringify({
        type: 'Pothole',
        impactIntensity: 18.2,
        lat: 12.97165,
        lng: 77.59465,
        headingDeg: 88
      })
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.observation.predictedClass).toBe('Pothole');
    expect(body.observation.reviewStatus).toBe('UNREVIEWED');
    expect(body.hazard).toBeDefined();

    createdObsId = body.observation.observationId;
  });

  // 5. Dashboard Summary Query
  it('GET /dashboard/summary returns KPIs with roadHealthScore: null', async () => {
    const res = await fetch(`${baseUrl}/dashboard/summary`, {
      headers: { Authorization: `Bearer ${demoToken}` }
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.kpis.roadHealthScore).toBeNull();
    expect(body.data.kpis.roadHealthStatus).toBe('Not available in Release 1');
    expect(body.data.kpis.potholesDetected).toBeGreaterThan(0);
  });

  // 6. Hazards Query
  it('GET /hazards returns clustered road anomalies', async () => {
    const res = await fetch(`${baseUrl}/hazards`, {
      headers: { Authorization: `Bearer ${demoToken}` }
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  // 7. Detection History & Review Workflow
  it('PATCH /detections/:id/review updates review status (OPERATOR/ADMIN only)', async () => {
    // Attempt with DEMO_VIEWER -> Expect 403 Forbidden
    const deniedRes = await fetch(`${baseUrl}/detections/${createdObsId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${demoToken}`
      },
      body: JSON.stringify({ reviewStatus: 'VERIFIED', reviewNotes: 'Inspected by booth tester' })
    });
    expect(deniedRes.status).toBe(403);

    // Attempt with ADMIN -> Expect 200 OK
    const res = await fetch(`${baseUrl}/detections/${createdObsId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ reviewStatus: 'VERIFIED', reviewNotes: 'Verified impact cavity' })
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.reviewStatus).toBe('VERIFIED');
    expect(body.data.reviewedBy).toBe('admin-01');

    // Verify persisted in MongoDB
    const doc = await DetectionObservationModel.findOne({ observationId: createdObsId });
    expect(doc?.reviewStatus).toBe('VERIFIED');
  });

  // 8. Device Calibration Command
  it('POST /devices/:id/calibrate triggers static calibration (ADMIN only)', async () => {
    const res = await fetch(`${baseUrl}/devices/ESP32-TEST-HW01/calibrate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ action: 'START_STATIC_CALIBRATION', durationSeconds: 2.0 })
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('CALIBRATION_SUCCESS');
    expect(body.data.calibrationOffsets.calibratedAt).toBeDefined();
  });

  // 9. Model Metadata & AI Microservice Status (Screen 4)
  it('GET /models/active returns synthetic model metadata with evaluationNotice', async () => {
    const res = await fetch(`${baseUrl}/models/active`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.featuresCount).toBe(16);
    expect(body.data.classes).toContain('Pothole');
    expect(body.data.evaluationNotice).toContain('simulated calibration placeholders');
    expect(body.data.aiMicroservice).toBeDefined();
    expect(body.data.aiMicroservice.serviceUrl).toBe('http://127.0.0.1:5001');
  });

  // 10. Device Token Lifecycle (Generate & Revoke)
  it('POST /devices/:id/token generates new token and POST /devices/:id/revoke disables it (ADMIN only)', async () => {
    // Generate token
    const tokenRes = await fetch(`${baseUrl}/devices/ESP32-TEST-HW01/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });
    expect(tokenRes.status).toBe(200);
    const tokenBody = await tokenRes.json();
    expect(tokenBody.success).toBe(true);
    expect(tokenBody.data.token).toMatch(/^rpd_live_/);

    // Revoke token
    const revokeRes = await fetch(`${baseUrl}/devices/ESP32-TEST-HW01/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });
    expect(revokeRes.status).toBe(200);
    const revokeBody = await revokeRes.json();
    expect(revokeBody.status).toBe('TOKEN_REVOKED');
  });

  // 11. Telemetry CSV Export API
  it('POST /export/telemetry exports CSV for ADMIN and rejects DEMO_VIEWER with HTTP 403', async () => {
    // DEMO_VIEWER forbidden
    const deniedRes = await fetch(`${baseUrl}/export/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${demoToken}`
      }
    });
    expect(deniedRes.status).toBe(403);

    // ADMIN authorized
    const res = await fetch(`${baseUrl}/export/telemetry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ limit: 10 })
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const text = await res.text();
    expect(text).toContain('timeMs,sampleIndex,ax,ay,az');
  });

  // 12. Settings PUT and demo-reset alias
  it('PUT /settings and POST /settings/demo-reset update preferences and clear demo records', async () => {
    const putRes = await fetch(`${baseUrl}/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        generalPreferences: { theme: 'DARK', units: 'IMPERIAL' },
        alertThresholds: { moderateDisturbanceMs2: 5.5, highDisturbanceMs2: 10.0 }
      })
    });
    expect(putRes.status).toBe(200);
    const putBody = await putRes.json();
    expect(putBody.data.generalPreferences.theme).toBe('DARK');

    const resetRes = await fetch(`${baseUrl}/settings/demo-reset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });
    expect(resetRes.status).toBe(200);
    const resetBody = await resetRes.json();
    expect(resetBody.status).toBe('DEMO_STATE_RESET');
  });
});
