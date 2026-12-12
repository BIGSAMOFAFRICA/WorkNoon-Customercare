import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseAppEnvironment } from '../src/config/env.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Environment validation', () => {
  it('requires an explicitly configured JWT secret in production', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const config = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://worknoon:password@db:5432/worknoon_portal',
    };
    expect(() =>
      parseAppEnvironment({
        ...config,
        JWT_SECRET: 'replace-with-a-unique-random-secret-at-least-32-chars',
      })
    ).toThrow('Invalid environment variables');
    expect(() =>
      parseAppEnvironment(config)
    ).toThrow('Invalid environment variables');
  });

  it('allows the development-only JWT fallback outside production', () => {
    const config = parseAppEnvironment({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://worknoon:password@localhost:5432/worknoon_portal',
    });

    expect(config.JWT_SECRET.length).toBeGreaterThanOrEqual(32);
  });
});
