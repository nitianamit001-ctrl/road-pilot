import { z } from 'zod';

export const GeneralPreferencesSchema = z.object({
  theme: z.enum(['LIGHT', 'DARK']).default('LIGHT'),
  units: z.enum(['METRIC', 'IMPERIAL']).default('METRIC'),
  coordinateFormat: z.enum(['DECIMAL', 'DMS']).default('DECIMAL')
});

export const AlertThresholdsSchema = z.object({
  moderateDisturbanceMs2: z.number().min(1).max(20).default(4.0),
  highDisturbanceMs2: z.number().min(2).max(40).default(8.0)
});

export const UpdateSettingsDtoSchema = z.object({
  generalPreferences: GeneralPreferencesSchema.partial().optional(),
  alertThresholds: AlertThresholdsSchema.partial().optional()
});

export type UpdateSettingsDto = z.infer<typeof UpdateSettingsDtoSchema>;

