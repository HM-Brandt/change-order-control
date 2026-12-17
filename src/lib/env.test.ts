import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// header-title-user-home 1.3: VITE_HOME_URL with its default value. `env` is read once when the
// module loads, so each test loads it again.
beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

const loadHomeUrl = async () => (await import('./env')).env.homeUrl;

describe('env.homeUrl (header-title-user-home 1.3)', () => {
  it('is VITE_HOME_URL when it is set', async () => {
    vi.stubEnv('VITE_HOME_URL', 'https://example.com/home/');
    await expect(loadHomeUrl()).resolves.toBe('https://example.com/home/');
  });

  it.each([
    ['empty', ''],
    ['not defined', undefined],
  ])('with VITE_HOME_URL %s is the published Home app', async (_case, value) => {
    vi.stubEnv('VITE_HOME_URL', value);
    await expect(loadHomeUrl()).resolves.toBe('https://ckarlosdev.github.io/HMBrandt/');
  });
});
