import { Router } from 'express';
import {
  ingestTelemetry,
  ingestDemoTelemetry,
  injectDemoAnomaly
} from '../controllers/telemetryController.js';
import { authenticateDeviceToken, authenticateUser } from '../middleware/auth.js';

export const telemetryRouter = Router();

// Device Ingestion (Hardware with X-Device-Token)
telemetryRouter.post('/', authenticateDeviceToken, ingestTelemetry);

// Synthetic Demo Ingestion (Loopback generator)
telemetryRouter.post('/demo', ingestDemoTelemetry);

// Client-triggered preset anomaly injection
telemetryRouter.post('/inject-anomaly', authenticateUser, injectDemoAnomaly);

