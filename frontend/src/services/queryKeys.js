/**
 * Shared TanStack Query key roots. Features build their keys from these so
 * cross-feature invalidation (e.g. a goods receipt refreshing inventory views)
 * stays consistent across the team.
 */
export const queryKeys = {
    products: ['products'],
    units: ['units'],
    warehouses: ['warehouses'],
    inventory: ['inventory'],
    suppliers: ['suppliers'],
    purchaseOrders: ['purchase-orders'],
    boms: ['boms'],
    productionOrders: ['production-orders'],
    workOrders: ['work-orders'],
    qualityChecks: ['quality-checks'],
    users: ['users'],
    roles: ['roles'],
    settings: ['settings'],
    dashboard: ['dashboard'],
    reports: ['reports'],
    auditLogs: ['audit-logs'],
};
/** Everything that displays stock quantities. Call after any inventory-changing mutation. */
export async function invalidateStockViews(queryClient) {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.inventory }),
        queryClient.invalidateQueries({ queryKey: queryKeys.products }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
    ]);
}
