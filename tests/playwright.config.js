import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const origin = `http://127.0.0.1:${process.env.PORT || 4173}`;
const baseURL = `${origin}/171YbDatabase-preview/`;

export default defineConfig({
  testDir: fileURLToPath(new URL('./e2e', import.meta.url)),
  outputDir: fileURLToPath(new URL('../test-results', import.meta.url)),
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: [['list'], ['html', { open: 'never', outputFolder: fileURLToPath(new URL('../playwright-report', import.meta.url)) }]],
  use: {
    baseURL,
    trace: 'retain-on-failure', screenshot: 'only-on-failure',
    colorScheme: 'dark', reducedMotion: 'reduce',
  },
  projects: [
    { name: 'desktop-1440', use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } } },
    { name: 'desktop-1024', use: { browserName: 'chromium', viewport: { width: 1024, height: 900 } } },
    { name: 'mobile-390', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'node tests/helpers/browser-server.cjs',
    cwd: projectRoot,
    url: baseURL,
    reuseExistingServer: false,
    stdout: 'pipe',
    timeout: 15_000,
  },
});
