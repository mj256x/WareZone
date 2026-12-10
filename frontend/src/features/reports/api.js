import { apiClient } from '@/services/apiClient';
export const reportsApi = {
    dashboard: () => apiClient.get('/dashboard/summary'),
    inventory: (params) => apiClient.get('/reports/inventory', params),
    production: (params) => apiClient.get('/reports/production', params),
    procurement: (params) => apiClient.get('/reports/procurement', params),
};
