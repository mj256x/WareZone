import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { ActiveBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Select } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { useSuppliers } from '../hooks';
export default function SuppliersListPage() {
    const list = useListParams({ sortBy: 'name', sortOrder: 'asc', filters: ['isActive'] });
    const suppliers = useSuppliers(list.query);
    return (<>
      <PageHeader title="Suppliers" actions={<Can permission="suppliers:manage"><ButtonLink to="/suppliers/new" variant="primary">New supplier</ButtonLink></Can>}/>
      <Card flush>
        <FilterBar>
          <SearchInput value={list.state.search} onChange={(search) => list.update({ search })} placeholder="Search code, name, contact"/>
          <Select aria-label="Status" value={list.state.filters.isActive} onChange={(e) => list.update({ isActive: e.target.value })}>
            <option value="">Any status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </FilterBar>
        <DataTable rows={suppliers.data?.items} rowKey={(s) => s.id} loading={suppliers.isPending} error={suppliers.error} onRetry={() => void suppliers.refetch()} sortBy={list.state.sortBy} sortOrder={list.state.sortOrder} onSort={list.toggleSort} columns={[
            { key: 'code', header: 'Code', sortKey: 'code', render: (s) => <span className="mono">{s.code}</span> },
            { key: 'name', header: 'Name', sortKey: 'name', render: (s) => <Link to={`/suppliers/${s.id}/edit`}>{s.name}</Link> },
            { key: 'contact', header: 'Contact', render: (s) => s.contactName ?? '-' },
            { key: 'email', header: 'Email', render: (s) => s.email ?? '-' },
            { key: 'phone', header: 'Phone', render: (s) => s.phone ?? '-' },
            { key: 'terms', header: 'Payment terms', render: (s) => s.paymentTerms ?? '-' },
            { key: 'open', header: 'Open POs', numeric: true, render: (s) => (s.openPurchaseOrders > 0 ? <Link to={`/purchase-orders?supplierId=${s.id}`}>{s.openPurchaseOrders}</Link> : 0) },
            { key: 'status', header: 'Status', render: (s) => <ActiveBadge active={s.isActive}/> },
        ]}/>
        <Pagination meta={suppliers.data?.meta} onPageChange={list.setPage}/>
      </Card>
    </>);
}
