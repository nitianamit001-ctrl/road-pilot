import { z } from 'zod';

export const ReviewObservationDtoSchema = z.object({
  reviewStatus: z.enum(['VERIFIED', 'REJECTED']),
  reviewNotes: z.string().max(500).optional()
});

export const QueryObservationsDtoSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  predictedClass: z.enum(['Smooth Road', 'Pothole', 'Speed Breaker', 'Rough Road']).optional(),
  reviewStatus: z.enum(['UNREVIEWED', 'VERIFIED', 'REJECTED']).optional(),
  dataSource: z.enum(['LIVE', 'DEMO', 'REPLAY']).optional(),
  deviceId: z.string().optional()
});

export type ReviewObservationDto = z.infer<typeof ReviewObservationDtoSchema>;
export type QueryObservationsDto = z.infer<typeof QueryObservationsDtoSchema>;

