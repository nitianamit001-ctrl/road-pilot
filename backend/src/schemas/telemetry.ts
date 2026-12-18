import { z } from 'zod';

export const TelemetrySampleSchema = z.object({
  timeMs: z.number().int().nonnegative(),
  sampleIndex: z.number().int().nonnegative().optional(),
  ax: z.number().min(-156.96).max(156.96), // Range: +/- 16g in m/s²
  ay: z.number().min(-156.96).max(156.96),
  az: z.number().min(-156.96).max(156.96),
  gx: z.number().min(-2000).max(2000),     // Range: +/- 2000 deg/s
  gy: z.number().min(-2000).max(2000),
  gz: z.number().min(-2000).max(2000)
});
export type TelemetrySample = z.infer<typeof TelemetrySampleSchema>;

export const GpsFixSchema = z.object({
  status: z.enum(['LOCKED', 'NO_FIX']),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  speedKmh: z.number().min(0).max(300).nullable(),
  headingDeg: z.number().min(0).max(360).nullable().optional(),
  hdop: z.number().min(0).max(50).nullable().optional(),
  satellites: z.number().int().min(0).max(32).nullable().optional(),
  gpsUtcTime: z.string().datetime().optional()
});
export type GpsFix = z.infer<typeof GpsFixSchema>;

export const DroppedSequenceRangeSchema = z.object({
  from: z.number().int().nonnegative(),
  to: z.number().int().nonnegative()
});

export const TelemetryBatchIngestDtoSchema = z.object({
  sessionId: z.string().min(4).max(64),
  sequenceNumber: z.number().int().nonnegative(),
  payloadHash: z.string().length(64), // SHA-256 hex string
  droppedBatchesCount: z.number().int().min(0).default(0),
  droppedSequenceRange: DroppedSequenceRangeSchema.nullable().optional(),
  samples: z.array(TelemetrySampleSchema).min(1).max(120),
  gpsFix: GpsFixSchema
});

export type TelemetryBatchIngestDto = z.infer<typeof TelemetryBatchIngestDtoSchema>;

