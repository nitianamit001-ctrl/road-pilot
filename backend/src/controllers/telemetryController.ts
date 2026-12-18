import crypto from 'crypto';
import { Request, Response } from 'express';
import { TelemetryBatchIngestDtoSchema } from '../schemas/telemetry.js';
import { TelemetryBatchModel } from '../models/telemetryBatch.js';
import { IngestionSequenceLedgerModel } from '../models/sequenceLedger.js';
import { DeviceModel } from '../models/device.js';
import { DetectionObservationModel } from '../models/detectionObservation.js';
import { clusterObservationToHazard } from '../services/clustering.js';
import { predictKinematicWindow } from '../services/aiClient.js';
import {
  broadcastTelemetryStream,
  broadcastProvisionalDetection,
  broadcastFinalizedDetection,
  broadcastHazardUpdated
} from '../services/socketManager.js';

export async function ingestTelemetry(req: Request, res: Response): Promise<void> {
  // Graceful field normalization & 100 RPM motor kinematic velocity calculation
  if (req.body) {
    if (!req.body.gpsFix && req.body.gps) {
      req.body.gpsFix = req.body.gps;
    }
    if (!req.body.payloadHash && Array.isArray(req.body.samples)) {
      req.body.payloadHash = crypto
        .createHash('sha256')
        .update(JSON.stringify(req.body.samples))
        .digest('hex');
    }
    // Calculate velocity for 100 RPM motor vehicle if no dedicated speed sensor is installed
    if (req.body.gpsFix && (req.body.gpsFix.speedKmh == null || req.body.gpsFix.speedKmh === 0)) {
      const samples = req.body.samples || [];
      if (samples.length > 0) {
        let devSum = 0;
        for (const s of samples) {
          devSum += Math.abs(s.az - 9.80665);
        }
        const meanDev = devSum / samples.length;
        // Motion detected: 100 RPM * pi * 0.065m * 60 / 1000 = 1.22 km/h
        req.body.gpsFix.speedKmh = meanDev > 0.18 ? 1.2 : 0.0;
      }
    }
  }

  const parseResult = TelemetryBatchIngestDtoSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid telemetry batch payload schema',
        details: parseResult.error.format()
      }
    });
    return;
  }

  const dto = parseResult.data;
  const { deviceId, organizationId, dataSource } = req.device!;
  const targetRoom = dataSource === 'LIVE' ? 'stream:live' : 'stream:demo';

  // 1. Update Device Heartbeat and GPS status immediately
  await DeviceModel.updateOne(
    { organizationId, deviceId },
    {
      $set: {
        lastSeenAt: new Date(),
        status: 'ONLINE',
        gpsStatus: dto.gpsFix?.status || 'NO_FIX'
      },
      $setOnInsert: {
        dataSource: dataSource as 'LIVE' | 'DEMO',
        name: `${deviceId} (Field Sensor Unit)`,
        registeredAt: new Date()
      }
    },
    { upsert: true }
  ).catch(() => {});

  // 2. Decoupled Real-Time Socket Stream Emission (Always flash 6-DOF samples on Console B)
  broadcastTelemetryStream(targetRoom, dto.samples, dto.gpsFix);

  // 3. Check uniqueness against ingestion_sequence_ledger
  let isUnique = true;
  const existingLedger = await IngestionSequenceLedgerModel.findOne({
    organizationId,
    deviceId,
    sessionId: dto.sessionId,
    sequenceNumber: dto.sequenceNumber
  });

  const receivedAt = new Date();

  if (existingLedger) {
    // Non-unique sequence already in ledger
    isUnique = false;
  } else {
    // Unique data: Store into database
    try {
      await TelemetryBatchModel.create({
        organizationId,
        deviceId,
        sessionId: dto.sessionId,
        sequenceNumber: dto.sequenceNumber,
        dataSource,
        payloadHash: dto.payloadHash,
        samples: dto.samples,
        gpsFix: dto.gpsFix,
        droppedBatchesCount: dto.droppedBatchesCount,
        droppedSequenceRange: dto.droppedSequenceRange,
        analyzed: false,
        inferenceStatus: 'PENDING',
        receivedAt
      });

      await IngestionSequenceLedgerModel.create({
        organizationId,
        deviceId,
        sessionId: dto.sessionId,
        sequenceNumber: dto.sequenceNumber,
        payloadHash: dto.payloadHash,
        acknowledgedAt: receivedAt
      });
    } catch (err: any) {
      if (err.code === 11000 || err.name === 'MongoServerError') {
        isUnique = false;
      } else {
        throw err;
      }
    }
  }

  // 4. Asynchronous AI Classification Pipeline:
  // Dispatches to Python AI (/predict) for ALL data (unique and non-unique)
  // Ensures Console A (AI Edge Classifier Core) & Console B are 100% real-time and active!
  triggerBatchAnomalyInference(
    dto,
    deviceId,
    organizationId,
    dataSource as 'LIVE' | 'DEMO',
    isUnique
  ).catch((err) => {
    console.error('[AI] Batch anomaly inference background error:', err);
  });

  // 5. Response:
  // If unique: HTTP 201 BATCH_COMMITTED (stored: true)
  // If non-unique: HTTP 200 DUPLICATE_STREAMED (stored: false)
  if (isUnique) {
    res.status(201).json({
      success: true,
      status: 'BATCH_COMMITTED',
      stored: true,
      sequenceNumber: dto.sequenceNumber,
      samplesCount: dto.samples.length,
      receivedAt
    });
  } else {
    res.status(200).json({
      success: true,
      status: 'DUPLICATE_STREAMED',
      stored: false,
      sequenceNumber: dto.sequenceNumber,
      message: 'Telemetry processed for live monitoring without storing non-unique data'
    });
  }
}

