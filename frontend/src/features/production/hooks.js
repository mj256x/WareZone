import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateStockViews, queryKeys } from '@/services/queryKeys';
import { productionApi } from './api';
const detailKey = (id) => [...queryKeys.productionOrders, 'detail', id];
export function useProductionOrders(params) {
    return useQuery({ queryKey: [...queryKeys.productionOrders, 'list', params], queryFn: () => productionApi.list(params), placeholderData: keepPreviousData });
}
export function useProductionOrder(id) {
    return useQuery({ queryKey: detailKey(id), queryFn: () => productionApi.get(id), enabled: Boolean(id) });
}
/** Availability is always computed by the backend (authoritative), never in the browser. */
export function useMaterialCheck(id, enabled) {
    return useQuery({
        queryKey: [...queryKeys.productionOrders, 'check', id],
        queryFn: () => productionApi.checkMaterials(id),
        enabled,
        refetchOnWindowFocus: true,
    });
}
export function useWorkOrders(params) {
    return useQuery({ queryKey: [...queryKeys.workOrders, params], queryFn: () => productionApi.workOrders(params), refetchInterval: 30_000 });
}
function useInvalidateProduction() {
    const queryClient = useQueryClient();
    return () => Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.productionOrders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.workOrders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.qualityChecks }),
        invalidateStockViews(queryClient),
    ]);
}
export function useCreateProductionOrder() {
    const invalidate = useInvalidateProduction();
    return useMutation({ mutationFn: (input) => productionApi.create(input), onSuccess: invalidate });
}
export function useProductionAction(id) {
    const invalidate = useInvalidateProduction();
    return useMutation({
        mutationFn: (action) => {
            switch (action.type) {
                case 'plan':
                    return productionApi.plan(id, { plannedStartDate: action.plannedStartDate, plannedEndDate: action.plannedEndDate });
                case 'release':
                    return productionApi.release(id, action.idempotencyKey);
                case 'start':
                    return productionApi.start(id);
                case 'issue':
                    return productionApi.issueMaterials(id, action.lines, action.idempotencyKey);
                case 'complete':
                    return productionApi.complete(id, action.quantityProduced, action.notes);
                case 'cancel':
                    return productionApi.cancel(id, action.reason);
            }
        },
        onSettled: invalidate,
    });
}
export function useWorkOrderAction() {
    const invalidate = useInvalidateProduction();
    return useMutation({
        mutationFn: ({ id, action, completedQuantity }) => action === 'start' ? productionApi.startWorkOrder(id) : productionApi.completeWorkOrder(id, completedQuantity),
        onSettled: invalidate,
    });
}
