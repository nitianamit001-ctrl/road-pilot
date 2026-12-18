import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import fs from 'fs';
import { checkAiServiceHealth } from './aiClient.js';

let aiProcess: ChildProcess | null = null;
let spawnedByBackend = false;

export async function ensureAiServiceRunning(): Promise<boolean> {
  // 1. Check if AI service is already running on port 5001
  const initialHealth = await checkAiServiceHealth();
  if (initialHealth.available) {
    console.log('[AI_SUPERVISOR] AI microservice is already active on http://127.0.0.1:5001');
    return true;
  }

  // 2. Locate the ai_service root directory
  let aiDir = path.resolve(process.cwd(), 'ai_service');
  let rootDir = process.cwd();

  if (!fs.existsSync(aiDir)) {
    // Check parent directory if started from inside backend/
    const parentAiDir = path.resolve(process.cwd(), '..', 'ai_service');
    if (fs.existsSync(parentAiDir)) {
      aiDir = parentAiDir;
      rootDir = path.resolve(process.cwd(), '..');
    }
  }

  if (!fs.existsSync(aiDir)) {
    console.warn('[AI_SUPERVISOR] Warning: Could not locate ai_service directory. Decoupled telemetry mode active.');
    return false;
  }

  console.log(`[AI_SUPERVISOR] Auto-launching Python AI Microservice from: ${aiDir}...`);

  const pythonCmd = process.env.PYTHON_PATH || 'python';

  try {
    aiProcess = spawn(pythonCmd, ['-m', 'uvicorn', 'ai_service.main:app', '--host', '127.0.0.1', '--port', '5001'], {
      cwd: rootDir,
      stdio: 'pipe',
      detached: false
    });

    spawnedByBackend = true;

    aiProcess.stdout?.on('data', (data) => {
      const msg = data.toString().trim();
      if (msg) console.log(`[AI_SERVICE_STDOUT] ${msg}`);
    });

    aiProcess.stderr?.on('data', (data) => {
      const msg = data.toString().trim();
      if (msg && !msg.includes('INFO:') && !msg.includes('WARNING:')) {
        console.error(`[AI_SERVICE_STDERR] ${msg}`);
      }
    });

    aiProcess.on('exit', (code, signal) => {
      console.log(`[AI_SUPERVISOR] AI Microservice process exited (code=${code}, signal=${signal})`);
      aiProcess = null;
      spawnedByBackend = false;
    });

    // 3. Poll for up to 8 seconds for the health endpoint to become ready
    const startWait = Date.now();
    while (Date.now() - startWait < 8000) {
      await new Promise((r) => setTimeout(r, 600));
      const health = await checkAiServiceHealth();
      if (health.available) {
        console.log('[AI_SUPERVISOR] Python AI Microservice successfully initialized & healthy on http://127.0.0.1:5001');
        return true;
      }
    }

    console.warn('[AI_SUPERVISOR] AI Microservice spawned but did not respond within 8 seconds.');
    return false;
  } catch (err) {
    console.error('[AI_SUPERVISOR] Failed to auto-launch Python AI microservice:', err);
    return false;
  }
}

export function stopAiService(): void {
  if (aiProcess && spawnedByBackend) {
    console.log('[AI_SUPERVISOR] Gracefully stopping auto-spawned AI Microservice process...');
    try {
      aiProcess.kill('SIGTERM');
    } catch {
      aiProcess.kill('SIGKILL');
    }
    aiProcess = null;
    spawnedByBackend = false;
  }
}

