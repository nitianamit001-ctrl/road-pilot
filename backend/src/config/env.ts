import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().default(5000),
  HOST: z.string().default('127.0.0.1'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  EXHIBITION_MODE: z
    .string()
    .default('true')
    .transform((val) => val === 'true' || val === '1'),
  TELEMETRY_RETENTION_HOURS: z.coerce.number().default(168),
  MONGODB_URI: z.string().default('embedded'),
  JWT_SECRET: z.string().min(16).default('roadpilot_dev_jwt_secret_change_in_production_32chars'),
  AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:5001'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:4173')
});

export type EnvConfig = z.infer<typeof EnvSchema>;

export const env: EnvConfig = EnvSchema.parse(process.env);

