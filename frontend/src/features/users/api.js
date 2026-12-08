import { apiClient } from '@/services/apiClient';
export const usersApi = {
    list: (params) => apiClient.getPaginated('/users', params),
    get: (id) => apiClient.get(`/users/${id}`),
    roles: () => apiClient.get('/roles'),
    create: (input) => apiClient.post('/users', input),
    update: (id, input) => apiClient.patch(`/users/${id}`, input),
    setStatus: (id, isActive) => apiClient.patch(`/users/${id}/status`, { isActive }),
};
