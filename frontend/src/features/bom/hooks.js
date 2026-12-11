import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryKeys';
import { bomApi } from './api';
export function useBoms(params) {
    return useQuery({ queryKey: [...queryKeys.boms, 'list', params], queryFn: () => bomApi.list(params), placeholderData: keepPreviousData });
}
export function useBom(id) {
    return useQuery({ queryKey: [...queryKeys.boms, 'detail', id], queryFn: () => bomApi.get(id ?? ''), enabled: Boolean(id) });
}
export function useRequirements(id, quantity, warehouseId) {
    return useQuery({
        queryKey: [...queryKeys.boms, 'requirements', id, quantity, warehouseId ?? ''],
        queryFn: () => bomApi.requirements(id, quantity, warehouseId),
        enabled: quantity > 0,
        placeholderData: keepPreviousData,
    });
}
function useInvalidateBoms() {
    const queryClient = useQueryClient();
    return () => Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.boms }),
        queryClient.invalidateQueries({ queryKey: queryKeys.products }),
    ]);
}
export function useSaveBom(id) {
    const invalidate = useInvalidateBoms();
    return useMutation({ mutationFn: (input) => (id ? bomApi.update(id, input) : bomApi.create(input)), onSuccess: invalidate });
}
export function useBomAction() {
    const invalidate = useInvalidateBoms();
    return useMutation({
        mutationFn: ({ id, action }) => (action === 'activate' ? bomApi.activate(id) : bomApi.newVersion(id)),
        onSuccess: invalidate,
    });
}
