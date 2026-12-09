import { Link } from 'react-router';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { useListParams } from '@/hooks/useListParams';
import { formatDateTime, formatQuantity } from '@/utils/format';

import { useMovements } from '../hooks';

const FILTERS = [
    'productId',
    'warehouseId',
    'movementType',
    'dateFrom',
    'dateTo',
];

function getMovementReference(movement) {
    const label = movement.referenceNumber ?? movement.referenceType;

    if (movement.referenceType === 'PRODUCTION_ORDER') {
        return (
            <Link to={`/production-orders/${movement.referenceId}`}>
                {label}
            </Link>
        );
    }

    if (movement.referenceType === 'QUALITY_CHECK') {
        return (
            <Link to={`/quality-checks/${movement.referenceId}`}>
                {label}
            </Link>
        );
    }

    return label;
}

export default function StockMovementsPage() {
    const list = useListParams({
        sortBy: 'movementNumber',
        filters: FILTERS,
        pageSize: 25,
    });

    // The movement list does not use sorting, so remove sortBy from the API query.
    const { sortBy: unusedSortBy, ...query } = list.query;
    const movements = useMovements(query);

    const columns = [
        {
            key: 'no',
            header: '#',
            render: (movement) => (
                <span className="mono">{movement.movementNumber}</span>
            ),
        },
        {
            key: 'when',
            header: 'Date',
            render: (movement) => formatDateTime(movement.createdAt),
        },
        {
            key: 'type',
            header: 'Type',
            render: (movement) => (
                <StatusBadge status={movement.movementType} />
            ),
        },
        {
            key: 'sku',
            header: 'Product',
            render: (movement) => (
                <Link to={`/products/${movement.productId}`}>
                    <span className="mono">{movement.sku}</span>{' '}
                    {movement.productName}
                </Link>
            ),
        },
        {
            key: 'wh',
            header: 'Warehouse',
            render: (movement) => movement.warehouseCode,
        },
        {
            key: 'qty',
            header: 'Quantity',
            numeric: true,
            render: (movement) => (
                <span
                    className={
                        movement.quantity < 0
                            ? 'text-danger'
                            : 'text-success'
                    }
                >
                    {movement.quantity > 0 ? '+' : ''}
                    {formatQuantity(movement.quantity)} {movement.uomCode}
                </span>
            ),
        },
        {
            key: 'after',
            header: 'Balance after',
            numeric: true,
            render: (movement) => formatQuantity(movement.balanceAfter),
        },
        {
            key: 'ref',
            header: 'Reference',
            render: (movement) => (
                <span className="mono">{getMovementReference(movement)}</span>
            ),
        },
        {
            key: 'user',
            header: 'By',
            render: (movement) => movement.createdByName,
        },
        {
            key: 'notes',
            header: 'Notes',
            render: (movement) => (
                <span className="subtle">{movement.notes ?? ''}</span>
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Stock movements"
                subtitle="Append-only inventory ledger. Corrections are posted as new adjustments, never edits."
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
                        aria-label="Movement type"
                        value={list.state.filters.movementType}
                        onChange={(event) =>
                            list.update({ movementType: event.target.value })
                        }
                    >
                        <option value="">All movement types</option>
                        <option value="PURCHASE_RECEIPT">Purchase receipt</option>
                        <option value="PRODUCTION_ISSUE">Production issue</option>
                        <option value="PRODUCTION_RECEIPT">
                            Production receipt (after QC)
                        </option>
                        <option value="ADJUSTMENT_IN">Adjustment in</option>
                        <option value="ADJUSTMENT_OUT">Adjustment out</option>
                    </Select>

                    <Input
                        type="date"
                        aria-label="From date"
                        value={list.state.filters.dateFrom}
                        onChange={(event) =>
                            list.update({ dateFrom: event.target.value })
                        }
                    />

                    <Input
                        type="date"
                        aria-label="To date"
                        value={list.state.filters.dateTo}
                        onChange={(event) =>
                            list.update({ dateTo: event.target.value })
                        }
                    />
                </FilterBar>

                <DataTable
                    rows={movements.data?.items}
                    rowKey={(movement) => movement.id}
                    loading={movements.isPending}
                    error={movements.error}
                    onRetry={() => void movements.refetch()}
                    emptyTitle="No movements found"
                    columns={columns}
                />

                <Pagination
                    meta={movements.data?.meta}
                    onPageChange={list.setPage}
                />
            </Card>
        </>
    );
}
