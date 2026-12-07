import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { queryKeys } from '@/services/queryKeys';
/** Active products of one type, for pickers (cached and shared by every form). */
export function useProductOptions(productType) {
    return useQuery({
        queryKey: [...queryKeys.products, 'options', productType ?? 'ALL'],
        queryFn: async () => (await apiClient.getPaginated('/products', {
            productType,
            isActive: true,
            pageSize: 100,
            sortBy: 'sku',
            sortOrder: 'asc',
        })).items,
        staleTime: 30_000,
    });
}
