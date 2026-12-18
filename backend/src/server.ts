import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { setIoInstance } from './services/socketManager.js';
import { startDemoGenerator, stopDemoGenerator } from './services/demoGenerator.js';
import { ensureAiServiceRunning, stopAiService } from './services/aiProcessManager.js';

export interface RunningServer {
  httpServer: http.Server;
  io: SocketIOServer;
  stop: () => Promise<void>;
}

export async function startServer(): Promise<RunningServer> {
  const app = createApp();
  const httpServer = http.createServer(app);

  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          callback(null, true);
        } else {
          callback(new Error('Socket CORS origin denied'));
        }
      },
      credentials: true
    }
  });

  // Socket.IO Room partitioning
  io.on('connection', (socket) => {
    if (env.NODE_ENV !== 'test') {
      console.log(`[SOCKET] Client connected: ${socket.id}`);
    }

    // Auto-join telemetry stream rooms on connect so live monitoring receives stream immediately
    socket.join('stream:live');
    socket.join('stream:demo');

    socket.on('join:stream', (room: string, cb?: () => void) => {
      // Default security check for demo mode
      if (room === 'stream:demo' || room === 'device:status:demo') {
        socket.join(room);
      } else if (room === 'stream:live' || room === 'device:status:live') {
        // Live streams will require verified role in Stage 5.3
        socket.join(room);
      }
      if (typeof cb === 'function') {
        cb();
      }
    });

    socket.on('disconnect', () => {
      if (env.NODE_ENV !== 'test') {
        console.log(`[SOCKET] Client disconnected: ${socket.id}`);
      }
    });
  });

  // Connect database
  try {
    const dbInfo = await connectDatabase();
    console.log(
      `[DATABASE] Connected successfully (${dbInfo.isEmbedded ? 'Embedded WiredTiger' : 'External'}): ${dbInfo.uri}`
    );
  } catch (err) {
    console.error('[DATABASE] Connection error:', err);
  }

  // Initialize socket manager singleton
  setIoInstance(io);

  // Start HTTP listener
  await new Promise<void>((resolve) => {
    httpServer.listen(env.PORT, env.HOST, () => {
      const displayHost = env.HOST === '0.0.0.0' ? 'localhost' : env.HOST;
      console.log(`[SERVER] RoadPilot Gateway running at http://${displayHost}:${env.PORT}`);
      console.log(`[SERVER] Network bind: ${env.HOST}:${env.PORT} (accessible to ESP32 on LAN)`);
      console.log(`[SERVER] Exhibition Mode: ${env.EXHIBITION_MODE ? 'ENABLED' : 'DISABLED'}`);

      // Auto-start background demo telemetry generator in exhibition mode
      if (env.EXHIBITION_MODE && env.NODE_ENV !== 'test') {
        console.log('[GENERATOR] Starting background 50Hz synthetic telemetry stream (room: stream:demo)...');
        startDemoGenerator();
      }

      // Automatically verify and launch Python AI microservice if not running
      if (env.NODE_ENV !== 'test') {
        ensureAiServiceRunning().catch((err) => {
          console.error('[SERVER] AI Service supervisor error:', err);
        });
      }

      resolve();
    });
  });

  const stop = async (): Promise<void> => {
    stopDemoGenerator();
    stopAiService();
    await new Promise<void>((resolve, reject) => {
      httpServer.close((err) => (err ? reject(err) : resolve()));
    });
    io.close();
    await disconnectDatabase();
  };

  return { httpServer, io, stop };
}

