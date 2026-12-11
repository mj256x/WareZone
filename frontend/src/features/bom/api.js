import { apiClient } from '@/services/apiClient';
export const bomApi = {
    list: (params) => apiClient.getPaginated('/boms', params),
    get: (id) => apiClient.get(`/boms/${id}`),
    create: (input) => apiClient.post('/boms', input),
    update: (id, input) => apiClient.patch(`/boms/${id}`, input),
    activate: (id) => apiClient.post(`/boms/${id}/activate`),
    newVersion: (id) => apiClient.post(`/boms/${id}/new-version`),
    requirements: (id, quantity, warehouseId) => apiClient.get(`/boms/${id}/requirements`, { quantity, warehouseId }),
};
