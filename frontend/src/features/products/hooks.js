import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { queryKeys } from '@/services/queryKeys';
import { productsApi } from './api';

// Keep product query keys in one place so the cache stays consistent.
export const productKeys = {
    list: (params) => [...queryKeys.products, 'list', params],
    detail: (id) => [...queryKeys.products, 'detail', id],
};

export function useProducts(params) {
    return useQuery({
        queryKey: productKeys.list(params),
        queryFn: () => productsApi.list(params),
        placeholderData: keepPreviousData,
    });
}

export function useProduct(id) {
    return useQuery({
        queryKey: productKeys.detail(id ?? ''),
        queryFn: () => productsApi.get(id ?? ''),
        enabled: Boolean(id),
    });
}

export function useSaveProduct(id) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (productData) => {
            if (id) {
                return productsApi.update(id, productData);
            }

            return productsApi.create(productData);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.products,
            });
        },
    });
}

export function useSetProductStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, isActive }) =>
            productsApi.setStatus(id, isActive),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.products,
            });
        },
    });
}
