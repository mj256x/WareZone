import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import {
    Field,
    Input,
    NumberInput,
    Select,
    Textarea,
} from '@/components/ui/FormControls';
import { Alert } from '@/components/ui/Alert';
import { FormActions } from '@/components/forms/FormActions';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState, ErrorState } from '@/components/common/QueryState';
import { useUnits } from '@/hooks/useMasterData';
import { toast } from '@/stores/toastStore';

import { useProduct, useSaveProduct } from '../hooks';

// Convert an empty optional number field to undefined before validation.
const optionalNumber = z.preprocess(
    (value) => {
        if (value === '' || Number.isNaN(value)) {
            return undefined;
        }

        return value;
    },
    z.number().min(0).optional()
);

const productSchema = z.object({
    sku: z
        .string()
        .trim()
        .min(1, 'SKU is required')
        .max(50)
        .regex(
            /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
            "Letters, digits, '.', '_' and '-' only"
        ),
    name: z.string().trim().min(1, 'Name is required').max(200),
    description: z.string().max(2000).optional(),
    productType: z.enum(['RAW_MATERIAL', 'FINISHED_GOOD'], {
        error: 'Choose a product type',
    }),
    uomId: z.string().min(1, 'Choose a unit of measure'),
    minStock: z.number({ error: 'Enter a number' }).min(0, 'Cannot be negative'),
    standardCost: optionalNumber,
});

export default function ProductFormPage() {
    const { id } = useParams();
    const isEditing = Boolean(id);
    const navigate = useNavigate();

    const product = useProduct(id);
    const units = useUnits();
    const saveProduct = useSaveProduct(id);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(productSchema),
        defaultValues: {
            sku: '',
            name: '',
            description: '',
            productType: 'RAW_MATERIAL',
            uomId: '',
            minStock: 0,
            standardCost: undefined,
        },
    });

    // Fill the form with saved product data when the edit page loads.
    useEffect(() => {
        if (!product.data) {
            return;
        }

        reset({
            sku: product.data.sku,
            name: product.data.name,
            description: product.data.description ?? '',
            productType: product.data.productType,
            uomId: product.data.uom.id,
            minStock: product.data.minStock,
            standardCost: product.data.standardCost ?? undefined,
        });
    }, [product.data, reset]);

    if (isEditing && product.isPending) {
        return <LoadingState />;
    }

    if (isEditing && product.isError) {
        return (
            <ErrorState
                error={product.error}
                onRetry={() => void product.refetch()}
            />
        );
    }

    const productIsLocked = Boolean(product.data?.isInUse);

    async function submitProduct(values) {
        const { sku, ...otherValues } = values;

        const productData = {
            ...otherValues,
            description: values.description?.trim() || null,
            standardCost: values.standardCost ?? null,
        };

        // SKU is only sent when creating a product. Existing SKUs cannot be changed.
        if (!isEditing) {
            productData.sku = sku.toUpperCase();
        }

        try {
            const result = await saveProduct.mutateAsync(productData);

            toast.success(
                isEditing ? 'Product updated' : 'Product created',
                result.data.sku
            );

            navigate(`/products/${result.data.id}`);
        } catch (error) {
            applyServerErrors(error, setError);
        }
    }

    return (
        <>
            <PageHeader
                title={
                    isEditing
                        ? `Edit ${product.data?.sku ?? 'product'}`
                        : 'New product'
                }
                breadcrumbs={[
                    { label: 'Products', to: '/products' },
                    { label: isEditing ? 'Edit' : 'New' },
                ]}
            />

            <Card>
                <form
                    className="stack"
                    onSubmit={handleSubmit(submitProduct)}
                    noValidate
                >
                    {saveProduct.isError && (
                        <ApiErrorAlert error={saveProduct.error} />
                    )}

                    {productIsLocked && (
                        <Alert tone="info">
                            This product already has stock movements, BOMs or
                            orders, so its type and unit of measure are locked.
                        </Alert>
                    )}

                    <div className="form-grid">
                        <Field
                            label="SKU"
                            error={errors.sku?.message}
                            required
                            hint="Unique code, stored in upper case"
                        >
                            {(fieldProps) => (
                                <Input
                                    {...fieldProps}
                                    {...register('sku')}
                                    disabled={isEditing}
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
                            label="Product type"
                            error={errors.productType?.message}
                            required
                        >
                            {(fieldProps) => (
                                <Select
                                    {...fieldProps}
                                    {...register('productType')}
                                    disabled={productIsLocked}
                                >
                                    <option value="RAW_MATERIAL">
                                        Raw material
                                    </option>
                                    <option value="FINISHED_GOOD">
                                        Finished good
                                    </option>
                                </Select>
                            )}
                        </Field>

                        <Field
                            label="Base unit of measure"
                            error={errors.uomId?.message}
                            required
                            hint="No automatic unit conversion is performed"
                        >
                            {(fieldProps) => (
                                <Select
                                    {...fieldProps}
                                    {...register('uomId')}
                                    disabled={productIsLocked || units.isPending}
                                >
                                    <option value="">Select a unit...</option>
                                    {units.data
                                        ?.filter((unit) => unit.isActive)
                                        .map((unit) => (
                                            <option
                                                key={unit.id}
                                                value={unit.id}
                                            >
                                                {unit.code} - {unit.name}
                                            </option>
                                        ))}
                                </Select>
                            )}
                        </Field>

                        <Field
                            label="Minimum stock"
                            error={errors.minStock?.message}
                            required
                            hint="Low-stock alert threshold (available quantity)"
                        >
                            {(fieldProps) => (
                                <NumberInput
                                    {...fieldProps}
                                    min={0}
                                    {...register('minStock', {
                                        valueAsNumber: true,
                                    })}
                                />
                            )}
                        </Field>

                        <Field
                            label="Standard cost"
                            error={errors.standardCost?.message}
                            hint="Per base unit, in the company currency"
                        >
                            {(fieldProps) => (
                                <NumberInput
                                    {...fieldProps}
                                    min={0}
                                    {...register('standardCost', {
                                        valueAsNumber: true,
                                    })}
                                />
                            )}
                        </Field>

                        <Field
                            label="Description"
                            className="span-all"
                            error={errors.description?.message}
                        >
                            {(fieldProps) => (
                                <Textarea
                                    {...fieldProps}
                                    {...register('description')}
                                />
                            )}
                        </Field>
                    </div>

                    <FormActions
                        submitLabel={
                            isEditing ? 'Save changes' : 'Create product'
                        }
                        loading={saveProduct.isPending}
                        cancelTo={
                            id ? `/products/${id}` : '/products'
                        }
                    />
                </form>
            </Card>
        </>
    );
}
