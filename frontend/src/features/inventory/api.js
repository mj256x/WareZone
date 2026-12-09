import { apiClient } from '@/services/apiClient';

export const inventoryApi = {
    balances: (params) =>
        apiClient.getPaginated('/inventory/balances', params),

    movements: (params) =>
        apiClient.getPaginated('/inventory/movements', params),

    lowStock: (params) =>
        apiClient.get('/inventory/low-stock', params),

    createAdjustment: (input, idempotencyKey) =>
        apiClient.post('/inventory/adjustments', input, { idempotencyKey }),

    createWarehouse: (input) =>
        apiClient.post('/warehouses', input),

    updateWarehouse: (id, input) =>
        apiClient.patch(`/warehouses/${id}`, input),
};
