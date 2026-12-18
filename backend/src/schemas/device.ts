import { z } from 'zod';

export const CalibrationOffsetsSchema = z.object({
  delta_ax: z.number().default(0),
  delta_ay: z.number().default(0),
  delta_az: z.number().default(0),
  delta_gx: z.number().default(0),
  delta_gy: z.number().default(0),
  delta_gz: z.number().default(0),
  calibratedAt: z.string().datetime().optional()
});

export const RegisterDeviceDtoSchema = z.object({
  deviceId: z.string().min(3).max(64),
  name: z.string().min(1).max(128),
  dataSource: z.enum(['LIVE', 'DEMO']).default('LIVE')
});

export const CalibrateDeviceCommandDtoSchema = z.object({
  action: z.literal('START_STATIC_CALIBRATION'),
  durationSeconds: z.number().min(1).max(10).default(2.0),
  samples: z.number().min(50).max(500).default(100)
});

export type RegisterDeviceDto = z.infer<typeof RegisterDeviceDtoSchema>;
export type CalibrateDeviceCommandDto = z.infer<typeof CalibrateDeviceCommandDtoSchema>;

