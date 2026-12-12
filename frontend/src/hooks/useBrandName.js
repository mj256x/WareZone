import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';

/** System name, edited from Settings > Company name. */
export function useBrandName() {
    const brand = useQuery({
        queryKey: ['brand'],
        queryFn: () => apiClient.get('/brand'),
        staleTime: 5 * 60_000,
    });
    return brand.data?.companyName || 'WareZone ERP';
}
