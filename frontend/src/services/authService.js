import { API_BASE_URL, ApiError, apiClient, refreshAccessToken } from './apiClient';
import { useAuthStore } from '@/stores/authStore';
export const authService = {
    async login(credentials) {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(credentials),
        }).catch(() => {
            throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.');
        });
        const body = (await response.json().catch(() => null));
        if (!response.ok || !body || !body.success) {
            const error = body;
            throw new ApiError(response.status, error?.code ?? 'LOGIN_FAILED', error?.message ?? 'Sign in failed', error?.details ?? []);
        }
        useAuthStore.getState().setSession(body.data);
        return body.data.user;
    },
    async restoreSession() {
        return (await refreshAccessToken()) !== null;
    },
    async logout() {
        try {
            await apiClient.post('/auth/logout');
        }
        finally {
            useAuthStore.getState().clearSession();
        }
    },
    async me() {
        const user = await apiClient.get('/auth/me');
        useAuthStore.getState().setUser(user);
        return user;
    },
};
