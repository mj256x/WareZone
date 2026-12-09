import { Link } from 'react-router';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Checkbox, Select } from '@/components/ui/FormControls';
import { ButtonLink } from '@/components/ui/Button';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { formatDateTime, formatQuantity } from '@/utils/format';

import { useBalances } from '../hooks';

const FILTERS = ['warehouseId', 'productType', 'lowStockOnly'];

export default function InventoryBalancesPage() {
    const list = useListParams({
        sortBy: 'sku',
        sortOrder: 'asc',
        filters: FILTERS,
        pageSize: 25,
    });

    const balances = useBalances(list.query);

    const columns = [
        {
            key: 'sku',
            header: 'SKU',
            sortKey: 'sku',
            render: (row) => (
                <Link className="mono" to={`/products/${row.productId}`}>
                    {row.sku}
                </Link>
            ),
        },
        {
            key: 'name',
            header: 'Product',
            sortKey: 'name',
            render: (row) => row.productName,
        },
        {
            key: 'type',
            header: 'Type',
            render: (row) => <StatusBadge status={row.productType} />,
        },
        {
            key: 'wh',
            header: 'Warehouse',
            render: (row) => row.warehouseCode,
        },
        {
            key: 'onHand',
            header: 'On hand',
            sortKey: 'onHand',
            numeric: true,
            render: (row) => formatQuantity(row.onHand),
        },
        {
            key: 'reserved',
            header: 'Reserved',
            numeric: true,
            render: (row) => formatQuantity(row.reserved),
        },
        {
            key: 'available',
            header: 'Available',
            sortKey: 'available',
            numeric: true,
            render: (row) => <strong>{formatQuantity(row.available)}</strong>,
        },
        {
            key: 'uom',
            header: 'Unit',
            render: (row) => row.uomCode,
        },
        {
            key: 'min',
            header: 'Min',
            numeric: true,
            render: (row) =>
                row.minStock > 0 ? formatQuantity(row.minStock) : '-',
        },
        {
            key: 'flag',
            header: '',
            render: (row) =>
                row.isLowStock ? <Badge tone="danger">Low</Badge> : null,
        },
        {
            key: 'updated',
            header: 'Updated',
            sortKey: 'updatedAt',
            render: (row) => (
                <span className="subtle">{formatDateTime(row.updatedAt)}</span>
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Stock balances"
                subtitle="Available = on hand - reserved for released production orders"
                actions={
                    <Can permission="inventory:adjust">
                        <ButtonLink
                            to="/inventory/adjustments/new"
                            variant="primary"
                        >
                            Adjust stock
                        </ButtonLink>
                    </Can>
                }
            />

            <Card flush>
                <FilterBar>
                    <SearchInput
                        value={list.state.search}
                        onChange={(search) => list.update({ search })}
                        placeholder="Search SKU or name"
                    />

                    <WarehouseSelect
                        allowAll
                        aria-label="Warehouse"
                        value={list.state.filters.warehouseId}
                        onChange={(event) =>
                            list.update({ warehouseId: event.target.value })
                        }
                    />

                    <Select
                        aria-label="Product type"
                        value={list.state.filters.productType}
                        onChange={(event) =>
                            list.update({ productType: event.target.value })
                        }
                    >
                        <option value="">All types</option>
                        <option value="RAW_MATERIAL">Raw materials</option>
                        <option value="FINISHED_GOOD">Finished goods</option>
                    </Select>

                    <Checkbox
                        label="Below minimum only"
                        checked={list.state.filters.lowStockOnly === 'true'}
                        onChange={(event) =>
                            list.update({
                                lowStockOnly: event.target.checked
                                    ? 'true'
                                    : undefined,
                            })
                        }
                    />
                </FilterBar>

                <DataTable
                    rows={balances.data?.items}
                    rowKey={(row) => row.id}
                    loading={balances.isPending}
                    error={balances.error}
                    onRetry={() => void balances.refetch()}
                    sortBy={list.state.sortBy}
                    sortOrder={list.state.sortOrder}
                    onSort={list.toggleSort}
                    rowClassName={(row) =>
                        row.isLowStock ? 'table__row--danger' : undefined
                    }
                    emptyTitle="No stock found"
                    emptyDescription="Receive purchase orders or post an opening balance to see stock here."
                    columns={columns}
                />

                <Pagination
                    meta={balances.data?.meta}
                    onPageChange={list.setPage}
                />
            </Card>
        </>
    );
}
