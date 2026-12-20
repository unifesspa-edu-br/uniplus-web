import { defineConfig } from 'vitest/config';

export default defineConfig({
  cacheDir: '../../node_modules/.vite/tools/nx',
  test: {
    name: '@uniplus/nx-saida',
    watch: false,
    environment: 'node',
    include: ['*.spec.ts'],
    reporters: ['default'],
  },
});
