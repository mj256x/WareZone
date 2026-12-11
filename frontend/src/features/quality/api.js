import { apiClient } from '@/services/apiClient';
export const qualityApi = {
    async list(params) {
        const envelope = await apiClient.getEnvelope('/quality-checks', params);
        const meta = envelope.meta;
        return {
            items: envelope.data,
            meta: meta ?? { page: 1, pageSize: envelope.data.length, total: envelope.data.length, totalPages: 1 },
            totals: meta?.totals ?? { inspected: 0, accepted: 0, rejected: 0 },
        };
    },
    get: (id) => apiClient.get(`/quality-checks/${id}`),
    create: (input) => apiClient.post('/quality-checks', input),
    approve: (id, notes, idempotencyKey) => apiClient.post(`/quality-checks/${id}/approve`, { notes }, { idempotencyKey }),
    reject: (id, reason) => apiClient.post(`/quality-checks/${id}/reject`, { reason }),
};
