import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ActiveBadge, StatusBadge } from '@/components/ui/Badge';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatCard } from '@/components/ui/StatCard';
import { DataTable } from '@/components/tables/DataTable';
import { QueryBoundary } from '@/components/common/QueryState';
import { Can } from '@/components/common/Can';
import { apiClient } from '@/services/apiClient';
import { queryKeys } from '@/services/queryKeys';
import { useCurrency } from '@/hooks/useMasterData';
import { toast } from '@/stores/toastStore';
import {
    formatDateTime,
    formatMoney,
    formatQuantity,
} from '@/utils/format';

import { useProduct, useSetProductStatus } from '../hooks';

export default function ProductDetailsPage() {
    const { id = '' } = useParams();
    const product = useProduct(id);
    const currency = useCurrency();
    const setStatus = useSetProductStatus();
    const [showStatusDialog, setShowStatusDialog] = useState(false);

    // Load the latest 10 stock movements for this product.
    const movements = useQuery({
        queryKey: [
            ...queryKeys.inventory,
            'movements',
            { productId: id, pageSize: 10 },
        ],
        queryFn: () =>
            apiClient.getPaginated('/inventory/movements', {
                productId: id,
                pageSize: 10,
            }),
    });

    function changeProductStatus(currentProduct) {
        setStatus.mutate(
            {
                id: currentProduct.id,
                isActive: !currentProduct.isActive,
            },
            {
                onSuccess: () => {
                    const message = currentProduct.isActive
                        ? 'Product deactivated'
                        : 'Product activated';

                    toast.success(message);
                    setShowStatusDialog(false);
                },
                onError: (error) => {
                    toast.error('Could not change status', error.message);
                },
            }
        );
    }

    return (
        <QueryBoundary query={product}>
            {(productData) => (
                <>
                    <PageHeader
                        title={productData.name}
                        subtitle={
                            <span className="row">
                                <span className="mono">{productData.sku}</span>
                                <StatusBadge status={productData.productType} />
                                <ActiveBadge active={productData.isActive} />
                            </span>
                        }
                        breadcrumbs={[
                            { label: 'Products', to: '/products' },
                            { label: productData.sku },
                        ]}
                        actions={
                            <Can permission="products:manage">
                                <Button onClick={() => setShowStatusDialog(true)}>
                                    {productData.isActive ? 'Deactivate' : 'Activate'}
                                </Button>
                                <ButtonLink
                                    to={`/products/${productData.id}/edit`}
                                    variant="primary"
                                >
                                    Edit
                                </ButtonLink>
                            </Can>
                        }
                    />

                    <div className="grid grid-3">
                        <StatCard
                            label={`On hand (${productData.uom.code})`}
                            value={formatQuantity(productData.stock.onHand)}
                        />
                        <StatCard
                            label="Reserved for production"
                            value={formatQuantity(productData.stock.reserved)}
                        />
                        <StatCard
                            label="Available"
                            value={formatQuantity(productData.stock.available)}
                            tone={
                                productData.minStock > 0 &&
                                productData.stock.available < productData.minStock
                                    ? 'danger'
                                    : 'default'
                            }
                            hint={
                                productData.minStock > 0
                                    ? `Minimum ${formatQuantity(productData.minStock)}`
                                    : undefined
                            }
                        />
                    </div>

                    <div className="grid grid-main-side">
                        <Card title="Stock by warehouse" flush>
                            <DataTable
                                rows={productData.stockByWarehouse}
                                rowKey={(row) => row.warehouseId}
                                emptyTitle="No stock recorded yet"
                                columns={[
                                    {
                                        key: 'wh',
                                        header: 'Warehouse',
                                        render: (row) =>
                                            `${row.warehouseCode} - ${row.warehouseName}`,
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
                                ]}
                            />
                        </Card>

                        <Card title="Details">
                            <DescriptionList
                                items={[
                                    {
                                        label: 'Unit of measure',
                                        value: `${productData.uom.code} (${productData.uom.name})`,
                                    },
                                    {
                                        label: 'Standard cost',
                                        value: formatMoney(productData.standardCost, currency),
                                    },
                                    {
                                        label: 'Minimum stock',
                                        value: formatQuantity(productData.minStock),
                                    },
                                    {
                                        label: 'Active BOM',
                                        value: productData.activeBom ? (
                                            <Link to={`/boms/${productData.activeBom.id}`}>
                                                v{productData.activeBom.version} - {productData.activeBom.name}
                                            </Link>
                                        ) : productData.productType === 'FINISHED_GOOD' ? (
                                            'None'
                                        ) : (
                                            'n/a'
                                        ),
                                    },
                                    {
                                        label: 'Description',
                                        value: productData.description ?? '-',
                                    },
                                ]}
                            />
                        </Card>
                    </div>

                    <Card
                        title="Recent stock movements"
                        actions={
                            <Link to={`/inventory/movements?productId=${productData.id}`}>
                                View all
                            </Link>
                        }
                        flush
                    >
                        <DataTable
                            rows={movements.data?.items}
                            loading={movements.isPending}
                            error={movements.error}
                            rowKey={(movement) => movement.id}
                            emptyTitle="No movements yet"
                            columns={[
                                {
                                    key: 'no',
                                    header: '#',
                                    render: (movement) => (
                                        <span className="mono">
                                            {movement.movementNumber}
                                        </span>
                                    ),
                                },
                                {
                                    key: 'type',
                                    header: 'Type',
                                    render: (movement) => (
                                        <StatusBadge status={movement.movementType} />
                                    ),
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
                                            {formatQuantity(movement.quantity)}
                                        </span>
                                    ),
                                },
                                {
                                    key: 'after',
                                    header: 'Balance after',
                                    numeric: true,
                                    render: (movement) =>
                                        formatQuantity(movement.balanceAfter),
                                },
                                {
                                    key: 'wh',
                                    header: 'Warehouse',
                                    render: (movement) => movement.warehouseCode,
                                },
                                {
                                    key: 'ref',
                                    header: 'Reference',
                                    render: (movement) => (
                                        <span className="mono">
                                            {movement.referenceNumber ?? '-'}
                                        </span>
                                    ),
                                },
                                {
                                    key: 'when',
                                    header: 'When',
                                    render: (movement) =>
                                        formatDateTime(movement.createdAt),
                                },
                            ]}
                        />
                    </Card>

                    <ConfirmDialog
                        open={showStatusDialog}
                        title={
                            productData.isActive
                                ? 'Deactivate product'
                                : 'Activate product'
                        }
                        message={
                            productData.isActive
                                ? 'Inactive products cannot be used on new purchase orders, BOMs or production orders. History is kept.'
                                : 'The product will be available for new documents again.'
                        }
                        confirmLabel={
                            productData.isActive ? 'Deactivate' : 'Activate'
                        }
                        tone={productData.isActive ? 'danger' : 'primary'}
                        loading={setStatus.isPending}
                        onClose={() => setShowStatusDialog(false)}
                        onConfirm={() => changeProductStatus(productData)}
                    />
                </>
            )}
        </QueryBoundary>
    );
}