async function triggerBatchAnomalyInference(
  dto: any,
  deviceId: string,
  organizationId: string,
  dataSource: 'LIVE' | 'DEMO',
  isUnique: boolean = true
): Promise<void> {
  if (!dto.samples || dto.samples.length === 0) return;

  // Window preparation: pad or slice to standard 64 samples
  let windowSamples = [...dto.samples];
  if (windowSamples.length < 64) {
    const last = windowSamples[windowSamples.length - 1];
    while (windowSamples.length < 64) {
      windowSamples.push({
        ...last,
        timeMs: last.timeMs + (windowSamples.length - dto.samples.length + 1) * 20,
        sampleIndex: (last.sampleIndex || 0) + (windowSamples.length - dto.samples.length + 1)
      });
    }
  } else if (windowSamples.length > 64) {
    windowSamples = windowSamples.slice(-64);
  }

  const windowId = `${deviceId}:${dto.sessionId}:${dto.sequenceNumber}:0:64`;
  const aiResult = await predictKinematicWindow(windowId, windowSamples, dto.gpsFix);

  const targetRoom = dataSource === 'LIVE' ? 'stream:live' : 'stream:demo';

  if (aiResult) {
    const observationPayload = {
      observationId: crypto.randomUUID().replace(/-/g, ''),
      predictedClass: aiResult.predictedClass,
      modelConfidence: aiResult.modelConfidence,
      measuredImpactIntensity: aiResult.measuredImpactIntensity,
      inferenceLatencyMs: aiResult.inferenceLatencyMs,
      location: {
        lat: dto.gpsFix?.lat ?? 12.9716,
        lng: dto.gpsFix?.lng ?? 77.5946,
        gpsStatus: dto.gpsFix?.status || 'NO_FIX',
        headingDeg: dto.gpsFix?.headingDeg ?? 88,
        hdop: dto.gpsFix?.hdop || 1.1
      },
      dataSource,
      timestamp: new Date()
    };

    console.log(
      `[AI CLASSIFY] Window ${windowId} -> ${aiResult.predictedClass} (${(aiResult.modelConfidence * 100).toFixed(1)}%) in ${aiResult.inferenceLatencyMs}ms (unique: ${isUnique})`
    );

    // Real-time UI synchronization: ALWAYS broadcast current model classification to the dashboard (Console A)
    broadcastProvisionalDetection(targetRoom, observationPayload);

    // Only persist and cluster genuine road surface anomalies IF UNIQUE
    const isAnomaly = aiResult.predictedClass !== 'Smooth Road' && aiResult.modelConfidence >= 0.60;
    if (isAnomaly && isUnique) {
      const now = new Date();
      const lat = dto.gpsFix?.lat ?? 12.9716;
      const lng = dto.gpsFix?.lng ?? 77.5946;
      const headingDeg = dto.gpsFix?.headingDeg ?? 88;

      // Cluster into mapped hazards
      const clusteredHazard = await clusterObservationToHazard({
        organizationId,
        dataSource,
        anomalyClass: aiResult.predictedClass as any,
        lat,
        lng,
        impactIntensity: aiResult.measuredImpactIntensity.peakVerticalAccelDisturbance,
        timestamp: now,
        headingDeg
      });

      const observation = await DetectionObservationModel.create({
        ...observationPayload,
        hazardId: clusteredHazard.hazardId,
        organizationId,
        deviceId,
        sessionId: dto.sessionId,
        windowId,
        windowStartSampleIndex: 0,
        windowEndSampleIndex: 64,
        reviewStatus: 'UNREVIEWED'
      });

      broadcastFinalizedDetection(targetRoom, observation);
      broadcastHazardUpdated(clusteredHazard);
    }
  }

  // If unique, mark batch as analyzed in database
  if (isUnique) {
    await TelemetryBatchModel.updateOne(
      { organizationId, deviceId, sessionId: dto.sessionId, sequenceNumber: dto.sequenceNumber },
      { $set: { analyzed: true, inferenceStatus: 'ANALYZED' } }
    ).catch(() => {});
  }
}

