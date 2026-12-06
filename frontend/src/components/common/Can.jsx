import { useCan } from '@/hooks/usePermission';
/**
 * Hides UI the current user cannot use. This is a usability feature only:
 * the backend re-checks every request and is the security authority.
 */
export function Can({ permission, children, fallback = null }) {
    return <>{useCan(permission) ? children : fallback}</>;
}
