import { describe, it, expect } from 'vitest';
import { createApp } from './app.js';
import http from 'http';

describe('Gateway Health & Foundation (WP 5.1)', () => {
  it('GET /health returns HTTP 200 with status UP', async () => {
    const app = createApp();
    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address() as { port: number };

    try {
      const res = await fetch(`http://127.0.0.1:${address.port}/health`);
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.status).toBe('UP');
      expect(body.environment).toBeDefined();
      expect(body.exhibitionMode).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('GET /ready returns HTTP 503 when database is not connected', async () => {
    const app = createApp();
    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address() as { port: number };

    try {
      const res = await fetch(`http://127.0.0.1:${address.port}/ready`);
      expect(res.status).toBe(503);

      const body = await res.json();
      expect(body.ready).toBe(false);
      expect(body.checks.database).toBe('DISCONNECTED');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('GET /api/v1 returns API root metadata', async () => {
    const app = createApp();
    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address() as { port: number };

    try {
      const res = await fetch(`http://127.0.0.1:${address.port}/api/v1`);
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.name).toBe('RoadPilot Core Ingestion & Telemetry API');
      expect(body.version).toBe('1.0.0');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('Unknown route returns HTTP 404 JSON error structure', async () => {
    const app = createApp();
    const server = http.createServer(app);

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address() as { port: number };

    try {
      const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/unknown-endpoint`);
      expect(res.status).toBe(404);

      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

