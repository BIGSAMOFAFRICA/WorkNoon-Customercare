import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminApi } from './adminApi';

describe('admin API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('explains when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(adminApi.getDashboard()).rejects.toThrow(
      'Unable to reach the server. Check that the application is running and try again.'
    );
  });
});
