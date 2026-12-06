import { useAuthStore } from '@/stores/authStore';
/**
 * Centralized HTTP client used by EVERY feature. It owns:
 *  - the base URL (VITE_API_BASE_URL, default same-origin /api/v1)
 *  - credentials: 'include' so the HttpOnly refresh cookie is sent to /auth/*
 *  - the Authorization header from the in-memory access token
 *  - transparent refresh: on 401 TOKEN_EXPIRED it calls /auth/refresh once
 *    (single-flight, shared by concurrent requests) and retries the request
 *  - normalized errors (ApiError with status, code, details)
 */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
export class ApiError extends Error {
    status;
    code;
    details;
    constructor(status, code, message, details = []) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}
function buildUrl(path, query) {
    const url = `${API_BASE_URL}${path}`;
    if (!query)
        return url;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== '' && value !== null)
            params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `${url}?${qs}` : url;
}
let refreshInFlight = null;
/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshAccessToken() {
    refreshInFlight ??= (async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
            if (!response.ok) {
                useAuthStore.getState().clearSession();
                return null;
            }
            const body = (await response.json());
            useAuthStore.getState().setSession(body.data);
            return body.data.accessToken;
        }
        catch {
            useAuthStore.getState().clearSession();
            return null;
        }
        finally {
            refreshInFlight = null;
        }
    })();
    return refreshInFlight;
}
async function parseBody(response) {
    const text = await response.text();
    if (!text)
        return null;
    try {
        return JSON.parse(text);
    }
    catch {
        return null;
    }
}
async function send(method, path, options = {}, retried = false) {
    const token = useAuthStore.getState().accessToken;
    const headers = { Accept: 'application/json' };
    if (options.body !== undefined)
        headers['Content-Type'] = 'application/json';
    if (token)
        headers.Authorization = `Bearer ${token}`;
    if (options.idempotencyKey)
        headers['Idempotency-Key'] = options.idempotencyKey;
    let response;
    try {
        response = await fetch(buildUrl(path, options.query), {
            method,
            headers,
            credentials: 'include',
            body: options.body === undefined ? undefined : JSON.stringify(options.body),
            signal: options.signal,
        });
    }
    catch (error) {
        if (error.name === 'AbortError')
            throw error;
        throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
    }
    const body = await parseBody(response);
    if (response.status === 401 && !retried && !path.startsWith('/auth/')) {
        const code = body?.code;
        if (code === 'TOKEN_EXPIRED' || code === 'UNAUTHORIZED' || code === 'INVALID_TOKEN') {
            const newToken = await refreshAccessToken();
            if (newToken)
                return send(method, path, options, true);
        }
    }
    if (!response.ok) {
        const error = body;
        if (response.status === 401 && !path.startsWith('/auth/login')) {
            useAuthStore.getState().clearSession();
        }
        throw new ApiError(response.status, error?.code ?? 'HTTP_ERROR', error?.message ?? `Request failed with status ${response.status}`, error?.details ?? []);
    }
    return body;
}
export const apiClient = {
    async get(path, query, signal) {
        return (await send('GET', path, { query, signal })).data;
    },
    async getPaginated(path, query, signal) {
        const result = await send('GET', path, { query, signal });
        return {
            items: result.data,
            meta: result.meta ?? { page: 1, pageSize: result.data.length, total: result.data.length, totalPages: 1 },
        };
    },
    /** Returns the full envelope (data + meta + message) for endpoints that add extra metadata. */
    async getEnvelope(path, query, signal) {
        return send('GET', path, { query, signal });
    },
    async post(path, body, options = {}) {
        return send('POST', path, { ...options, body: body ?? {} });
    },
    async patch(path, body) {
        return send('PATCH', path, { body });
    },
};
/** Human-readable message for any thrown value. */
export function errorMessage(error) {
    if (error instanceof ApiError)
        return error.message;
    if (error instanceof Error)
        return error.message;
    return 'Something went wrong';
}
