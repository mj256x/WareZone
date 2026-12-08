import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { apiClient } from '@/services/apiClient';
import { queryKeys } from '@/services/queryKeys';
import { useListParams } from '@/hooks/useListParams';
import { formatDateTime } from '@/utils/format';
export default function AuditLogPage() {
    const list = useListParams({ sortBy: 'createdAt', filters: ['action', 'entityType'], pageSize: 50 });
    const { page, pageSize } = list.query;
    const params = { page, pageSize, action: list.state.filters.action || undefined, entityType: list.state.filters.entityType || undefined };
    const logs = useQuery({ queryKey: [...queryKeys.auditLogs, params], queryFn: () => apiClient.getPaginated('/audit-logs', params), placeholderData: keepPreviousData });
    return (<>
      <PageHeader title="Audit log" subtitle="Append-only record of important actions"/>
      <Card flush>
        <FilterBar>
          <Input aria-label="Action" placeholder="Action, e.g. PRODUCTION_ORDER.RELEASE" value={list.state.filters.action} onChange={(e) => list.update({ action: e.target.value.toUpperCase() })}/>
          <Input aria-label="Entity type" placeholder="Entity, e.g. PURCHASE_ORDER" value={list.state.filters.entityType} onChange={(e) => list.update({ entityType: e.target.value.toUpperCase() })}/>
        </FilterBar>
        <DataTable rows={logs.data?.items} rowKey={(l) => String(l.id)} loading={logs.isPending} error={logs.error} columns={[
            { key: 'when', header: 'When', render: (l) => <span className="nowrap">{formatDateTime(l.createdAt)}</span> },
            { key: 'user', header: 'User', render: (l) => l.userName ?? <span className="subtle">system / anonymous</span> },
            { key: 'action', header: 'Action', render: (l) => <span className="mono">{l.action}</span> },
            { key: 'entity', header: 'Entity', render: (l) => <span className="mono subtle">{l.entityType}</span> },
            { key: 'details', header: 'Details', render: (l) => <code style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', display: 'block', maxWidth: 520 }}>{JSON.stringify(l.details)}</code> },
            { key: 'ip', header: 'IP', render: (l) => <span className="subtle">{l.ipAddress ?? '-'}</span> },
        ]}/>
        <Pagination meta={logs.data?.meta} onPageChange={list.setPage}/>
      </Card>
    </>);
}
