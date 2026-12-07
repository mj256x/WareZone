import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/services/apiClient';
/** Server-state cache. Retries only transient failures (never 4xx business errors). */
export function createQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 15_000,
                refetchOnWindowFocus: true,
                retry: (failureCount, error) => {
                    if (error instanceof ApiError && error.status >= 400 && error.status < 500)
                        return false;
                    return failureCount < 2;
                },
            },
            mutations: { retry: false },
        },
        mutationCache: new MutationCache(),
    });
}
