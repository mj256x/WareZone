import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryKeys';
import { suppliersApi } from './api';
export function useSuppliers(params) {
    return useQuery({ queryKey: [...queryKeys.suppliers, 'list', params], queryFn: () => suppliersApi.list(params), placeholderData: keepPreviousData });
}
export function useSupplier(id) {
    return useQuery({ queryKey: [...queryKeys.suppliers, 'detail', id], queryFn: () => suppliersApi.get(id ?? ''), enabled: Boolean(id) });
}
export function useActiveSuppliers() {
    return useSuppliers({ isActive: true, pageSize: 100, sortBy: 'name', sortOrder: 'asc' });
}
export function useSaveSupplier(id) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input) => (id ? suppliersApi.update(id, input) : suppliersApi.create(input)),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.suppliers }),
    });
}
