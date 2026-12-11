import { Link } from 'react-router';

import { PageHeader } from '@/components/ui/PageHeader';
import { ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ActiveBadge, StatusBadge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar, SearchInput } from '@/components/tables/FilterBar';
import { Pagination } from '@/components/tables/Pagination';
import { Can } from '@/components/common/Can';
import { useListParams } from '@/hooks/useListParams';
import { useCurrency } from '@/hooks/useMasterData';
import { formatMoney, formatQuantity } from '@/utils/format';

import { useProducts } from '../hooks';

const FILTERS = ['productType', 'isActive'];

export default function ProductsListPage() {
    const list = useListParams({
        sortBy: 'sku',
        sortOrder: 'asc',
        filters: FILTERS,
    });

    const products = useProducts(list.query);
    const currency = useCurrency();

    const columns = [
        {
            key: 'sku',
            header: 'SKU',
            sortKey: 'sku',
            render: (product) => (
                <Link to={`/products/${product.id}`} className="mono">
                    {product.sku}
                </Link>
            ),
        },
        {
            key: 'name',
            header: 'Name',
            sortKey: 'name',
            render: (product) => product.name,
        },
        {
            key: 'type',
            header: 'Type',
            sortKey: 'productType',
            render: (product) => (
                <StatusBadge status={product.productType} />
            ),
        },
        {
            key: 'uom',
            header: 'Unit',
            render: (product) => product.uom.code,
        },
        {
            key: 'onHand',
            header: 'On hand',
            numeric: true,
            render: (product) => formatQuantity(product.stock.onHand),
        },
        {
            key: 'available',
            header: 'Available',
            numeric: true,
            render: (product) => {
                const isBelowMinimum =
                    product.minStock > 0 &&
                    product.stock.available < product.minStock;

                return (
                    <span className={isBelowMinimum ? 'text-danger' : undefined}>
                        {formatQuantity(product.stock.available)}
                    </span>
                );
            },
        },
        {
            key: 'min',
            header: 'Min stock',
            numeric: true,
            render: (product) => formatQuantity(product.minStock),
        },
        {
            key: 'cost',
            header: 'Std. cost',
            numeric: true,
            render: (product) =>
                formatMoney(product.standardCost, currency),
        },
        {
            key: 'status',
            header: 'Status',
            render: (product) => (
                <ActiveBadge active={product.isActive} />
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Products"
                subtitle="Raw materials and finished goods"
                actions={
                    <Can permission="products:manage">
                        <ButtonLink to="/products/new" variant="primary">
                            New product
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

                    <Select
                        aria-label="Status"
                        value={list.state.filters.isActive}
                        onChange={(event) =>
                            list.update({ isActive: event.target.value })
                        }
                    >
                        <option value="">Any status</option>
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                    </Select>
                </FilterBar>

                <DataTable
                    columns={columns}
                    rows={products.data?.items}
                    rowKey={(product) => product.id}
                    loading={products.isPending}
                    error={products.error}
                    onRetry={() => void products.refetch()}
                    sortBy={list.state.sortBy}
                    sortOrder={list.state.sortOrder}
                    onSort={list.toggleSort}
                    emptyTitle="No products match your filters"
                />

                <Pagination
                    meta={products.data?.meta}
                    onPageChange={list.setPage}
                />
            </Card>
        </>
    );
}
