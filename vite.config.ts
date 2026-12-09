/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

// Always '/' or '/segment/.../' so Vite and the router agree on the base path.
// function normalizeBasePath(value: string | undefined): string {
//   const trimmed = (value ?? '').trim().replace(/^\/+|\/+$/g, '');
//   return trimmed ? `/${trimmed}/` : '/';
// }

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Insertion order matters: Vite uses the first matching key, so the more specific prefix goes first.
  const proxy: Record<string, ProxyOptions> = {
    '/api/v2/job-management': {
      target: env.DEV_PROXY_JOB_MANAGEMENT_TARGET || 'http://localhost:8083',
    },
  };
  if (env.DEV_PROXY_GATEWAY_TARGET) {
    proxy['/api'] = {
      target: env.DEV_PROXY_GATEWAY_TARGET,
      changeOrigin: true,
      secure: true,
    };
  }

  return {
    // base: normalizeBasePath(env.VITE_BASE_PATH),
    base: '/change-order-control/',
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy,
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      passWithNoTests: true,
      setupFiles: ['./src/test/setup.ts'],
      env: { TZ: 'America/Los_Angeles' },
    },
  };
});
