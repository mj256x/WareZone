import { useState } from 'react';
import { Link } from 'react-router';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/FormControls';
import { ButtonLink } from '@/components/ui/Button';
import { DataTable } from '@/components/tables/DataTable';
import { FilterBar } from '@/components/tables/FilterBar';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { Can } from '@/components/common/Can';
import { formatQuantity } from '@/utils/format';

import { useLowStock } from '../hooks';

export default function LowStockPage() {
    const [warehouseId, setWarehouseId] = useState('');
    const [productType, setProductType] = useState('');

    const lowStock = useLowStock({
        warehouseId: warehouseId || undefined,
        productType: productType || undefined,
    });

    // Only raw materials can be added to a purchase order from this page.
    const rawMaterialShortages = (lowStock.data ?? []).filter(
        (row) => row.productType === 'RAW_MATERIAL'
    );

    const orderLines = rawMaterialShortages
        .map((row) => `${row.productId}:${row.shortage}`)
        .join(',');

    const purchaseOrderLink = `/purchase-orders/new?lines=${orderLines}`;

    const columns = [
        {
            key: 'sku',
            header: 'SKU',
            render: (row) => (
                <Link className="mono" to={`/products/${row.productId}`}>
                    {row.sku}
                </Link>
            ),
        },
        {
            key: 'name',
            header: 'Product',
            render: (row) => row.productName,
        },
        {
            key: 'type',
            header: 'Type',
            render: (row) => <StatusBadge status={row.productType} />,
        },
        {
            key: 'onHand',
            header: 'On hand',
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
            numeric: true,
            render: (row) => formatQuantity(row.available),
        },
        {
            key: 'min',
            header: 'Minimum',
            numeric: true,
            render: (row) => formatQuantity(row.minStock),
        },
        {
            key: 'short',
            header: 'Shortage',
            numeric: true,
            render: (row) => (
                <strong className="text-danger">
                    {formatQuantity(row.shortage)} {row.uomCode}
                </strong>
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Low-stock products"
                subtitle="Products whose available quantity is below their minimum stock level"
                actions={
                    rawMaterialShortages.length > 0 ? (
                        <Can permission="purchase-orders:manage">
                            <ButtonLink
                                to={purchaseOrderLink}
                                variant="primary"
                            >
                                Create purchase order for raw materials
                            </ButtonLink>
                        </Can>
                    ) : null
                }
            />

            <Card flush>
                <FilterBar>
                    <WarehouseSelect
                        allowAll
                        aria-label="Warehouse"
                        value={warehouseId}
                        onChange={(event) =>
                            setWarehouseId(event.target.value)
                        }
                    />

                    <Select
                        aria-label="Product type"
                        value={productType}
                        onChange={(event) =>
                            setProductType(event.target.value)
                        }
                    >
                        <option value="">All types</option>
                        <option value="RAW_MATERIAL">Raw materials</option>
                        <option value="FINISHED_GOOD">Finished goods</option>
                    </Select>
                </FilterBar>

                <DataTable
                    rows={lowStock.data}
                    rowKey={(row) => row.productId}
                    loading={lowStock.isPending}
                    error={lowStock.error}
                    onRetry={() => void lowStock.refetch()}
                    emptyTitle="All products are above their minimum stock"
                    columns={columns}
                />
            </Card>
        </>
    );
}
