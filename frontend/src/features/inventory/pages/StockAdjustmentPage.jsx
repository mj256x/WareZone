import { useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router';

import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import {
    Field,
    NumberInput,
    Select,
    Textarea,
} from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { ProductSelect } from '@/components/forms/ProductSelect';
import { useProductOptions } from '@/components/forms/useProductOptions';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { useWarehouses } from '@/hooks/useMasterData';
import { toast } from '@/stores/toastStore';
import { formatQuantity } from '@/utils/format';
import { newIdempotencyKey } from '@/utils/idempotency';

import { useCreateAdjustment } from '../hooks';

const REASONS = [
    'OPENING_BALANCE',
    'CYCLE_COUNT',
    'DAMAGE',
    'LOSS',
    'FOUND',
    'OTHER',
];

const adjustmentSchema = z.object({
    warehouseId: z.string().min(1, 'Choose a warehouse'),
    reasonCode: z.enum(REASONS),
    notes: z.string().max(1000).optional(),
    lines: z
        .array(
            z.object({
                productId: z.string().min(1, 'Choose a product'),
                direction: z.enum(['IN', 'OUT']),
                quantity: z
                    .number({ error: 'Enter a quantity' })
                    .positive('Must be greater than zero'),
            })
        )
        .min(1, 'Add at least one line')
        .refine(
            (lines) =>
                new Set(lines.map((line) => line.productId)).size ===
                lines.length,
            'Each product may appear only once'
        ),
});

export default function StockAdjustmentPage() {
    const navigate = useNavigate();
    const warehouses = useWarehouses();
    const products = useProductOptions();
    const createAdjustment = useCreateAdjustment();

    // Keep the same key while the user retries this form submission.
    const [idempotencyKey, setIdempotencyKey] = useState(() =>
        newIdempotencyKey('adj')
    );

    const defaultWarehouse =
        warehouses.data?.find((warehouse) => warehouse.isDefault)?.id ?? '';

    const {
        register,
        control,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(adjustmentSchema),
        values: {
            warehouseId: defaultWarehouse,
            reasonCode: 'CYCLE_COUNT',
            notes: '',
            lines: [
                {
                    productId: '',
                    direction: 'IN',
                    quantity: Number.NaN,
                },
            ],
        },
        resetOptions: {
            keepDirtyValues: true,
        },
    });

    const lines = useFieldArray({
        control,
        name: 'lines',
    });

    const watchedLines = useWatch({
        control,
        name: 'lines',
    });

    async function submitAdjustment(values) {
        const adjustmentData = {
            warehouseId: values.warehouseId,
            reasonCode: values.reasonCode,
            notes: values.notes?.trim() || null,
            lines: values.lines.map((line) => {
                const quantity =
                    line.direction === 'OUT'
                        ? -line.quantity
                        : line.quantity;

                return {
                    productId: line.productId,
                    quantity,
                };
            }),
        };

        try {
            const result = await createAdjustment.mutateAsync({
                idempotencyKey,
                input: adjustmentData,
            });

            toast.success(
                `Adjustment ${result.data.adjustmentNumber} posted`,
                `${result.data.movements.length} stock movement(s) recorded`
            );

            // A new key is used for the next adjustment.
            setIdempotencyKey(newIdempotencyKey('adj'));
            navigate('/inventory/movements');
        } catch (error) {
            applyServerErrors(error, setError);
        }
    }

    return (
        <>
            <PageHeader
                title="Stock adjustment"
                breadcrumbs={[
                    { label: 'Stock balances', to: '/inventory' },
                    { label: 'Adjustment' },
                ]}
                subtitle="Posts ADJUSTMENT_IN / ADJUSTMENT_OUT movements in one transaction. Reserved stock cannot be adjusted out."
            />

            <Card>
                <form
                    className="stack"
                    onSubmit={handleSubmit(submitAdjustment)}
                    noValidate
                >
                    {createAdjustment.isError && (
                        <ApiErrorAlert error={createAdjustment.error} />
                    )}

                    <div className="form-grid form-grid--3">
                        <Field
                            label="Warehouse"
                            error={errors.warehouseId?.message}
                            required
                        >
                            {(fieldProps) => (
                                <WarehouseSelect
                                    {...fieldProps}
                                    {...register('warehouseId')}
                                />
                            )}
                        </Field>

                        <Field
                            label="Reason"
                            error={errors.reasonCode?.message}
                            required
                        >
                            {(fieldProps) => (
                                <Select
                                    {...fieldProps}
                                    {...register('reasonCode')}
                                >
                                    {REASONS.map((reason) => (
                                        <option key={reason} value={reason}>
                                            {reason.replace('_', ' ').toLowerCase()}
                                        </option>
                                    ))}
                                </Select>
                            )}
                        </Field>

                        <Field
                            label="Notes"
                            error={errors.notes?.message}
                        >
                            {(fieldProps) => (
                                <Textarea
                                    {...fieldProps}
                                    rows={1}
                                    style={{ minBlockSize: 36 }}
                                    {...register('notes')}
                                />
                            )}
                        </Field>
                    </div>

                    <div className="table-wrap line-items">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>Direction</th>
                                    <th className="num">Quantity</th>
                                    <th className="num">Current on hand</th>
                                    <th />
                                </tr>
                            </thead>

                            <tbody>
                                {lines.fields.map((field, index) => {
                                    const selectedProduct = products.data?.find(
                                        (product) =>
                                            product.id ===
                                            watchedLines[index]?.productId
                                    );

                                    const lineErrors = errors.lines?.[index];

                                    return (
                                        <tr key={field.id}>
                                            <td style={{ minWidth: 260 }}>
                                                <ProductSelect
                                                    aria-label={`Product line ${index + 1}`}
                                                    aria-invalid={Boolean(
                                                        lineErrors?.productId
                                                    )}
                                                    {...register(
                                                        `lines.${index}.productId`
                                                    )}
                                                />

                                                {lineErrors?.productId && (
                                                    <div className="field__error">
                                                        {lineErrors.productId.message}
                                                    </div>
                                                )}
                                            </td>

                                            <td>
                                                <Select
                                                    aria-label={`Direction line ${index + 1}`}
                                                    {...register(
                                                        `lines.${index}.direction`
                                                    )}
                                                >
                                                    <option value="IN">Add (+)</option>
                                                    <option value="OUT">Remove (-)</option>
                                                </Select>
                                            </td>

                                            <td>
                                                <NumberInput
                                                    aria-label={`Quantity line ${index + 1}`}
                                                    min={0}
                                                    aria-invalid={Boolean(
                                                        lineErrors?.quantity
                                                    )}
                                                    {...register(
                                                        `lines.${index}.quantity`,
                                                        { valueAsNumber: true }
                                                    )}
                                                />

                                                {lineErrors?.quantity && (
                                                    <div className="field__error">
                                                        {lineErrors.quantity.message}
                                                    </div>
                                                )}
                                            </td>

                                            <td className="num">
                                                {selectedProduct
                                                    ? `${formatQuantity(selectedProduct.stock.onHand)} ${selectedProduct.uom.code}`
                                                    : '-'}
                                            </td>

                                            <td>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        lines.remove(index)
                                                    }
                                                    disabled={
                                                        lines.fields.length === 1
                                                    }
                                                    aria-label={`Remove line ${index + 1}`}
                                                >
                                                    <Icon name="close" size={16} />
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {(errors.lines?.root?.message ||
                        errors.lines?.message) && (
                        <Alert tone="danger">
                            {errors.lines?.root?.message ??
                                errors.lines?.message}
                        </Alert>
                    )}

                    <div>
                        <Button
                            size="sm"
                            onClick={() =>
                                lines.append({
                                    productId: '',
                                    direction: 'IN',
                                    quantity: Number.NaN,
                                })
                            }
                        >
                            + Add line
                        </Button>
                    </div>

                    <FormActions
                        submitLabel="Post adjustment"
                        loading={createAdjustment.isPending}
                        cancelTo="/inventory"
                    />
                </form>
            </Card>
        </>
    );
}
