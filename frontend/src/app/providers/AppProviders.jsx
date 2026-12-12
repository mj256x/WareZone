import { useBrandName } from '@/hooks/useBrandName';
import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from './queryClient';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { Toaster } from '@/components/ui/Toaster';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
/** Restores the session once on start-up using the HttpOnly refresh cookie. */
function SessionBootstrap() {
    useEffect(() => {
        if (useAuthStore.getState().status === 'unknown')
            void authService.restoreSession();
    }, []);
    return null;
}
/** Applies dir/lang to <html> so the RTL-ready CSS can mirror the layout. */
function DocumentDirection() {
    const direction = useUiStore((state) => state.direction);
    const locale = useUiStore((state) => state.locale);
    useEffect(() => {
        document.documentElement.dir = direction;
        document.documentElement.lang = locale;
    }, [direction, locale]);
    return null;
}
/** Keeps the browser tab title equal to the system name. */
function DocumentTitle() {
    const brandName = useBrandName();
    useEffect(() => {
        document.title = brandName;
    }, [brandName]);
    return null;
}
/** Clears cached server data when the user signs out so the next user never sees it. */
function CacheResetOnLogout({ client }) {
    const status = useAuthStore((state) => state.status);
    useEffect(() => {
        if (status === 'anonymous')
            client.clear();
    }, [status, client]);
    return null;
}
export function AppProviders({ children }) {
    console.log(children);
    const [queryClient] = useState(createQueryClient);
    return (
    <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
        <SessionBootstrap />
        <DocumentDirection />
        <DocumentTitle />
        <CacheResetOnLogout client={queryClient}/>
        {children}
        <Toaster />
        </QueryClientProvider>
    </ErrorBoundary>);
}
