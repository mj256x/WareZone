import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Select } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { formatDateTime } from '@/utils/format';
import { useBoms } from '../hooks';
export default function BomListPage() {
    const list = useListParams({ sortBy: 'createdAt', filters: ['status', 'productId'] });
    const boms = useBoms(list.query);
    return (<>
      <PageHeader title="Bills of materials" subtitle="Single-level, versioned. Quantities are per one finished unit." actions={<Can permission="boms:manage"><ButtonLink to="/boms/new" variant="primary">New BOM</ButtonLink></Can>}/>
      <Card flush>
        <FilterBar>
          <SearchInput value={list.state.search} onChange={(search) => list.update({ search })} placeholder="Search product or BOM"/>
          <Select aria-label="Status" value={list.state.filters.status} onChange={(e) => list.update({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
        </FilterBar>
        <DataTable rows={boms.data?.items} rowKey={(b) => b.id} loading={boms.isPending} error={boms.error} onRetry={() => void boms.refetch()} sortBy={list.state.sortBy} sortOrder={list.state.sortOrder} onSort={list.toggleSort} emptyTitle="No BOMs yet" columns={[
            { key: 'product', header: 'Finished product', sortKey: 'productName', render: (b) => <Link to={`/boms/${b.id}`}><span className="mono">{b.productSku}</span> {b.productName}</Link> },
            { key: 'name', header: 'BOM name', render: (b) => b.name },
            { key: 'version', header: 'Version', sortKey: 'version', numeric: true, render: (b) => `v${b.version}` },
            { key: 'status', header: 'Status', sortKey: 'status', render: (b) => <StatusBadge status={b.status}/> },
            { key: 'items', header: 'Components', numeric: true, render: (b) => b.itemCount },
            { key: 'activated', header: 'Activated', render: (b) => formatDateTime(b.activatedAt) },
            { key: 'created', header: 'Created', sortKey: 'createdAt', render: (b) => `${formatDateTime(b.createdAt)} · ${b.createdByName}` },
        ]}/>
        <Pagination meta={boms.data?.meta} onPageChange={list.setPage}/>
      </Card>
    </>);
}
