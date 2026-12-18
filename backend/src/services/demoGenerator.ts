import crypto from 'crypto';
import { TelemetryBatchModel } from '../models/telemetryBatch.js';
import { IngestionSequenceLedgerModel } from '../models/sequenceLedger.js';
import { DeviceModel } from '../models/device.js';
import {
  broadcastTelemetryStream,
  broadcastProvisionalDetection,
  broadcastFinalizedDetection,
  broadcastHazardUpdated
} from './socketManager.js';
import { clusterObservationToHazard } from './clustering.js';
import { DetectionObservationModel } from '../models/detectionObservation.js';

let intervalTimer: NodeJS.Timeout | null = null;
let sequenceCounter = 1000;
let tickCounter = 0;
const sessionId = 'sess-demo-autogen-' + Date.now().toString(36);

export function startDemoGenerator(): void {
  if (intervalTimer) return;

  // Ensure default demo device exists in DB
  DeviceModel.findOneAndUpdate(
    { organizationId: 'org_demo_01', deviceId: 'ESP32-DEMO-01' },
    {
      $setOnInsert: {
        organizationId: 'org_demo_01',
        deviceId: 'ESP32-DEMO-01',
        name: 'Unit-ESP32-A4 (Ford Transit #04)',
        dataSource: 'DEMO',
        tokenHash: crypto.createHash('sha256').update('rpd_demo_autogen_key').digest('hex'),
        status: 'ONLINE',
        lastSeenAt: new Date(),
        calibrationOffsets: {
          delta_ax: 0.042,
          delta_ay: -0.018,
          delta_az: 0.115,
          delta_gx: -0.002,
          delta_gy: 0.004,
          delta_gz: 0.001,
          calibratedAt: new Date()
        },
        gpsStatus: 'LOCKED'
      }
    },
    { upsert: true, new: true }
  ).exec().catch(() => {});

  // Ensure physical live hardware device exists in DB
  DeviceModel.findOneAndUpdate(
    { organizationId: 'org_demo_01', deviceId: 'ESP32-LIVE-01' },
    {
      $setOnInsert: {
        organizationId: 'org_demo_01',
        deviceId: 'ESP32-LIVE-01',
        name: 'Physical ESP32 + MPU6050 (Field Node #01)',
        dataSource: 'LIVE',
        tokenHash: crypto.createHash('sha256').update('rpd_live_hw_key').digest('hex'),
        status: 'ONLINE',
        lastSeenAt: new Date(),
        calibrationOffsets: {
          delta_ax: 0.005,
          delta_ay: -0.003,
          delta_az: 0.012,
          delta_gx: 0.001,
          delta_gy: -0.002,
          delta_gz: 0.0,
          calibratedAt: new Date()
        },
        gpsStatus: 'LOCKED'
      }
    },
    { upsert: true, new: true }
  ).exec().catch(() => {});

  intervalTimer = setInterval(async () => {
    sequenceCounter += 1;
    tickCounter += 1;
    const now = Date.now();
    const batchSeq = sequenceCounter;

    // Generate 50 samples at 50Hz (20ms each)
    const samples = [];
    const isNaturalAnomaly = tickCounter % 25 === 0; // Natural bump every ~25 seconds
    const anomalyType = tickCounter % 50 === 0 ? 'Speed Breaker' : 'Pothole';

    for (let i = 0; i < 50; i++) {
      const t = tickCounter * 50 + i;
      let ax = Math.sin(t * 0.08) * 0.22 + (Math.random() - 0.5) * 0.15;
      let ay = Math.cos(t * 0.06) * 0.18 + (Math.random() - 0.5) * 0.12;
      let az = 9.80665 + Math.sin(t * 0.25) * 0.35 + (Math.random() - 0.5) * 0.2;
      let gx = (Math.random() - 0.5) * 1.2;
      let gy = (Math.random() - 0.5) * 1.0;
      let gz = (Math.random() - 0.5) * 0.6;

      if (isNaturalAnomaly && i >= 20 && i <= 32) {
        const progress = (i - 20) / 12;
        if (anomalyType === 'Pothole') {
          az += Math.sin(progress * Math.PI) * 16.5;
          gy += Math.sin(progress * Math.PI) * 18.0;
        } else {
          az += Math.sin(progress * Math.PI) * 7.5;
          gx += Math.cos(progress * Math.PI) * 9.0;
        }
      }

      samples.push({
        timeMs: now - (50 - i) * 20,
        sampleIndex: t,
        ax: Number(ax.toFixed(3)),
        ay: Number(ay.toFixed(3)),
        az: Number(az.toFixed(3)),
        gx: Number(gx.toFixed(2)),
        gy: Number(gy.toFixed(2)),
        gz: Number(gz.toFixed(2))
      });
    }

    const payloadHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(samples))
      .digest('hex');

    const lat = 12.9716 + (tickCounter * 0.00003) % 0.01;
    const lng = 77.5946 + (tickCounter * 0.00002) % 0.01;

    try {
      // 1. Commit batch
      await TelemetryBatchModel.create({
        organizationId: 'org_demo_01',
        deviceId: 'ESP32-DEMO-01',
        sessionId,
        sequenceNumber: batchSeq,
        dataSource: 'DEMO',
        payloadHash,
        samples,
        gpsFix: {
          status: 'LOCKED',
          lat,
          lng,
          speedKmh: 45.2,
          headingDeg: 88,
          satellites: 12
        },
        analyzed: true,
        inferenceStatus: 'ANALYZED',
        receivedAt: new Date(now)
      });

      // 2. Ledger record
      await IngestionSequenceLedgerModel.create({
        organizationId: 'org_demo_01',
        deviceId: 'ESP32-DEMO-01',
        sessionId,
        sequenceNumber: batchSeq,
        payloadHash,
        acknowledgedAt: new Date(now)
      });

      // 3. Update device status
      await DeviceModel.updateOne(
        { organizationId: 'org_demo_01', deviceId: 'ESP32-DEMO-01' },
        { $set: { lastSeenAt: new Date(now), status: 'ONLINE', gpsStatus: 'LOCKED' } }
      );

      // 4. Broadcast real-time 50Hz stream to Socket.IO clients
      broadcastTelemetryStream('stream:demo', samples);

      // 5. If natural anomaly occurred, register observation & hazard
      if (isNaturalAnomaly) {
        const obsId = crypto
          .createHash('sha256')
          .update(`ESP32-DEMO-01:${sessionId}:${batchSeq}:${anomalyType}`)
          .digest('hex')
          .slice(0, 32);

        const hazard = await clusterObservationToHazard({
          organizationId: 'org_demo_01',
          dataSource: 'DEMO',
          anomalyClass: anomalyType as any,
          lat,
          lng,
          impactIntensity: anomalyType === 'Pothole' ? 16.5 : 7.5,
          timestamp: new Date(now),
          headingDeg: 88
        });

        const observation = await DetectionObservationModel.findOneAndUpdate(
          { observationId: obsId },
          {
            $setOnInsert: {
              observationId: obsId,
              hazardId: hazard.hazardId,
              organizationId: 'org_demo_01',
              deviceId: 'ESP32-DEMO-01',
              sessionId,
              windowId: `ESP32-DEMO-01:${sessionId}:${batchSeq * 50 - 64}:${batchSeq * 50}`,
              dataSource: 'DEMO',
              timestamp: new Date(now),
              predictedClass: anomalyType,
              modelConfidence: 0.965,
              measuredImpactIntensity: {
                peakVerticalAccelDisturbance: anomalyType === 'Pothole' ? 16.5 : 7.5,
                peakJerkRms: 32.4,
                relativeTier: anomalyType === 'Pothole' ? 'HIGH' : 'MODERATE'
              },
              location: {
                lat,
                lng,
                gpsStatus: 'LOCKED',
                headingDeg: 88
              },
              reviewStatus: 'UNREVIEWED'
            }
          },
          { upsert: true, new: true }
        );

        broadcastProvisionalDetection('stream:demo', observation);
        broadcastFinalizedDetection('stream:demo', observation);
        broadcastHazardUpdated(hazard);
      }
    } catch {
      // Non-fatal logging for background generator
    }
  }, 1000);
}

export function stopDemoGenerator(): void {
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}

