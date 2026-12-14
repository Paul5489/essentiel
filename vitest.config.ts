import { defineConfig } from 'vitest/config';

process.env.TZ = 'Europe/Paris';

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
