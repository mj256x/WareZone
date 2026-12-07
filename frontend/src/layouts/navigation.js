/** Sidebar navigation. Items are shown only when the user holds the permission. */
export const NAVIGATION = [
    {
        title: 'Overview',
        items: [
            { to: '/', label: 'Dashboard', icon: 'dashboard', permission: 'reports:read', end: true },
        ],
    },
    {
        title: 'Inventory',
        items: [
            { to: '/products', label: 'Products', icon: 'box', permission: 'products:read' },
            { to: '/inventory', label: 'Stock balances', icon: 'layers', permission: 'inventory:read', end: true },
        ],
    },
    {
        title: 'Procurement',
        items: [
            { to: '/suppliers', label: 'Suppliers', icon: 'truck', permission: 'suppliers:read' },
            { to: '/purchase-orders', label: 'Purchase orders', icon: 'file', permission: 'purchase-orders:read' },
        ],
    },
    {
        title: 'Manufacturing',
        items: [
            { to: '/boms', label: 'Bills of materials', icon: 'list', permission: 'boms:read' },
            { to: '/production-orders', label: 'Production orders', icon: 'factory', permission: 'production:read' },
        ],
    },
    {
        title: 'Quality',
        items: [{ to: '/quality-checks', label: 'Quality checks', icon: 'shield', permission: 'quality:read' }],
    },
    {
        title: 'Administration',
        items: [
            { to: '/users', label: 'Users & roles', icon: 'users', permission: 'users:read' },
            { to: '/settings', label: 'Settings', icon: 'settings', permission: 'settings:manage' },
            { to: '/audit-logs', label: 'Audit log', icon: 'audit', permission: 'audit:read' },
        ],
    },
];
