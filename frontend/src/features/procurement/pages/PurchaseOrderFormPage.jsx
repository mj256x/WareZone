import { useEffect, useMemo } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Field, Input, NumberInput, Select, Textarea } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { ProductSelect } from '@/components/forms/ProductSelect';
import { useProductOptions } from '@/components/forms/useProductOptions';
import { WarehouseSelect } from '@/components/forms/WarehouseSelect';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState } from '@/components/common/QueryState';
import { useCurrency, useWarehouses } from '@/hooks/useMasterData';
import { toast } from '@/stores/toastStore';
import { formatMoney, todayIso } from '@/utils/format';
import { useActiveSuppliers } from '@/features/suppliers/hooks';
import { usePurchaseOrder, useSavePurchaseOrder } from '../hooks';
const purchaseOrderSchema = z
    .object({
    supplierId: z.string().min(1, 'Choose a supplier'),
    warehouseId: z.string().min(1, 'Choose a warehouse'),
    productionOrderId: z.string().optional(),
    orderDate: z.string().min(1, 'Order date is required'),
    expectedDate: z.string().optional(),
    notes: z.string().max(2000).optional(),
    items: z
        .array(z.object({
        productId: z.string().min(1, 'Choose a material'),
        quantity: z.number({ error: 'Enter a quantity' }).positive('Must be greater than zero'),
        unitPrice: z.number({ error: 'Enter a price' }).min(0, 'Cannot be negative'),
    }))
        .min(1, 'Add at least one line')
        .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, 'Each material may appear only once'),
})
    .refine((v) => !v.expectedDate || v.expectedDate >= v.orderDate, { message: 'Expected date cannot be before the order date', path: ['expectedDate'] });
