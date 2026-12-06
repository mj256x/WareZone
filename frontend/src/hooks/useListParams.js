import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
/**
 * Keeps list state (page, sort, search, filters) in the URL so lists are
 * shareable and survive refresh/back navigation.
 */
export function useListParams(defaults) {
    const [params, setParams] = useSearchParams();
    const filterNames = useMemo(() => defaults.filters ?? [], [defaults.filters]);
    const state = useMemo(() => ({
        page: Number(params.get('page') ?? 1) || 1,
        pageSize: defaults.pageSize ?? 20,
        sortBy: params.get('sortBy') ?? defaults.sortBy,
        sortOrder: params.get('sortOrder') ?? defaults.sortOrder ?? 'desc',
        search: params.get('search') ?? '',
        filters: Object.fromEntries(filterNames.map((name) => [name, params.get(name) ?? ''])),
    }), [params, defaults.pageSize, defaults.sortBy, defaults.sortOrder, filterNames]);
    const update = useCallback((changes, resetPage = true) => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            for (const [key, value] of Object.entries(changes)) {
                if (value === undefined || value === '')
                    next.delete(key);
                else
                    next.set(key, String(value));
            }
            if (resetPage && !('page' in changes))
                next.delete('page');
            return next;
        }, { replace: true });
    }, [setParams]);
    const toggleSort = useCallback((sortBy) => {
        const sortOrder = state.sortBy === sortBy && state.sortOrder === 'asc' ? 'desc' : 'asc';
        update({ sortBy, sortOrder });
    }, [state.sortBy, state.sortOrder, update]);
    /** Query object ready for apiClient.getPaginated(). */
    const query = useMemo(() => ({
        page: state.page,
        pageSize: state.pageSize,
        sortBy: state.sortBy,
        sortOrder: state.sortOrder,
        search: state.search || undefined,
        ...Object.fromEntries(Object.entries(state.filters).filter(([, value]) => value !== '')),
    }), [state]);
    return { state, query, update, toggleSort, setPage: (page) => update({ page }, false) };
}
