import { defineConfig } from 'vitest/config';

// Dummy env values so config/env.js does not exit during unit tests (no DB is touched by these tests).
export default defineConfig({
  test: {
    environment: 'node',
    env: {
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
    },
  },
});
