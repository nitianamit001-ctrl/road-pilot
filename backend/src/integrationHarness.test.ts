import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, RunningServer } from './server.js';
import { runIntegrationHarness } from '../../tools/integration_runner.js';

describe('Stage 5 Full-Stack Integration Harness (WP 5.5)', () => {
  let serverInstance: RunningServer | null = null;

  beforeAll(async () => {
    try {
      const res = await fetch('http://127.0.0.1:8001/health');
      if (res.ok) {
        return;
      }
    } catch {
      // Server not running, start it
    }
    serverInstance = await startServer();
  }, 60000);

  afterAll(async () => {
    if (serverInstance) {
      await serverInstance.stop();
    }
  });

  it('Executes 10-second continuous streaming harness and satisfies all verification tiers', async () => {
    const passed = await runIntegrationHarness(10);
    expect(passed).toBe(true);
  }, 60000);
});

