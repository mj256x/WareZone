import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge, ActiveBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
    Checkbox,
    Field,
    Input,
    Textarea,
} from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { Can } from '@/components/common/Can';
import { useWarehouses } from '@/hooks/useMasterData';
import { toast } from '@/stores/toastStore';

import { useSaveWarehouse } from '../hooks';

const warehouseSchema = z.object({
    code: z
        .string()
        .trim()
        .min(1, 'Code is required')
        .max(20)
        .regex(/^[A-Za-z0-9_-]+$/, 'Letters, digits, _ and - only'),
    name: z.string().trim().min(1, 'Name is required').max(150),
    address: z.string().max(1000).optional(),
    isDefault: z.boolean(),
});

function WarehouseDialog({ warehouse, onClose }) {
    const saveWarehouse = useSaveWarehouse();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(warehouseSchema),
        defaultValues: {
            code: warehouse?.code ?? '',
            name: warehouse?.name ?? '',
            address: warehouse?.address ?? '',
            isDefault: warehouse?.isDefault ?? false,
        },
    });

    function submitWarehouse(values) {
        let warehouseData;

        if (warehouse) {
            warehouseData = {
                id: warehouse.id,
                input: {
                    name: values.name,
                    address: values.address || null,
                },
            };

            // Only send isDefault when changing it from false to true.
            if (values.isDefault && !warehouse.isDefault) {
                warehouseData.input.isDefault = true;
            }
        } else {
            warehouseData = {
                input: {
                    code: values.code.toUpperCase(),
                    name: values.name,
                    address: values.address || null,
                    isDefault: values.isDefault,
                },
            };
        }

        saveWarehouse.mutate(warehouseData, {
            onSuccess: () => {
                toast.success(
                    warehouse ? 'Warehouse updated' : 'Warehouse created'
                );
                onClose();
            },
        });
    }

    return (
        <Modal
            open
            title={warehouse ? `Edit ${warehouse.code}` : 'New warehouse'}
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Cancel</Button>
                    <Button
                        variant="primary"
                        loading={saveWarehouse.isPending}
                        onClick={() => void handleSubmit(submitWarehouse)()}
                    >
                        Save
                    </Button>
                </>
            }
        >
            <form
                onSubmit={handleSubmit(submitWarehouse)}
                className="stack"
                noValidate
            >
                {saveWarehouse.isError && (
                    <ApiErrorAlert error={saveWarehouse.error} />
                )}

                <Field
                    label="Code"
                    error={errors.code?.message}
                    required
                >
                    {(fieldProps) => (
                        <Input
                            {...fieldProps}
                            {...register('code')}
                            disabled={Boolean(warehouse)}
                            className="mono"
                        />
                    )}
                </Field>

                <Field
                    label="Name"
                    error={errors.name?.message}
                    required
                >
                    {(fieldProps) => (
                        <Input
                            {...fieldProps}
                            {...register('name')}
                        />
                    )}
                </Field>

                <Field
                    label="Address"
                    error={errors.address?.message}
                >
                    {(fieldProps) => (
                        <Textarea
                            {...fieldProps}
                            {...register('address')}
                        />
                    )}
                </Field>

                <Checkbox
                    label="Default warehouse (used when no warehouse is chosen)"
                    {...register('isDefault')}
                    disabled={warehouse?.isDefault}
                />
            </form>
        </Modal>
    );
}

export default function WarehousesPage() {
    const warehouses = useWarehouses();
    const saveWarehouse = useSaveWarehouse();
    const [editing, setEditing] = useState(undefined);

    const columns = [
        {
            key: 'code',
            header: 'Code',
            render: (warehouse) => (
                <span className="mono">{warehouse.code}</span>
            ),
        },
        {
            key: 'name',
            header: 'Name',
            render: (warehouse) => (
                <>
                    {warehouse.name}{' '}
                    {warehouse.isDefault && (
                        <Badge tone="primary">Default</Badge>
                    )}
                </>
            ),
        },
        {
            key: 'address',
            header: 'Address',
            render: (warehouse) => warehouse.address ?? '-',
        },
        {
            key: 'status',
            header: 'Status',
            render: (warehouse) => (
                <ActiveBadge active={warehouse.isActive} />
            ),
        },
        {
            key: 'actions',
            header: '',
            render: (warehouse) => (
                <Can permission="warehouses:manage">
                    <div className="row">
                        <Button
                            size="sm"
                            onClick={() => setEditing(warehouse)}
                        >
                            Edit
                        </Button>

                        {!warehouse.isDefault && (
                            <Button
                                size="sm"
                                variant="ghost"
                                loading={
                                    saveWarehouse.isPending &&
                                    saveWarehouse.variables?.id === warehouse.id
                                }
                                onClick={() => {
                                    saveWarehouse.mutate(
                                        {
                                            id: warehouse.id,
                                            input: {
                                                isActive: !warehouse.isActive,
                                            },
                                        },
                                        {
                                            onSuccess: () => {
                                                toast.success(
                                                    warehouse.isActive
                                                        ? 'Warehouse deactivated'
                                                        : 'Warehouse activated'
                                                );
                                            },
                                            onError: (error) => {
                                                toast.error(
                                                    'Could not change status',
                                                    error.message
                                                );
                                            },
                                        }
                                    );
                                }}
                            >
                                {warehouse.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                        )}
                    </div>
                </Can>
            ),
        },
    ];

    return (
        <>
            <PageHeader
                title="Warehouses"
                subtitle="Stock is tracked per product and warehouse"
                actions={
                    <Can permission="warehouses:manage">
                        <Button
                            variant="primary"
                            onClick={() => setEditing(null)}
                        >
                            New warehouse
                        </Button>
                    </Can>
                }
            />

            <Card flush>
                <DataTable
                    rows={warehouses.data}
                    rowKey={(warehouse) => warehouse.id}
                    loading={warehouses.isPending}
                    error={warehouses.error}
                    columns={columns}
                />
            </Card>

            {editing !== undefined && (
                <WarehouseDialog
                    warehouse={editing}
                    onClose={() => setEditing(undefined)}
                />
            )}
        </>
    );
}
