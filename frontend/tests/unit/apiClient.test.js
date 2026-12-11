import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import { jsonResponse, mockFetch, signIn } from './testUtils';
const session = (token) => ({
    success: true,
    data: { accessToken: token, expiresIn: 900, user: { id: 'u1', email: 'a@b.c', fullName: 'A', role: 'ADMIN', permissions: [], lastLoginAt: null } },
    message: 'ok',
});
describe('apiClient', () => {
    beforeEach(() => signIn());
    it('sends the bearer token, credentials and idempotency key', async () => {
        const fetchMock = mockFetch({ 'POST /api/v1/inventory/adjustments': () => jsonResponse(201, { success: true, data: { id: 'x' }, message: 'ok' }) });
        await apiClient.post('/inventory/adjustments', { lines: [] }, { idempotencyKey: 'key-12345678' });
        const init = fetchMock.mock.calls[0]?.[1];
        const headers = init.headers;
        expect(headers.Authorization).toBe('Bearer test-token');
        expect(headers['Idempotency-Key']).toBe('key-12345678');
        expect(init.credentials).toBe('include');
    });
    it('refreshes an expired access token once and retries the request', async () => {
        let calls = 0;
        const fetchMock = mockFetch({
            'GET /api/v1/products': () => {
                calls += 1;
                return calls === 1
                    ? jsonResponse(401, { success: false, code: 'TOKEN_EXPIRED', message: 'expired', details: [] })
                    : jsonResponse(200, { success: true, data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 }, message: 'ok' });
            },
            'POST /api/v1/auth/refresh': () => jsonResponse(200, session('new-token')),
        });
        const result = await apiClient.getPaginated('/products');
        expect(result.items).toEqual([]);
        expect(useAuthStore.getState().accessToken).toBe('new-token');
        const retryHeaders = fetchMock.mock.calls[2]?.[1]?.headers;
        expect(retryHeaders.Authorization).toBe('Bearer new-token');
    });
    it('shares one refresh request between concurrent 401 responses', async () => {
        const seen = new Set();
        const fetchMock = mockFetch({
            'GET /api/v1/a': (init) => {
                const auth = (init?.headers).Authorization ?? '';
                if (!seen.has(`a${auth}`) && auth === 'Bearer test-token') {
                    seen.add(`a${auth}`);
                    return jsonResponse(401, { success: false, code: 'TOKEN_EXPIRED', message: 'expired', details: [] });
                }
                return jsonResponse(200, { success: true, data: 'A', message: 'ok' });
            },
            'GET /api/v1/b': (init) => {
                const auth = (init?.headers).Authorization ?? '';
                if (!seen.has(`b${auth}`) && auth === 'Bearer test-token') {
                    seen.add(`b${auth}`);
                    return jsonResponse(401, { success: false, code: 'TOKEN_EXPIRED', message: 'expired', details: [] });
                }
                return jsonResponse(200, { success: true, data: 'B', message: 'ok' });
            },
            'POST /api/v1/auth/refresh': () => jsonResponse(200, session('shared-token')),
        });
        await expect(Promise.all([apiClient.get('/a'), apiClient.get('/b')])).resolves.toEqual(['A', 'B']);
        const refreshCalls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'));
        expect(refreshCalls).toHaveLength(1);
    });
    it('signs the user out when the refresh token is no longer valid', async () => {
        mockFetch({
            'GET /api/v1/products': () => jsonResponse(401, { success: false, code: 'TOKEN_EXPIRED', message: 'expired', details: [] }),
            'POST /api/v1/auth/refresh': () => jsonResponse(401, { success: false, code: 'INVALID_REFRESH_TOKEN', message: 'no', details: [] }),
        });
        await expect(apiClient.get('/products')).rejects.toBeInstanceOf(ApiError);
        expect(useAuthStore.getState().status).toBe('anonymous');
        expect(useAuthStore.getState().accessToken).toBeNull();
    });
    it('normalizes API errors with code and details', async () => {
        mockFetch({
            'POST /api/v1/production-orders/1/release': () => jsonResponse(409, { success: false, code: 'INSUFFICIENT_STOCK', message: 'Short', details: [{ message: 'RM-WOOD short' }] }),
        });
        const error = await apiClient.post('/production-orders/1/release').catch((e) => e);
        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK', details: [{ message: 'RM-WOOD short' }] });
    });
    it('reports network failures clearly', async () => {
        const { vi } = await import('vitest');
        vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
        await expect(apiClient.get('/products')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    });
});
