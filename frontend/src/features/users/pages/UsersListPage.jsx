import { displayName } from '@/utils/displayName';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { ActiveBadge, Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Select } from '@/components/ui/FormControls';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { useCurrentUser } from '@/hooks/usePermission';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import { useUiStore } from '@/stores/uiStore';
import { translateVisibleText } from '@/i18n';
import { useRoles, useSetUserStatus, useUsers } from '../hooks';
export default function UsersListPage() {
    const locale = useUiStore((state) => state.locale);
    const list = useListParams({ sortBy: 'createdAt', filters: ['role', 'isActive'] });
    const users = useUsers(list.query);
    const roles = useRoles();
    const me = useCurrentUser();
    const setStatus = useSetUserStatus();
    const [target, setTarget] = useState(null);
    return (<>
      <PageHeader title="Users & roles" subtitle="Each user has exactly one role; permissions are enforced by the API" actions={<Can permission="users:manage"><ButtonLink to="/users/new" variant="primary">New user</ButtonLink></Can>}/>
      <Card flush>
        <FilterBar>
          <SearchInput value={list.state.search} onChange={(search) => list.update({ search })} placeholder="Search name or email"/>
          <Select aria-label="Role" value={list.state.filters.role} onChange={(e) => list.update({ role: e.target.value })}>
            <option value="">All roles</option>
            {roles.data?.map((role) => <option key={role.code} value={role.code}>{translateVisibleText(role.name, locale)}</option>)}
          </Select>
          <Select aria-label="Status" value={list.state.filters.isActive} onChange={(e) => list.update({ isActive: e.target.value })}>
            <option value="">Any status</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </FilterBar>
        <DataTable rows={users.data?.items} rowKey={(u) => u.id} loading={users.isPending} error={users.error} onRetry={() => void users.refetch()} sortBy={list.state.sortBy} sortOrder={list.state.sortOrder} onSort={list.toggleSort} columns={[
            { key: 'name', header: 'Name', sortKey: 'fullName', render: (u) => <Link to={`/users/${u.id}/edit`}>{displayName(u, locale)}</Link> },
            { key: 'email', header: 'Email', sortKey: 'email', render: (u) => u.email },
            { key: 'role', header: 'Role', render: (u) => <Badge tone="primary">{translateVisibleText(u.roleName, locale)}</Badge> },
            { key: 'status', header: 'Status', render: (u) => <ActiveBadge active={u.isActive}/> },
            { key: 'login', header: 'Last sign-in', sortKey: 'lastLoginAt', render: (u) => formatDateTime(u.lastLoginAt) },
            { key: 'actions', header: '', render: (u) => (<Can permission="users:manage">
                {u.id !== me?.id ? <Button size="sm" onClick={() => setTarget(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</Button> : <span className="subtle">You</span>}
              </Can>) },
        ]}/>
        <Pagination meta={users.data?.meta} onPageChange={list.setPage}/>
      </Card>
      <ConfirmDialog open={Boolean(target)} title={target?.isActive ? `Deactivate ${target.fullName}` : `Activate ${target?.fullName ?? ''}`} message={target?.isActive ? 'The user is signed out immediately and can no longer sign in. History is kept.' : 'The user will be able to sign in again.'} confirmLabel={target?.isActive ? 'Deactivate' : 'Activate'} tone={target?.isActive ? 'danger' : 'primary'} loading={setStatus.isPending} onClose={() => setTarget(null)} onConfirm={() => target && setStatus.mutate({ id: target.id, isActive: !target.isActive }, {
            onSuccess: (r) => { toast.success(r.message); setTarget(null); },
            onError: (error) => toast.error('Could not change status', error.message),
        })}/>
    </>);
}
