import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/queryKeys';
import { usersApi } from './api';
export function useUsers(params) {
    return useQuery({ queryKey: [...queryKeys.users, 'list', params], queryFn: () => usersApi.list(params), placeholderData: keepPreviousData });
}
export function useUser(id) {
    return useQuery({ queryKey: [...queryKeys.users, 'detail', id], queryFn: () => usersApi.get(id ?? ''), enabled: Boolean(id) });
}
export function useRoles() {
    return useQuery({ queryKey: queryKeys.roles, queryFn: usersApi.roles, staleTime: 10 * 60_000 });
}
export function useSaveUser(id) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input) => (id ? usersApi.update(id, input) : usersApi.create(input)),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.users }),
    });
}
export function useSetUserStatus() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, isActive }) => usersApi.setStatus(id, isActive),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.users }),
    });
}
