import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { queryKeys } from '@/services/queryKeys';
/** Company settings: the configurable currency used for every money value. */
export function useSettings() {
    return useQuery({
        queryKey: queryKeys.settings,
        queryFn: () => apiClient.get('/settings'),
        staleTime: 5 * 60_000,
    });
}
export function useCurrency() {
    return useSettings().data?.currencyCode;
}
export function useWarehouses() {
    return useQuery({
        queryKey: queryKeys.warehouses,
        queryFn: () => apiClient.get('/warehouses'),
        staleTime: 60_000,
    });
}
export function useUnits() {
    return useQuery({
        queryKey: queryKeys.units,
        queryFn: () => apiClient.get('/units-of-measure'),
        staleTime: 5 * 60_000,
    });
}
