import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import {
    invalidateStockViews,
    queryKeys,
} from '@/services/queryKeys';
import { inventoryApi } from './api';

export function useBalances(params) {
    return useQuery({
        queryKey: [...queryKeys.inventory, 'balances', params],
        queryFn: () => inventoryApi.balances(params),
        placeholderData: keepPreviousData,
    });
}

export function useMovements(params) {
    return useQuery({
        queryKey: [...queryKeys.inventory, 'movements', params],
        queryFn: () => inventoryApi.movements(params),
        placeholderData: keepPreviousData,
    });
}

export function useLowStock(params) {
    return useQuery({
        queryKey: [...queryKeys.inventory, 'low-stock', params],
        queryFn: () => inventoryApi.lowStock(params),
    });
}

export function useCreateAdjustment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ input, idempotencyKey }) =>
            inventoryApi.createAdjustment(input, idempotencyKey),
        onSuccess: () => invalidateStockViews(queryClient),
    });
}

export function useSaveWarehouse() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, input }) => {
            if (id) {
                return inventoryApi.updateWarehouse(id, input);
            }

            return inventoryApi.createWarehouse(input);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.warehouses,
            });
        },
    });
}
