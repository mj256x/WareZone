import { apiClient } from '@/services/apiClient';
export const procurementApi = {
    list: (params) => apiClient.getPaginated('/purchase-orders', params),
    get: (id) => apiClient.get(`/purchase-orders/${id}`),
    create: (input) => apiClient.post('/purchase-orders', input),
    update: (id, input) => apiClient.patch(`/purchase-orders/${id}`, input),
    submit: (id) => apiClient.post(`/purchase-orders/${id}/submit`),
    cancel: (id, reason) => apiClient.post(`/purchase-orders/${id}/cancel`, { reason }),
    receipts: (id) => apiClient.get(`/purchase-orders/${id}/receipts`),
    receive: (id, input, idempotencyKey) => apiClient.post(`/purchase-orders/${id}/receipts`, input, { idempotencyKey }),
};
