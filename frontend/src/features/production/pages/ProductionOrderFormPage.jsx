import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Field, Input, NumberInput, Textarea } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { ProductSelect } from '@/components/forms/ProductSelect';
import { useProductOptions } from '@/components/forms/useProductOptions';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { useWarehouses } from '@/hooks/useMasterData';
import { toast } from '@/stores/toastStore';
import { useCreateProductionOrder } from '../hooks';
const productionOrderSchema = z
    .object({
    productId: z.string().min(1, 'Choose a finished product'),
    quantity: z.number({ error: 'Enter a quantity' }).positive('Must be greater than zero'),
    warehouseId: z.string().min(1, 'Choose a warehouse'),
    plannedStartDate: z.string().optional(),
    plannedEndDate: z.string().optional(),
    notes: z.string().max(2000).optional(),
})
    .refine((v) => !v.plannedStartDate || !v.plannedEndDate || v.plannedEndDate >= v.plannedStartDate, { message: 'End date cannot be before start date', path: ['plannedEndDate'] });
export default function ProductionOrderFormPage() {
    const navigate = useNavigate();
    const create = useCreateProductionOrder();
    const warehouses = useWarehouses();
    const products = useProductOptions('FINISHED_GOOD');
    const defaultWarehouse = warehouses.data?.find((w) => w.isDefault)?.id ?? '';
    const { register, control, handleSubmit, setError, formState: { errors } } = useForm({
        resolver: zodResolver(productionOrderSchema),
        values: { productId: '', quantity: Number.NaN, warehouseId: defaultWarehouse, plannedStartDate: '', plannedEndDate: '', notes: '' },
        resetOptions: { keepDirtyValues: true },
    });
    const productId = useWatch({ control, name: 'productId' });
    const selected = products.data?.find((p) => p.id === productId);
    const onSubmit = handleSubmit(async (values) => {
        try {
            const result = await create.mutateAsync({
                productId: values.productId,
                quantity: values.quantity,
                warehouseId: values.warehouseId,
                plannedStartDate: values.plannedStartDate || null,
                plannedEndDate: values.plannedEndDate || null,
                notes: values.notes?.trim() || null,
            });
            toast.success(`Production order ${result.data.orderNumber} created`, 'Materials were copied from the active BOM. Nothing is reserved yet.');
            navigate(`/production-orders/${result.data.id}`);
        }
        catch (error) {
            applyServerErrors(error, setError);
        }
    });
    return (<>
      <PageHeader title="New production order" breadcrumbs={[{ label: 'Production orders', to: '/production-orders' }, { label: 'New' }]}/>
      <Card>
        <form className="stack" onSubmit={onSubmit} noValidate>
          <Alert tone="info">The active BOM version is copied into the order (snapshot). Creating a draft does not reserve or deduct any stock.</Alert>
          {create.isError ? <ApiErrorAlert error={create.error}/> : null}
          <div className="form-grid">
            <Field label="Finished product" error={errors.productId?.message} required>{(c) => <ProductSelect {...c} productType="FINISHED_GOOD" {...register('productId')}/>}</Field>
            <Field label={`Quantity${selected ? ` (${selected.uom.code})` : ''}`} error={errors.quantity?.message} required>
              {(c) => <NumberInput {...c} min={1} {...register('quantity', { valueAsNumber: true })}/>}
            </Field>
            <Field label="Warehouse (materials and finished goods)" error={errors.warehouseId?.message} required>{(c) => <WarehouseSelect {...c} {...register('warehouseId')}/>}</Field>
            <div />
            <Field label="Planned start" error={errors.plannedStartDate?.message}>{(c) => <Input {...c} type="date" {...register('plannedStartDate')}/>}</Field>
            <Field label="Planned end" error={errors.plannedEndDate?.message}>{(c) => <Input {...c} type="date" {...register('plannedEndDate')}/>}</Field>
            <Field label="Notes" className="span-all" error={errors.notes?.message}>{(c) => <Textarea {...c} {...register('notes')}/>}</Field>
          </div>
          <FormActions submitLabel="Create draft order" loading={create.isPending} cancelTo="/production-orders"/>
        </form>
      </Card>
    </>);
}
