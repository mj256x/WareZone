import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { Route } from 'react-router';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { Can } from '@/components/common/Can';
import { useAuthStore } from '@/stores/authStore';
import { renderWithProviders, signIn, signOut } from './testUtils';
const extraRoutes = (<>
    <Route path="/login" element={<div>Login screen</div>}/>
    <Route path="/unauthorized" element={<div>Access denied screen</div>}/>
  </>);
describe('ProtectedRoute', () => {
    it('shows a spinner while the session is being restored', () => {
        useAuthStore.setState({ status: 'unknown', accessToken: null, user: null });
        renderWithProviders(<ProtectedRoute><div>Secret</div></ProtectedRoute>, { route: '/products', path: '/products', extraRoutes });
        expect(screen.getByRole('status', { name: 'Restoring session' })).toBeInTheDocument();
        expect(screen.queryByText('Secret')).not.toBeInTheDocument();
    });
    it('redirects anonymous users to the login page', () => {
        signOut();
        renderWithProviders(<ProtectedRoute><div>Secret</div></ProtectedRoute>, { route: '/products', path: '/products', extraRoutes });
        expect(screen.getByText('Login screen')).toBeInTheDocument();
    });
    it('redirects users without the required permission', () => {
        signIn(['products:read']);
        renderWithProviders(<ProtectedRoute permission="users:manage"><div>Users admin</div></ProtectedRoute>, { route: '/users', path: '/users', extraRoutes });
        expect(screen.getByText('Access denied screen')).toBeInTheDocument();
    });
    it('renders the page when the permission is present', () => {
        signIn(['users:manage']);
        renderWithProviders(<ProtectedRoute permission="users:manage"><div>Users admin</div></ProtectedRoute>, { route: '/users', path: '/users', extraRoutes });
        expect(screen.getByText('Users admin')).toBeInTheDocument();
    });
});
describe('Can', () => {
    it('hides actions the role cannot perform', () => {
        signIn(['products:read']);
        renderWithProviders(<>
        <Can permission="products:read"><button type="button">View</button></Can>
        <Can permission="products:manage"><button type="button">New product</button></Can>
      </>);
        expect(screen.getByRole('button', { name: 'View' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'New product' })).not.toBeInTheDocument();
    });
});
