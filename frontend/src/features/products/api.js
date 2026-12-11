import { apiClient } from '@/services/apiClient';

export const productsApi = {
    list: (params) => apiClient.getPaginated('/products', params),
    get: (id) => apiClient.get(`/products/${id}`),
    create: (productData) => apiClient.post('/products', productData),
    update: (id, productData) => apiClient.patch(`/products/${id}`, productData),
    setStatus: (id, isActive) =>
        apiClient.patch(`/products/${id}/status`, { isActive }),
};
