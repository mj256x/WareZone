import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Select } from '@/components/ui/FormControls';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { useUiStore } from '@/stores/uiStore';
import { translateVisibleText } from '@/i18n';
import { formatDate, formatMoney, humanize } from '@/utils/format';
import { useActiveSuppliers } from '@/features/suppliers/hooks';
import { usePurchaseOrders } from '../hooks';
const STATUSES = ['DRAFT', 'SUBMITTED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'];
export default function PurchaseOrdersListPage() {
    const locale = useUiStore((state) => state.locale);
    const list = useListParams({ sortBy: 'createdAt', filters: ['status', 'supplierId', 'productionOrderId'] });
    const orders = usePurchaseOrders(list.query);
    const suppliers = useActiveSuppliers();
    return (<>
      <PageHeader title="Purchase orders" subtitle="Stock increases only when goods are received" actions={<Can permission="purchase-orders:manage"><ButtonLink to="/purchase-orders/new" variant="primary">New purchase order</ButtonLink></Can>}/>
      <Card flush>
        <FilterBar>
          <SearchInput value={list.state.search} onChange={(search) => list.update({ search })} placeholder="Search PO number or supplier"/>
          <Select aria-label="Status" value={list.state.filters.status} onChange={(e) => list.update({ status: e.target.value })}>
            <option value="">All statuses</option>
            {STATUSES.map((status) => <option key={status} value={status}>{translateVisibleText(humanize(status), locale)}</option>)}
          </Select>
          <Select aria-label="Supplier" value={list.state.filters.supplierId} onChange={(e) => list.update({ supplierId: e.target.value })}>
            <option value="">All suppliers</option>
            {suppliers.data?.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </FilterBar>
        <DataTable rows={orders.data?.items} rowKey={(po) => po.id} loading={orders.isPending} error={orders.error} onRetry={() => void orders.refetch()} sortBy={list.state.sortBy} sortOrder={list.state.sortOrder} onSort={list.toggleSort} emptyTitle="No purchase orders" columns={[
            { key: 'po', header: 'PO', sortKey: 'poNumber', render: (po) => <Link className="mono" to={`/purchase-orders/${po.id}`}>{po.poNumber}</Link> },
            { key: 'supplier', header: 'Supplier', render: (po) => po.supplierName },
            { key: 'status', header: 'Status', sortKey: 'status', render: (po) => <StatusBadge status={po.status}/> },
            { key: 'date', header: 'Order date', sortKey: 'orderDate', render: (po) => formatDate(po.orderDate) },
            { key: 'expected', header: 'Expected', sortKey: 'expectedDate', render: (po) => formatDate(po.expectedDate) },
            { key: 'items', header: 'Lines', numeric: true, render: (po) => po.itemCount },
            { key: 'total', header: 'Total', numeric: true, render: (po) => formatMoney(po.totalAmount, po.currencyCode) },
            { key: 'received', header: 'Received', render: (po) => (<div className="row" style={{ flexWrap: 'nowrap' }}><ProgressBar value={po.receivedPercent} max={100} tone={po.receivedPercent >= 100 ? 'success' : 'primary'}/><span className="subtle">{po.receivedPercent}%</span></div>) },
            { key: 'mo', header: 'For production', render: (po) => (po.productionOrderId ? <Link className="mono" to={`/production-orders/${po.productionOrderId}`}>{po.productionOrderNumber}</Link> : '-') },
        ]}/>
        <Pagination meta={orders.data?.meta} onPageChange={list.setPage}/>
      </Card>
    </>);
}
