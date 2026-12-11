import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Select } from '@/components/ui/FormControls';
import { StatCard } from '@/components/ui/StatCard';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { formatDateTime, formatPercent, formatQuantity, humanize } from '@/utils/format';
import { useQualityChecks } from '../hooks';
const RESULTS = ['PASS', 'PARTIAL_PASS', 'FAIL', 'REWORK', 'SCRAP'];
export default function QualityChecksListPage() {
    const list = useListParams({ sortBy: 'createdAt', filters: ['status', 'result', 'productionOrderId'] });
    const checks = useQualityChecks(list.query);
    const totals = checks.data?.totals;
    const decided = (totals?.accepted ?? 0) + (totals?.rejected ?? 0);
    return (<>
      <PageHeader title="Quality checks" subtitle="Finished goods enter stock only after an inspection is approved" actions={<Can permission="quality:inspect"><ButtonLink to="/quality-checks/new" variant="primary">New inspection</ButtonLink></Can>}/>
      <div className="grid grid-4">
        <StatCard label="Inspected (not voided)" value={formatQuantity(totals?.inspected ?? 0)}/>
        <StatCard label="Accepted (approved)" value={formatQuantity(totals?.accepted ?? 0)}/>
        <StatCard label="Rejected (approved)" value={formatQuantity(totals?.rejected ?? 0)} tone={(totals?.rejected ?? 0) > 0 ? 'warning' : 'default'}/>
        <StatCard label="Acceptance rate" value={decided > 0 ? formatPercent(((totals?.accepted ?? 0) / decided) * 100) : '-'} hint="Of approved inspections in this view"/>
      </div>
      <Card flush>
        <FilterBar>
          <SearchInput value={list.state.search} onChange={(search) => list.update({ search })} placeholder="Search check, order or product"/>
          <Select aria-label="Status" value={list.state.filters.status} onChange={(e) => list.update({ status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending approval</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected (voided)</option>
          </Select>
          <Select aria-label="Result" value={list.state.filters.result} onChange={(e) => list.update({ result: e.target.value })}>
            <option value="">All results</option>
            {RESULTS.map((r) => <option key={r} value={r}>{humanize(r)}</option>)}
          </Select>
        </FilterBar>
        <DataTable rows={checks.data?.items} rowKey={(q) => q.id} loading={checks.isPending} error={checks.error} onRetry={() => void checks.refetch()} sortBy={list.state.sortBy} sortOrder={list.state.sortOrder} onSort={list.toggleSort} emptyTitle="No inspections" columns={[
            { key: 'no', header: 'Check', sortKey: 'checkNumber', render: (q) => <Link className="mono" to={`/quality-checks/${q.id}`}>{q.checkNumber}</Link> },
            { key: 'order', header: 'Production order', render: (q) => <Link className="mono" to={`/production-orders/${q.productionOrderId}`}>{q.productionOrderNumber}</Link> },
            { key: 'product', header: 'Product', render: (q) => q.productName },
            { key: 'result', header: 'Result', render: (q) => <StatusBadge status={q.result}/> },
            { key: 'status', header: 'Status', sortKey: 'status', render: (q) => <StatusBadge status={q.status}/> },
            { key: 'inspected', header: 'Inspected', numeric: true, render: (q) => formatQuantity(q.inspectedQuantity) },
            { key: 'accepted', header: 'Accepted', numeric: true, render: (q) => <span className="text-success">{formatQuantity(q.acceptedQuantity)}</span> },
            { key: 'rejected', header: 'Rejected', numeric: true, render: (q) => <span className={q.rejectedQuantity > 0 ? 'text-danger' : undefined}>{formatQuantity(q.rejectedQuantity)}</span> },
            { key: 'by', header: 'Inspector', render: (q) => q.inspectedByName },
            { key: 'when', header: 'Inspected', sortKey: 'createdAt', render: (q) => formatDateTime(q.inspectedAt) },
        ]}/>
        <Pagination meta={checks.data?.meta} onPageChange={list.setPage}/>
      </Card>
    </>);
}