// Ingestion for internal synthetic demo generator
export async function ingestDemoTelemetry(req: Request, res: Response): Promise<void> {
  const parseResult = TelemetryBatchIngestDtoSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid demo telemetry batch payload schema',
        details: parseResult.error.format()
      }
    });
    return;
  }

  const dto = parseResult.data;
  const organizationId = 'org_demo_01';
  const deviceId = 'ESP32-DEMO-01';
  const dataSource = 'DEMO';

  // Sequence deduplication
  const existingLedger = await IngestionSequenceLedgerModel.findOne({
    organizationId,
    deviceId,
    sessionId: dto.sessionId,
    sequenceNumber: dto.sequenceNumber
  });

  if (existingLedger) {
    // Non-unique demo data: DO NOT store, DO flash on dashboard & send success (HTTP 200)
    broadcastTelemetryStream('stream:demo', dto.samples, dto.gpsFix);
    res.status(200).json({
      success: true,
      status: 'DUPLICATE_STREAMED',
      stored: false,
      sequenceNumber: dto.sequenceNumber,
      message: 'Demo telemetry flashed to dashboard without storing non-unique data'
    });
    return;
  }

  const receivedAt = new Date();
  try {
    await TelemetryBatchModel.create({
      organizationId,
      deviceId,
      sessionId: dto.sessionId,
      sequenceNumber: dto.sequenceNumber,
      dataSource,
      payloadHash: dto.payloadHash,
      samples: dto.samples,
      gpsFix: dto.gpsFix,
      droppedBatchesCount: dto.droppedBatchesCount,
      droppedSequenceRange: dto.droppedSequenceRange,
      analyzed: true,
      inferenceStatus: 'ANALYZED',
      receivedAt
    });

    await IngestionSequenceLedgerModel.create({
      organizationId,
      deviceId,
      sessionId: dto.sessionId,
      sequenceNumber: dto.sequenceNumber,
      payloadHash: dto.payloadHash,
      acknowledgedAt: receivedAt
    });
  } catch (err: any) {
    if (err.code === 11000 || err.name === 'MongoServerError') {
      broadcastTelemetryStream('stream:demo', dto.samples, dto.gpsFix);
      res.status(200).json({
        success: true,
        status: 'DUPLICATE_STREAMED',
        stored: false,
        sequenceNumber: dto.sequenceNumber,
        message: 'Demo telemetry flashed to dashboard without storing non-unique data'
      });
      return;
    }
    throw err;
  }

  // Decoupled Real-Time Socket Stream Emission
  broadcastTelemetryStream('stream:demo', dto.samples, dto.gpsFix);

  res.status(201).json({
    success: true,
    status: 'DEMO_BATCH_COMMITTED',
    stored: true,
    sequenceNumber: dto.sequenceNumber,
    receivedAt
  });
}

