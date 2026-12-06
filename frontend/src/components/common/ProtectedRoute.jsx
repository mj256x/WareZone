import { Navigate, useLocation } from 'react-router';
import { useAuthStore, hasPermission } from '@/stores/authStore';
import { Spinner } from '@/components/ui/Spinner';
/** Redirects anonymous users to /login and users without the permission to /unauthorized. */
export function ProtectedRoute({ children, permission }) {
    const status = useAuthStore((state) => state.status);
    const user = useAuthStore((state) => state.user);
    const location = useLocation();
    if (status === 'unknown') {
        return (
        <div className="full-page-center">
            <Spinner label="Restoring session"/>
        </div>
        );
    }
    if (status === 'anonymous') {
        const redirect = `${location.pathname}${location.search}`;
        return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace/>;
    }
    if (permission && !hasPermission(user, permission)) {
        return <Navigate to="/unauthorized" replace state={{ from: location.pathname }}/>;
    }
    return <>{children}</>;
}
