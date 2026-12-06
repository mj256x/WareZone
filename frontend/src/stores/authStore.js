import { create } from 'zustand';
export const useAuthStore = create()((set) => ({
    status: 'unknown',
    accessToken: null,
    user: null,
    setSession: (session) => set({ status: 'authenticated', accessToken: session.accessToken, user: session.user }),
    setUser: (user) => set({ user }),
    clearSession: () => set({ status: 'anonymous', accessToken: null, user: null }),
}));
export function hasPermission(user, permission) {
    if (user?.role === 'ADMIN' || user?.permissions?.includes('*')) {
        return true;
    }
    return Boolean(user?.permissions.includes(permission));
}
