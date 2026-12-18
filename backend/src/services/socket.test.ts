import http from 'http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientSocket, Socket as ClientSocketType } from 'socket.io-client';
import {
  setIoInstance,
  broadcastTelemetryStream,
  broadcastProvisionalDetection,
  broadcastHazardUpdated
} from './socketManager.js';

describe('Socket.IO Gateway & Streaming (WP 5.4)', () => {
  let httpServer: http.Server;
  let ioServer: SocketIOServer;
  let clientSocket: ClientSocketType;
  let port: number;

  beforeAll(async () => {
    httpServer = http.createServer();
    ioServer = new SocketIOServer(httpServer, {
      cors: { origin: '*' }
    });
    setIoInstance(ioServer);

    ioServer.on('connection', (socket) => {
      socket.on('join:stream', (room: string, cb?: () => void) => {
        socket.join(room);
        if (typeof cb === 'function') cb();
      });
    });

    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const addr = httpServer.address() as { port: number };
    port = addr.port;

    clientSocket = ClientSocket(`http://127.0.0.1:${port}`, {
      transports: ['websocket']
    });

    await new Promise<void>((resolve) => {
      clientSocket.on('connect', () => {
        clientSocket.emit('join:stream', 'stream:demo', () => {
          resolve();
        });
      });
    });
  });

  afterAll(async () => {
    if (clientSocket && clientSocket.connected) {
      clientSocket.disconnect();
    }
    if (ioServer) {
      ioServer.close();
    }
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  });

  it('Broadcasts telemetry:stream to stream:demo room', async () => {
    const testSamples = [
      { timeMs: 1000, ax: 0.1, ay: 0.2, az: 9.81, gx: 0, gy: 0, gz: 0 },
      { timeMs: 1020, ax: 0.15, ay: 0.25, az: 9.85, gx: 0, gy: 0, gz: 0 }
    ];

    const receivedPromise = new Promise<any>((resolve) => {
      clientSocket.once('telemetry:stream', (data) => resolve(data));
    });

    broadcastTelemetryStream('stream:demo', testSamples);

    const received = await receivedPromise;
    expect(received.samples).toBeDefined();
    expect(received.samples.length).toBe(2);
    expect(received.samples[0].az).toBe(9.81);
  });

  it('Broadcasts detection:provisional to stream:demo room', async () => {
    const testObs = {
      observationId: 'obs_sock_test_01',
      predictedClass: 'Pothole',
      modelConfidence: 0.98,
      measuredImpactIntensity: {
        peakVerticalAccelDisturbance: 17.5,
        peakJerkRms: 31.0,
        relativeTier: 'HIGH'
      },
      location: { lat: 12.9716, lng: 77.5946, gpsStatus: 'LOCKED' },
      timestamp: new Date().toISOString()
    };

    const receivedPromise = new Promise<any>((resolve) => {
      clientSocket.once('detection:provisional', (data) => resolve(data));
    });

    broadcastProvisionalDetection('stream:demo', testObs);

    const received = await receivedPromise;
    expect(received.observationId).toBe('obs_sock_test_01');
    expect(received.predictedClass).toBe('Pothole');
    expect(received.modelConfidence).toBe(0.98);
  });

  it('Broadcasts hazard:updated to active clients', async () => {
    const testHazard = {
      hazardId: 'haz_sock_test_01',
      anomalyClass: 'Pothole',
      centerLat: 12.9716,
      centerLng: 77.5946,
      observationCount: 3,
      meanImpactIntensity: 15.2
    };

    const receivedPromise = new Promise<any>((resolve) => {
      clientSocket.once('hazard:updated', (data) => resolve(data));
    });

    broadcastHazardUpdated(testHazard);

    const received = await receivedPromise;
    expect(received.hazardId).toBe('haz_sock_test_01');
    expect(received.observationCount).toBe(3);
  });
});