/** Parses ?lines=productId:qty,productId:qty (used by shortage and low-stock screens). */
function linesFromQuery(value) {
    if (!value)
        return [];
    return value.split(',').flatMap((pair) => {
        const [productId, quantity] = pair.split(':');
        const qty = Number(quantity);
        return productId && qty > 0 ? [{ productId, quantity: qty }] : [];
    });
}
export default function PurchaseOrderFormPage() {
    const { id } = useParams();
    const [params] = useSearchParams();
    const existing = usePurchaseOrder(id);
    const suppliers = useActiveSuppliers();
    const warehouses = useWarehouses();
    const materials = useProductOptions('RAW_MATERIAL');
    const currency = useCurrency();
    const save = useSavePurchaseOrder(id);
    const navigate = useNavigate();
    const prefill = useMemo(() => linesFromQuery(params.get('lines')), [params]);
    const defaultWarehouse = warehouses.data?.find((w) => w.isDefault)?.id ?? '';
    const { register, control, handleSubmit, reset, setValue, setError, formState: { errors } } = useForm({
        resolver: zodResolver(purchaseOrderSchema),
        defaultValues: { supplierId: '', warehouseId: '', productionOrderId: params.get('productionOrderId') ?? '', orderDate: todayIso(), expectedDate: '', notes: '', items: [] },
    });
    const items = useFieldArray({ control, name: 'items' });
    // Initialise once reference data is available (edit mode or prefilled shortage lines).
    useEffect(() => {
        if (id && existing.data) {
            const po = existing.data;
            reset({
                supplierId: po.supplierId,
                warehouseId: po.warehouseId,
                productionOrderId: po.productionOrderId ?? '',
                orderDate: po.orderDate,
                expectedDate: po.expectedDate ?? '',
                notes: po.notes ?? '',
                items: po.items.map((item) => ({ productId: item.productId, quantity: item.quantityOrdered, unitPrice: item.unitPrice })),
            });
        }
        else if (!id && materials.data && warehouses.data && items.fields.length === 0) {
            setValue('warehouseId', params.get('warehouseId') ?? defaultWarehouse);
            const lines = prefill.length > 0 ? prefill : [{ productId: '', quantity: Number.NaN }];
            items.replace(lines.map((line) => ({ ...line, unitPrice: materials.data.find((m) => m.id === line.productId)?.standardCost ?? 0 })));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- initialise once data has loaded
    }, [id, existing.data, materials.data, warehouses.data]);
    const watchedItems = useWatch({ control, name: 'items' });
    const total = watchedItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
    if (id && existing.isPending)
        return <LoadingState />;
    if (existing.data && existing.data.status !== 'DRAFT') {
        return <Alert tone="warning" title="Not editable">Only draft purchase orders can be edited. This order is {existing.data.status}.</Alert>;
    }
    const onSubmit = handleSubmit(async (values) => {
        try {
            const result = await save.mutateAsync({
                supplierId: values.supplierId,
                warehouseId: values.warehouseId,
                productionOrderId: values.productionOrderId || null,
                orderDate: values.orderDate,
                expectedDate: values.expectedDate || null,
                notes: values.notes?.trim() || null,
                items: values.items,
            });
            toast.success(id ? 'Purchase order updated' : `Purchase order ${result.data.poNumber} created`, 'Submit it to the supplier when ready.');
            navigate(`/purchase-orders/${result.data.id}`);
        }
        catch (error) {
            applyServerErrors(error, setError);
        }
    });
    return (<>
      <PageHeader title={id ? `Edit ${existing.data?.poNumber ?? ''}` : 'New purchase order'} breadcrumbs={[{ label: 'Purchase orders', to: '/purchase-orders' }, { label: id ? 'Edit' : 'New' }]}/>
      <Card>
        <form className="stack" onSubmit={onSubmit} noValidate>
          {save.isError ? <ApiErrorAlert error={save.error}/> : null}
          {params.get('productionOrderId') && !id ? <Alert tone="info">This purchase order will be linked to the production order whose shortages it covers.</Alert> : null}
          <div className="form-grid form-grid--3">
            <Field label="Supplier" error={errors.supplierId?.message} required>
              {(c) => (<Select {...c} {...register('supplierId')} disabled={suppliers.isPending}>
                  <option value="">Select a supplier...</option>
                  {suppliers.data?.items.map((s) => <option key={s.id} value={s.id}>{s.code} - {s.name}</option>)}
                </Select>)}
            </Field>
            <Field label="Deliver to warehouse" error={errors.warehouseId?.message} required>{(c) => <WarehouseSelect {...c} {...register('warehouseId')}/>}</Field>
            <Field label="Order date" error={errors.orderDate?.message} required>{(c) => <Input {...c} type="date" {...register('orderDate')}/>}</Field>
            <Field label="Expected delivery" error={errors.expectedDate?.message}>{(c) => <Input {...c} type="date" {...register('expectedDate')}/>}</Field>
            <Field label="Notes" className="span-2" error={errors.notes?.message}>{(c) => <Textarea {...c} rows={1} style={{ minBlockSize: 36 }} {...register('notes')}/>}</Field>
          </div>
          <div className="table-wrap line-items">
            <table className="table">
              <thead><tr><th>Raw material</th><th className="num">Quantity</th><th className="num">Unit price</th><th className="num">Line total</th><th /></tr></thead>
              <tbody>
                {items.fields.map((field, index) => {
            const line = watchedItems[index];
            const material = materials.data?.find((m) => m.id === line?.productId);
            return (<tr key={field.id}>
                      <td style={{ minWidth: 280 }}>
                        <ProductSelect productType="RAW_MATERIAL" aria-label={`Material line ${index + 1}`} {...register(`items.${index}.productId`, {
                onChange: (event) => {
                    const chosen = materials.data?.find((m) => m.id === event.target.value);
                    if (chosen?.standardCost !== null && chosen?.standardCost !== undefined)
                        setValue(`items.${index}.unitPrice`, chosen.standardCost);
                },
            })}/>
                        {errors.items?.[index]?.productId ? <div className="field__error">{errors.items[index]?.productId?.message}</div> : null}
                      </td>
                      <td>
                        <div className="row" style={{ flexWrap: 'nowrap' }}>
                          <NumberInput aria-label={`Quantity line ${index + 1}`} min={0} {...register(`items.${index}.quantity`, { valueAsNumber: true })}/>
                          <span className="subtle">{material?.uom.code}</span>
                        </div>
                        {errors.items?.[index]?.quantity ? <div className="field__error">{errors.items[index]?.quantity?.message}</div> : null}
                      </td>
                      <td>
                        <NumberInput aria-label={`Unit price line ${index + 1}`} min={0} {...register(`items.${index}.unitPrice`, { valueAsNumber: true })}/>
                        {errors.items?.[index]?.unitPrice ? <div className="field__error">{errors.items[index]?.unitPrice?.message}</div> : null}
                      </td>
                      <td className="num">{formatMoney((Number(line?.quantity) || 0) * (Number(line?.unitPrice) || 0), currency)}</td>
                      <td><Button size="sm" variant="ghost" aria-label={`Remove line ${index + 1}`} disabled={items.fields.length === 1} onClick={() => items.remove(index)}><Icon name="close" size={16}/></Button></td>
                    </tr>);
        })}
              </tbody>
              <tfoot><tr><td colSpan={3}>Total</td><td className="num">{formatMoney(total, currency)}</td><td /></tr></tfoot>
            </table>
          </div>
          {errors.items?.root?.message || errors.items?.message ? <Alert tone="danger">{errors.items?.root?.message ?? errors.items?.message}</Alert> : null}
          <div><Button size="sm" onClick={() => items.append({ productId: '', quantity: Number.NaN, unitPrice: 0 })}>+ Add line</Button></div>
          <FormActions submitLabel={id ? 'Save draft' : 'Create draft'} loading={save.isPending} cancelTo={id ? `/purchase-orders/${id}` : '/purchase-orders'}/>
        </form>
      </Card>
    </>);
}
