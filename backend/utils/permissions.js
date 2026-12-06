const ALL = [
  'users:read','users:manage','settings:manage','audit:read',
  'products:read','products:manage','units:manage','warehouses:manage',
  'inventory:read','inventory:adjust','suppliers:read','suppliers:manage',
  'purchase-orders:read','purchase-orders:manage','purchase-orders:receive',
  'boms:read','boms:manage','production:read','production:manage',
  'production:issue-materials','work-orders:read','work-orders:execute',
  'quality:read','quality:inspect','quality:decide','reports:read',
];
const READ_ONLY = [
  'products:read','inventory:read','suppliers:read','purchase-orders:read',
  'boms:read','production:read','work-orders:read','quality:read','reports:read',
];
const ROLE_PERMISSIONS = {
  ADMIN: ALL,
  INVENTORY_MANAGER: ['products:read','products:manage','inventory:read','inventory:adjust','warehouses:manage','reports:read'],
  PROCUREMENT_OFFICER: ['products:read','inventory:read','suppliers:read','suppliers:manage','purchase-orders:read','purchase-orders:manage','purchase-orders:receive','reports:read'],
  PRODUCTION_MANAGER: ['products:read','inventory:read','boms:read','boms:manage','production:read','production:manage','production:issue-materials','work-orders:read','work-orders:execute','quality:read','reports:read'],
  QUALITY_INSPECTOR: ['products:read','production:read','work-orders:read','quality:read','quality:inspect','quality:decide','reports:read'],
  OPERATOR: ['products:read','production:read','work-orders:read','work-orders:execute'],
};
function permissionsForRole(role) {
  return ROLE_PERMISSIONS[String(role || 'OPERATOR').toUpperCase()] || ROLE_PERMISSIONS['OPERATOR'];
}
module.exports = { permissionsForRole };
