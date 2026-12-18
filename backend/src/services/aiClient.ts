import { env } from '../config/env.js';
import { TelemetrySample, GpsFix } from '../schemas/telemetry.js';

export interface AiPredictionResult {
  windowId: string;
  predictedClass: 'Smooth Road' | 'Pothole' | 'Speed Breaker' | 'Rough Road';
  modelConfidence: number;
  measuredImpactIntensity: {
    peakVerticalAccelDisturbance: number;
    peakJerkRms: number;
    relativeTier: 'MODERATE' | 'HIGH';
  };
  features: Record<string, number>;
  modelStatus: string;
  inferenceLatencyMs: number;
}

export async function checkAiServiceHealth(): Promise<{ available: boolean; details?: any }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 800);

    const res = await fetch(`${env.AI_SERVICE_URL}/health`, {
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      return { available: true, details: data };
    }
    return { available: false };
  } catch {
    return { available: false };
  }
}

export async function predictKinematicWindow(
  windowId: string,
  samples: TelemetrySample[],
  gpsFix?: GpsFix
): Promise<AiPredictionResult | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1200);

    const res = await fetch(`${env.AI_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        windowId,
        samples,
        gpsFix: gpsFix || { status: 'NO_FIX' }
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (res.ok) {
      return (await res.json()) as AiPredictionResult;
    }
    return null;
  } catch {
    return null;
  }
}

