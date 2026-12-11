import { expect } from '@playwright/test';
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? '';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? '';
export function requireCredentials() {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        throw new Error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the end-to-end tests');
    }
}
/** Minimal API helper for test setup/verification (the workflow itself is driven through the UI). */
export async function apiAs(request, email = ADMIN_EMAIL, password = ADMIN_PASSWORD) {
    const login = await request.post('/api/v1/auth/login', { data: { email, password } });
    expect(login.ok(), await login.text()).toBeTruthy();
    const token = (await login.json()).data.accessToken;
    const headers = { Authorization: `Bearer ${token}` };
    const call = async (method, url, data) => {
        const response = await request[method](`/api/v1${url}`, { headers, data });
        expect(response.ok(), `${method.toUpperCase()} ${url}: ${await response.text()}`).toBeTruthy();
        return (await response.json()).data;
    };
    return {
        get: (url) => call('get', url),
        post: (url, data = {}) => call('post', url, data),
        patch: (url, data) => call('patch', url, data),
    };
}
export const uniqueSuffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
