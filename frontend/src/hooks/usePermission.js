import { hasPermission, useAuthStore } from '@/stores/authStore';
export function useCurrentUser() {
    return useAuthStore((state) => state.user);
}
/** UI-level permission check (mirrors the backend matrix returned by /auth/me). */
export function useCan(permission) {
    return useAuthStore((state) => hasPermission(state.user, permission));
}
