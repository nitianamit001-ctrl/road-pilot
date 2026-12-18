import { Router } from 'express';
import { authRouter } from './authRoutes.js';
import { telemetryRouter } from './telemetryRoutes.js';
import { dashboardRouter } from './dashboardRoutes.js';
import { detectionsRouter } from './detectionsRoutes.js';
import { hazardsRouter } from './hazardsRoutes.js';
import { devicesRouter } from './devicesRoutes.js';
import { settingsRouter } from './settingsRoutes.js';
import { exportRouter } from './exportRoutes.js';
import { checkAiServiceHealth } from '../services/aiClient.js';
import { getLocalNetworkInfo } from '../utils/network.js';
import { env } from '../config/env.js';

export const apiRouter = Router();

apiRouter.get('/', (_req, res) => {
  res.status(200).json({
    name: 'RoadPilot Core Ingestion & Telemetry API',
    version: '1.0.0'
  });
});

// Dynamic runtime network discovery (eliminates hardcoded LAN IPs in frontend)
apiRouter.get('/network-info', (_req, res) => {
  res.status(200).json({
    success: true,
    data: getLocalNetworkInfo()
  });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/telemetry', telemetryRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/detections', detectionsRouter);
apiRouter.use('/hazards', hazardsRouter);
apiRouter.use('/devices', devicesRouter);
apiRouter.use('/settings', settingsRouter);
apiRouter.use('/export', exportRouter);

// Model metadata endpoint for Screen 4 (AI Analytics)
apiRouter.get('/models/active', async (_req, res) => {
  const aiHealth = await checkAiServiceHealth();

  res.status(200).json({
    success: true,
    data: {
      modelId: 'model-rf-edge-v1.0.0',
      modelVersion: '1.0.0',
      modelType: 'RandomForestClassifier (100 Estimators)',
      featuresCount: 16,
      quantization: 'INT8 Quantized (Xtensa Arena 28KB)',
      classes: ['Smooth Road', 'Pothole', 'Speed Breaker', 'Rough Road'],
      metrics: {
        macroF1: 0.892,
        anomalyRecall: 0.88,
        falseAlarmRatePerKm: 0.038,
        averageLatencyMs: 4.09
      },
      evaluationNotice:
        'All performance metrics represent simulated calibration placeholders pending physical road recording corpus in Stage 7.',
      aiMicroservice: {
        status: aiHealth.available ? 'CONNECTED' : 'STANDALONE_FALLBACK',
        serviceUrl: env.AI_SERVICE_URL,
        details: aiHealth.details || null
      }
    }
  });
});
