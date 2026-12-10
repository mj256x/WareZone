import { apiClient } from '@/services/apiClient';
export const productionApi = {
    list: (params) => apiClient.getPaginated('/production-orders', params),
    get: (id) => apiClient.get(`/production-orders/${id}`),
    create: (input) => apiClient.post('/production-orders', input),
    plan: (id, input) => apiClient.post(`/production-orders/${id}/plan`, input),
    /** POST because it is an action endpoint, but it is read-only: nothing is reserved. */
    checkMaterials: async (id) => (await apiClient.post(`/production-orders/${id}/check-materials`)).data,
    release: (id, idempotencyKey) => apiClient.post(`/production-orders/${id}/release`, {}, { idempotencyKey }),
    start: (id) => apiClient.post(`/production-orders/${id}/start`),
    issueMaterials: (id, lines, idempotencyKey) => apiClient.post(`/production-orders/${id}/issue-materials`, lines ? { lines } : {}, { idempotencyKey }),
    complete: (id, quantityProduced, notes) => apiClient.post(`/production-orders/${id}/complete`, { quantityProduced, notes }),
    cancel: (id, reason) => apiClient.post(`/production-orders/${id}/cancel`, { reason }),
    workOrders: (params) => apiClient.getPaginated('/work-orders', params),
    startWorkOrder: (id) => apiClient.post(`/work-orders/${id}/start`),
    completeWorkOrder: (id, completedQuantity) => apiClient.post(`/work-orders/${id}/complete`, { completedQuantity }),
};
