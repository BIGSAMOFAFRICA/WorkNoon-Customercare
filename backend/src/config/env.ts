import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const developmentJwtSecret =
  'worknoon-dev-jwt-secret-change-in-production-32chars';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must be at least 32 characters long')
      .optional(),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) =>
        value === undefined ? undefined : value === 'true'
      ),
    JWT_EXPIRES_IN: z.string().default('7d'),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default('gemini-3.1-flash-lite'),
  })
  .superRefine((value, ctx) => {
    if (
      value.NODE_ENV === 'production' &&
      (!value.JWT_SECRET ||
        value.JWT_SECRET === developmentJwtSecret ||
        /replace-with|change-me|placeholder/i.test(value.JWT_SECRET))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'Set a unique JWT_SECRET instead of a development or example value',
      });
    }
  });

export function parseAppEnvironment(source: NodeJS.ProcessEnv) {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    console.error(
      'Invalid environment configuration:',
      parsed.error.flatten().fieldErrors
    );
    throw new Error('Invalid environment variables');
  }

  return {
    ...parsed.data,
    JWT_SECRET: parsed.data.JWT_SECRET ?? developmentJwtSecret,
  };
}

export const env = parseAppEnvironment(process.env);
export const isProduction = env.NODE_ENV === 'production';
