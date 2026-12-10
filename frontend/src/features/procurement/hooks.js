import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateStockViews, queryKeys } from '@/services/queryKeys';
import { procurementApi } from './api';
const detailKey = (id) => [...queryKeys.purchaseOrders, 'detail', id];
export function usePurchaseOrders(params) {
    return useQuery({ queryKey: [...queryKeys.purchaseOrders, 'list', params], queryFn: () => procurementApi.list(params), placeholderData: keepPreviousData });
}
export function usePurchaseOrder(id) {
    return useQuery({ queryKey: detailKey(id ?? ''), queryFn: () => procurementApi.get(id ?? ''), enabled: Boolean(id) });
}
export function useReceipts(id) {
    return useQuery({ queryKey: [...queryKeys.purchaseOrders, 'receipts', id], queryFn: () => procurementApi.receipts(id) });
}
function useInvalidatePurchasing() {
    const queryClient = useQueryClient();
    return () => Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.suppliers }),
        queryClient.invalidateQueries({ queryKey: queryKeys.productionOrders }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
    ]);
}
export function useSavePurchaseOrder(id) {
    const invalidate = useInvalidatePurchasing();
    return useMutation({
        mutationFn: (input) => (id ? procurementApi.update(id, input) : procurementApi.create(input)),
        onSuccess: invalidate,
    });
}
export function usePurchaseOrderAction() {
    const invalidate = useInvalidatePurchasing();
    return useMutation({
        mutationFn: ({ id, action, reason }) => action === 'submit' ? procurementApi.submit(id) : procurementApi.cancel(id, reason ?? ''),
        onSuccess: invalidate,
    });
}
export function useReceiveGoods(id) {
    const queryClient = useQueryClient();
    const invalidate = useInvalidatePurchasing();
    return useMutation({
        mutationFn: ({ input, idempotencyKey }) => procurementApi.receive(id, input, idempotencyKey),
        onSuccess: async () => {
            await Promise.all([invalidate(), invalidateStockViews(queryClient)]);
        },
    });
}
