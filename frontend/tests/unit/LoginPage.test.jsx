import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router';
import LoginPage from '@/features/auth/LoginPage';
import { useAuthStore } from '@/stores/authStore';
import { jsonResponse, mockFetch, renderWithProviders, signOut } from './testUtils';
describe('LoginPage', () => {
    it('validates the form before calling the API', async () => {
        signOut();
        const fetchMock = mockFetch({});
        renderWithProviders(<LoginPage />, { route: '/login', path: '/login' });
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByText('Email is required')).toBeInTheDocument();
        expect(screen.getByText('Password is required')).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });
    it('shows the server error for wrong credentials', async () => {
        signOut();
        mockFetch({
            'POST /api/v1/auth/login': () => jsonResponse(401, { success: false, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password', details: [] }),
        });
        renderWithProviders(<LoginPage />, { route: '/login', path: '/login' });
        await userEvent.type(screen.getByLabelText(/Email/), 'admin@factory.local');
        await userEvent.type(screen.getByLabelText(/Password/), 'wrong-password');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
        expect(useAuthStore.getState().status).toBe('anonymous');
    });
    it('stores the session in memory and redirects after a successful login', async () => {
        signOut();
        mockFetch({
            'POST /api/v1/auth/login': () => jsonResponse(200, {
                success: true,
                message: 'ok',
                data: { accessToken: 'abc', expiresIn: 900, user: { id: '1', email: 'a@b.c', fullName: 'Ada', role: 'ADMIN', permissions: ['reports:read'], lastLoginAt: null } },
            }),
        });
        renderWithProviders(<LoginPage />, { route: '/login?redirect=/products', path: '/login', extraRoutes: <Route path="/products" element={<div>Products page</div>}/> });
        await userEvent.type(screen.getByLabelText(/Email/), 'ada@factory.local');
        await userEvent.type(screen.getByLabelText(/Password/), 'Secret-Pass-123');
        await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
        await waitFor(() => expect(screen.getByText('Products page')).toBeInTheDocument());
        expect(useAuthStore.getState().accessToken).toBe('abc');
        expect(window.localStorage.length).toBe(0);
    });
});
