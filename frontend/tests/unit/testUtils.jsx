import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
export function signIn(permissions = [], overrides = {}) {
    useAuthStore.setState({
        status: 'authenticated',
        accessToken: 'test-token',
        user: { id: 'u1', email: 'user@test.local', fullName: 'Test User', role: 'OPERATOR', permissions, lastLoginAt: null, ...overrides },
    });
}
export function signOut() {
    useAuthStore.setState({ status: 'anonymous', accessToken: null, user: null });
}
/** Renders inside a fresh QueryClient and an in-memory router. */
export function renderWithProviders(ui, { route = '/', path = '*', extraRoutes } = {}) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    return render(<QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui}/>
          {extraRoutes}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>);
}
export function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
/** fetch mock that answers by "METHOD /path" (query string ignored). */
export function mockFetch(handlers) {
    const fn = vi.fn(async (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0] ?? '';
        const key = `${(init?.method ?? 'GET').toUpperCase()} ${path}`;
        const handler = handlers[key];
        if (!handler)
            throw new Error(`Unexpected request: ${key}`);
        return handler(init);
    });
    vi.stubGlobal('fetch', fn);
    return fn;
}
