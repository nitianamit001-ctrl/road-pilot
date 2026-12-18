import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { isDbConnected } from './config/db.js';
import { apiRouter } from './routes/index.js';
import { getLocalNetworkInfo } from './utils/network.js';

export function createApp(): express.Application {
  const app = express();

  // Security & parsing middleware
  app.use(helmet());
  
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          callback(null, true);
        } else {
          callback(new Error('CORS origin denied'));
        }
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Request logger in development
  if (env.NODE_ENV !== 'test') {
    app.use((req: Request, _res: Response, next: NextFunction) => {
      const start = Date.now();
      _res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`[HTTP] ${req.method} ${req.originalUrl} ${_res.statusCode} ${duration}ms`);
      });
      next();
    });
  }

  // Root Status Endpoint for browsers and health probes
  app.get('/', (_req: Request, res: Response) => {
    const netInfo = getLocalNetworkInfo();
    res.status(200).json({
      service: 'RoadPilot API Gateway',
      status: 'ONLINE',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      webDashboard: `http://${netInfo.ip}:5173`,
      healthUrl: `http://${netInfo.ip}:${netInfo.port}/health`,
      readyUrl: `http://${netInfo.ip}:${netInfo.port}/ready`,
      apiBase: netInfo.apiBase,
      ingestUrl: netInfo.ingestUrl,
      aiServiceUrl: env.AI_SERVICE_URL
    });
  });

  // Health and Readiness Endpoints
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'UP',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      exhibitionMode: env.EXHIBITION_MODE
    });
  });

  app.get('/ready', (_req: Request, res: Response) => {
    const dbReady = isDbConnected();
    const ready = dbReady;

    res.status(ready ? 200 : 503).json({
      ready,
      timestamp: new Date().toISOString(),
      checks: {
        database: dbReady ? 'CONNECTED' : 'DISCONNECTED'
      }
    });
  });

  // API Gateway Routes (Supports both standard /api/v1 and flexible /api)
  app.use('/api/v1', apiRouter);
  app.use('/api', apiRouter);

  // 404 Handler
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.path} not found`
      }
    });
  });

  // Global Error Handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[SERVER_ERROR]', err);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message
      }
    });
  });

  return app;
}

