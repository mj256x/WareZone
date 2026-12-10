import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryKeys';
import { reportsApi } from './api';
export function useDashboard() {
    return useQuery({ queryKey: queryKeys.dashboard, queryFn: reportsApi.dashboard, refetchInterval: 60_000 });
}
export function useInventoryReport(params, enabled) {
    return useQuery({ queryKey: [...queryKeys.reports, 'inventory', params], queryFn: () => reportsApi.inventory(params), enabled, placeholderData: keepPreviousData });
}
export function useProductionReport(params, enabled) {
    return useQuery({ queryKey: [...queryKeys.reports, 'production', params], queryFn: () => reportsApi.production(params), enabled, placeholderData: keepPreviousData });
}
export function useProcurementReport(params, enabled) {
    return useQuery({ queryKey: [...queryKeys.reports, 'procurement', params], queryFn: () => reportsApi.procurement(params), enabled, placeholderData: keepPreviousData });
}
