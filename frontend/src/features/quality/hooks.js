import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateStockViews, queryKeys } from '@/services/queryKeys';
import { qualityApi } from './api';
export function useQualityChecks(params) {
    return useQuery({ queryKey: [...queryKeys.qualityChecks, 'list', params], queryFn: () => qualityApi.list(params), placeholderData: keepPreviousData });
}
export function useQualityCheck(id) {
    return useQuery({ queryKey: [...queryKeys.qualityChecks, 'detail', id], queryFn: () => qualityApi.get(id), enabled: Boolean(id) });
}
function useInvalidateQuality() {
    const queryClient = useQueryClient();
    return () => Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.qualityChecks }),
        queryClient.invalidateQueries({ queryKey: queryKeys.productionOrders }),
        invalidateStockViews(queryClient),
    ]);
}
export function useCreateQualityCheck() {
    const invalidate = useInvalidateQuality();
    return useMutation({ mutationFn: (input) => qualityApi.create(input), onSuccess: invalidate });
}
export function useQualityDecision(id) {
    const invalidate = useInvalidateQuality();
    return useMutation({
        mutationFn: (decision) => decision.type === 'approve' ? qualityApi.approve(id, decision.notes, decision.idempotencyKey) : qualityApi.reject(id, decision.reason),
        onSettled: invalidate,
    });
}
