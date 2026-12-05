import { defineConfig, devices } from '@playwright/test';
/**
 * End-to-end tests drive the real UI against the real API and database.
 * Required environment variables (never committed):
 *   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD - an ADMIN account (e.g. the seeded administrator)
 * The backend and the Vite dev server are started automatically if not running.
 */
export default defineConfig({
    testDir: 'tests/e2e',
    timeout: 240_000,
    expect: { timeout: 15_000 },
    fullyParallel: false,
    workers: 1,
    reporter: [['list']],
    use: {
        baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
        trace: 'off',
        screenshot: 'only-on-failure',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
    webServer: [
        { command: 'npm --prefix ../backend run dev', url: 'http://localhost:4000/api/v1/health', reuseExistingServer: true, timeout: 90_000 },
        { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 90_000 },
    ],
});
