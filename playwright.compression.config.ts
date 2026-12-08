import { defineConfig, devices } from '@playwright/test';

// The image-compression probe runs entirely in Chromium and does not require
// a local Next.js server, authenticated app, or Supabase target.
export default defineConfig({
  testDir: './tests',
  testMatch: 'image-compression.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: [['json', { outputFile: 'test-results/image-compression-results.json' }]],
  use: {
    ...devices['Desktop Chrome'],
    trace: 'off',
  },
});
