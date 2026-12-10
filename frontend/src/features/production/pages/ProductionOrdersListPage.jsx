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
import { formatDate, formatQuantity, humanize } from '@/utils/format';
import { useProductionOrders } from '../hooks';
const STATUSES = ['DRAFT', 'PLANNED', 'RELEASED', 'IN_PROGRESS', 'PENDING_QC', 'COMPLETED', 'CANCELLED'];
export default function ProductionOrdersListPage() {
    const locale = useUiStore((state) => state.locale);
    const list = useListParams({ sortBy: 'createdAt', filters: ['status'] });
    const orders = useProductionOrders(list.query);
    return (<>
      <PageHeader title="Production orders" actions={<Can permission="production:manage"><ButtonLink to="/production-orders/new" variant="primary">New production order</ButtonLink></Can>}/>
      <Card flush>
        <FilterBar>
          <SearchInput value={list.state.search} onChange={(search) => list.update({ search })} placeholder="Search order or product"/>
          <Select aria-label="Status" value={list.state.filters.status} onChange={(e) => list.update({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="PLANNED,RELEASED,IN_PROGRESS,PENDING_QC">Active</option>
            {STATUSES.map((s) => <option key={s} value={s}>{translateVisibleText(humanize(s), locale)}</option>)}
          </Select>
        </FilterBar>
        <DataTable rows={orders.data?.items} rowKey={(o) => o.id} loading={orders.isPending} error={orders.error} onRetry={() => void orders.refetch()} sortBy={list.state.sortBy} sortOrder={list.state.sortOrder} onSort={list.toggleSort} emptyTitle="No production orders" columns={[
            { key: 'no', header: 'Order', sortKey: 'orderNumber', render: (o) => <Link className="mono" to={`/production-orders/${o.id}`}>{o.orderNumber}</Link> },
            { key: 'product', header: 'Product', render: (o) => <><span className="mono">{o.productSku}</span> {o.productName}</> },
            { key: 'status', header: 'Status', sortKey: 'status', render: (o) => <StatusBadge status={o.status}/> },
            { key: 'qty', header: 'Ordered', numeric: true, render: (o) => `${formatQuantity(o.quantityOrdered)} ${o.uomCode}` },
            { key: 'accepted', header: 'Accepted', numeric: true, render: (o) => formatQuantity(o.quantityAccepted) },
            { key: 'progress', header: 'Work orders', render: (o) => (o.workOrdersTotal > 0 ? (<div className="row" style={{ flexWrap: 'nowrap' }}><ProgressBar value={o.workOrdersCompleted} max={o.workOrdersTotal}/><span className="subtle">{o.workOrdersCompleted}/{o.workOrdersTotal}</span></div>) : '-') },
            { key: 'start', header: 'Planned start', sortKey: 'plannedStartDate', render: (o) => formatDate(o.plannedStartDate) },
            { key: 'bom', header: 'BOM', render: (o) => `v${o.bomVersion}` },
        ]}/>
        <Pagination meta={orders.data?.meta} onPageChange={list.setPage}/>
      </Card>
    </>);
}
