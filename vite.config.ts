import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/card/',
  build: { target: 'es2020', assetsInlineLimit: 0 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
