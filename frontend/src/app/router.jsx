import { createBrowserRouter } from 'react-router';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { ProtectedRoute } from '@/components/common/ProtectedRoute';
import { LoadingState } from '@/components/common/QueryState';
/** Lazy-loaded page guarded by a permission (code-split per page). */
function page(path, load, permission) {
    return {
        path,
        lazy: async () => {
            const { default: Page } = await load();
            return {
                Component: () => (
                <ProtectedRoute permission={permission}>
                    <Page />
                </ProtectedRoute>
            ),
            };
        },
    };
}
export const routes = [
    {
        element: <AuthLayout />,
        children: [
            { path: '/login', lazy: async () => ({ Component: (await import('@/features/auth/LoginPage')).default }) },
        ],
    },
    { path: '/unauthorized', lazy: async () => ({ Component: (await import('@/pages/UnauthorizedPage')).default }) },
    {
        path: '/',
        element: (<ProtectedRoute>
        <DashboardLayout />
        </ProtectedRoute>),
        hydrateFallbackElement: <LoadingState />,
        children: [
            { index: true, lazy: page('', () => import('@/features/reports/pages/DashboardPage'), 'reports:read').lazy },
            page('reports', () => import('@/features/reports/pages/ReportsPage'), 'reports:read'),
            page('products', () => import('@/features/products/pages/ProductsListPage'), 'products:read'),
            page('products/new', () => import('@/features/products/pages/ProductFormPage'), 'products:manage'),
            page('products/:id', () => import('@/features/products/pages/ProductDetailsPage'), 'products:read'),
            page('products/:id/edit', () => import('@/features/products/pages/ProductFormPage'), 'products:manage'),
            page('inventory', () => import('@/features/inventory/pages/InventoryBalancesPage'), 'inventory:read'),
            page('inventory/movements', () => import('@/features/inventory/pages/StockMovementsPage'), 'inventory:read'),
            page('inventory/low-stock', () => import('@/features/inventory/pages/LowStockPage'), 'inventory:read'),
            page('inventory/adjustments/new', () => import('@/features/inventory/pages/StockAdjustmentPage'), 'inventory:adjust'),
            page('warehouses', () => import('@/features/inventory/pages/WarehousesPage'), 'inventory:read'),
            page('suppliers', () => import('@/features/suppliers/pages/SuppliersListPage'), 'suppliers:read'),
            page('suppliers/new', () => import('@/features/suppliers/pages/SupplierFormPage'), 'suppliers:manage'),
            page('suppliers/:id/edit', () => import('@/features/suppliers/pages/SupplierFormPage'), 'suppliers:read'),
            page('purchase-orders', () => import('@/features/procurement/pages/PurchaseOrdersListPage'), 'purchase-orders:read'),
            page('purchase-orders/new', () => import('@/features/procurement/pages/PurchaseOrderFormPage'), 'purchase-orders:manage'),
            page('purchase-orders/:id', () => import('@/features/procurement/pages/PurchaseOrderDetailsPage'), 'purchase-orders:read'),
            page('purchase-orders/:id/edit', () => import('@/features/procurement/pages/PurchaseOrderFormPage'), 'purchase-orders:manage'),
            page('purchase-orders/:id/receive', () => import('@/features/procurement/pages/GoodsReceiptPage'), 'purchase-orders:receive'),
            page('boms', () => import('@/features/bom/pages/BomListPage'), 'boms:read'),
            page('boms/new', () => import('@/features/bom/pages/BomFormPage'), 'boms:manage'),
            page('boms/:id', () => import('@/features/bom/pages/BomDetailsPage'), 'boms:read'),
            page('boms/:id/edit', () => import('@/features/bom/pages/BomFormPage'), 'boms:manage'),
            page('production-orders', () => import('@/features/production/pages/ProductionOrdersListPage'), 'production:read'),
            page('production-orders/new', () => import('@/features/production/pages/ProductionOrderFormPage'), 'production:manage'),
            page('production-orders/:id', () => import('@/features/production/pages/ProductionOrderDetailsPage'), 'production:read'),
            page('work-orders', () => import('@/features/production/pages/WorkOrdersBoardPage'), 'work-orders:read'),
            page('quality-checks', () => import('@/features/quality/pages/QualityChecksListPage'), 'quality:read'),
            page('quality-checks/new', () => import('@/features/quality/pages/QualityCheckFormPage'), 'quality:inspect'),
            page('quality-checks/:id', () => import('@/features/quality/pages/QualityCheckDetailsPage'), 'quality:read'),
            page('users', () => import('@/features/users/pages/UsersListPage'), 'users:read'),
            page('users/new', () => import('@/features/users/pages/UserFormPage'), 'users:manage'),
            page('users/:id/edit', () => import('@/features/users/pages/UserFormPage'), 'users:manage'),
            page('settings', () => import('@/features/settings/pages/SettingsPage'), 'settings:manage'),
            page('audit-logs', () => import('@/features/settings/pages/AuditLogPage'), 'audit:read'),
            { path: '*', lazy: async () => ({ Component: (await import('@/pages/NotFoundPage')).default }) },
        ],
    },
];
export const router = createBrowserRouter(routes);
