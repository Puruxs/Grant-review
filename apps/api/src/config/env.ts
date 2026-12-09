import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  PORT: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().min(8).default('grantflow-dev-secret-change-in-production'),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  PGLITE_DATA_DIR: z.string().default('./data/pglite'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(): AppEnv {
  return envSchema.parse(process.env);
}
