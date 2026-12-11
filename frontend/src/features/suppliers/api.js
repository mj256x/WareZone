import { apiClient } from '@/services/apiClient';
export const suppliersApi = {
    list: (params) => apiClient.getPaginated('/suppliers', params),
    get: (id) => apiClient.get(`/suppliers/${id}`),
    create: (input) => apiClient.post('/suppliers', input),
    update: (id, input) => apiClient.patch(`/suppliers/${id}`, input),
};