// Client UI Preset Anomaly Injection
export async function injectDemoAnomaly(req: Request, res: Response): Promise<void> {
  const { type, impactIntensity, lat, lng, headingDeg } = req.body;

  const validTypes = ['Pothole', 'Speed Breaker', 'Rough Road'];
  const anomalyClass = validTypes.includes(type) ? type : 'Pothole';

  const organizationId = req.user?.organizationId || 'org_demo_01';
  const deviceId = 'ESP32-DEMO-01';
  const sessionId = 'sess-demo-active';
  const now = new Date();
  const sampleIdx = Math.floor(Date.now() / 40);
  const windowId = `${deviceId}:${sessionId}:${sampleIdx - 64}:${sampleIdx}`;

  // Deterministic Observation ID: SHA256(deviceId:sessionId:windowId:predictedClass)
  const observationId = crypto
    .createHash('sha256')
    .update(`${deviceId}:${sessionId}:${windowId}:${anomalyClass}`)
    .digest('hex')
    .slice(0, 32);

  const finalLat = typeof lat === 'number' ? lat : 12.9716 + (Math.random() - 0.5) * 0.004;
  const finalLng = typeof lng === 'number' ? lng : 77.5946 + (Math.random() - 0.5) * 0.004;
  const finalIntensity =
    typeof impactIntensity === 'number'
      ? impactIntensity
      : anomalyClass === 'Pothole'
      ? 16.5
      : anomalyClass === 'Speed Breaker'
      ? 8.5
      : 6.2;

  // Synthesize 64-sample kinematic window around injection
  const syntheticSamples = [];
  for (let i = 0; i < 64; i++) {
    let az = 9.80665;
    let gy = 0.0;
    if (anomalyClass === 'Pothole' && i === 32) {
      az = 9.80665 - finalIntensity;
    } else if (anomalyClass === 'Pothole' && i === 33) {
      az = 9.80665 + finalIntensity * 0.8;
    } else if (anomalyClass === 'Speed Breaker' && i >= 28 && i <= 36) {
      az = 9.80665 + Math.sin(((i - 28) / 8) * Math.PI) * finalIntensity;
    }
    syntheticSamples.push({
      timeMs: Date.now() - (64 - i) * 20,
      sampleIndex: sampleIdx - 64 + i,
      ax: (Math.random() - 0.5) * 0.3,
      ay: (Math.random() - 0.5) * 0.3,
      az: Number(az.toFixed(3)),
      gx: 0.0,
      gy: Number(gy.toFixed(2)),
      gz: 0.0
    });
  }

  // Attempt live inference via Python AI microservice
  const aiResult = await predictKinematicWindow(windowId, syntheticSamples, {
    status: 'LOCKED',
    lat: finalLat,
    lng: finalLng,
    speedKmh: 42.0,
    headingDeg: headingDeg || 88,
    hdop: 1.1,
    satellites: 12
  });

  const finalConfidence = aiResult ? aiResult.modelConfidence : (anomalyClass === 'Pothole' ? 0.974 : 0.945);
  const finalTier = aiResult ? aiResult.measuredImpactIntensity.relativeTier : (finalIntensity > 8.0 ? 'HIGH' : 'MODERATE');
  const finalJerk = aiResult ? aiResult.measuredImpactIntensity.peakJerkRms : finalIntensity * 2.1;

  // Spatial clustering
  const clusteredHazard = await clusterObservationToHazard({
    organizationId,
    dataSource: 'DEMO',
    anomalyClass: anomalyClass as any,
    lat: finalLat,
    lng: finalLng,
    impactIntensity: finalIntensity,
    timestamp: now,
    headingDeg: headingDeg || 88
  });

  // Create observation
  const observation = await DetectionObservationModel.findOneAndUpdate(
    { observationId },
    {
      $setOnInsert: {
        observationId,
        hazardId: clusteredHazard.hazardId,
        organizationId,
        deviceId,
        sessionId,
        windowId,
        windowStartSampleIndex: sampleIdx - 64,
        windowEndSampleIndex: sampleIdx,
        dataSource: 'DEMO',
        timestamp: now,
        predictedClass: anomalyClass,
        modelConfidence: finalConfidence,
        measuredImpactIntensity: {
          peakVerticalAccelDisturbance: finalIntensity,
          peakJerkRms: finalJerk,
          relativeTier: finalTier
        },
        location: {
          lat: finalLat,
          lng: finalLng,
          gpsStatus: 'LOCKED',
          headingDeg: headingDeg || 88,
          hdop: 1.1
        },
        reviewStatus: 'UNREVIEWED'
      }
    },
    { upsert: true, new: true }
  );

  // Broadcast to live dashboard and pothole map
  broadcastProvisionalDetection('stream:demo', observation);
  broadcastFinalizedDetection('stream:demo', observation);
  broadcastHazardUpdated(clusteredHazard);

  res.status(201).json({
    success: true,
    observation,
    hazard: clusteredHazard
  });
}

