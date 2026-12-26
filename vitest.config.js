import { defineConfig } from 'vitest/config';
// Booting the whole game with real models takes a few seconds, longer on a busy machine.
export default defineConfig({ test: { include: ['tests/**/*.test.js'], environment: 'node', testTimeout: 60000, hookTimeout: 60000 } });
