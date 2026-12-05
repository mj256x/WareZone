import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
/**
 * In development the Vite dev server proxies /api to the backend, so the
 * browser sees a single origin and the SameSite=Strict refresh cookie works.
 * In production nginx (see frontend/nginx.conf) does the same.
 */
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
        port: 5173,
        proxy: {
            '/api': { target: process.env.VITE_DEV_API_TARGET ?? 'http://localhost:5000', changeOrigin: true },
        },
    },
    preview: {
        port: 4173,
        proxy: {
            '/api': { target: process.env.VITE_DEV_API_TARGET ?? 'http://localhost:5000', changeOrigin: true },
        },
    },
    test: {
        // React Testing Library requires a browser-like DOM.
        environment: 'jsdom',
        setupFiles: ['./tests/unit/setup.js'],
        // Keep Playwright browser specs out of Vitest's Node/jsdom runner.
        include: ['tests/unit/**/*.test.{js,jsx}'],
        exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
        restoreMocks: true,
        clearMocks: true,
    },
});
