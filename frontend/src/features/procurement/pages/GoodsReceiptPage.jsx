import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field, Input, NumberInput, Textarea } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState, ErrorState } from '@/components/common/QueryState';
import { toast } from '@/stores/toastStore';
import { formatQuantity } from '@/utils/format';
import { newIdempotencyKey } from '@/utils/idempotency';
import { usePurchaseOrder, useReceiveGoods } from '../hooks';
const receiptSchema = z.object({
    deliveryNoteRef: z.string().max(100).optional(),
    notes: z.string().max(2000).optional(),
    lines: z.array(z.object({
        purchaseOrderItemId: z.string(),
        remaining: z.number(),
        quantity: z.preprocess((v) => (v === '' || Number.isNaN(v) ? 0 : v), z.number().min(0, 'Cannot be negative')),
    }).refine((line) => line.quantity <= line.remaining, { message: 'Exceeds the remaining quantity', path: ['quantity'] })).refine((lines) => lines.some((line) => line.quantity > 0), 'Enter a received quantity on at least one line'),
});
export default function GoodsReceiptPage() {
    const { id = '' } = useParams();
    const order = usePurchaseOrder(id);
    const receive = useReceiveGoods(id);
    const navigate = useNavigate();
    // Reused for retries of this submission so the same delivery can never be booked twice.
    const [idempotencyKey] = useState(() => newIdempotencyKey('gr'));
    const { register, control, handleSubmit, reset, setValue, setError, formState: { errors } } = useForm({
        resolver: zodResolver(receiptSchema),
        defaultValues: { deliveryNoteRef: '', notes: '', lines: [] },
    });
    const lines = useFieldArray({ control, name: 'lines' });
    useEffect(() => {
        if (order.data) {
            reset({
                deliveryNoteRef: '',
                notes: '',
                lines: order.data.items.filter((item) => item.quantityRemaining > 0).map((item) => ({ purchaseOrderItemId: item.id, remaining: item.quantityRemaining, quantity: 0 })),
            });
        }
    }, [order.data, reset]);
    if (order.isPending)
        return <LoadingState />;
    if (order.isError)
        return <ErrorState error={order.error} onRetry={() => void order.refetch()}/>;
    const po = order.data;
    if (po.status !== 'SUBMITTED' && po.status !== 'PARTIALLY_RECEIVED') {
        return <Alert tone="warning" title="Cannot receive">Goods can only be received for submitted purchase orders. This order is {po.status}.</Alert>;
    }
    const onSubmit = handleSubmit(async (values) => {
        try {
            const result = await receive.mutateAsync({
                idempotencyKey,
                input: {
                    deliveryNoteRef: values.deliveryNoteRef?.trim() || null,
                    notes: values.notes?.trim() || null,
                    items: values.lines.filter((line) => line.quantity > 0).map((line) => ({ purchaseOrderItemId: line.purchaseOrderItemId, quantity: line.quantity })),
                },
            });
            toast.success(`Receipt ${result.data.receipt.receiptNumber} posted`, `Purchase order is now ${result.data.purchaseOrder.status.replace('_', ' ').toLowerCase()}.`);
            navigate(`/purchase-orders/${id}`);
        }
        catch (error) {
            applyServerErrors(error, setError);
        }
    });
    return (<>
      <PageHeader title={`Receive goods - ${po.poNumber}`} subtitle={`${po.supplierName} → warehouse ${po.warehouseCode}`} breadcrumbs={[{ label: 'Purchase orders', to: '/purchase-orders' }, { label: po.poNumber, to: `/purchase-orders/${po.id}` }, { label: 'Receive' }]}/>
      <Card>
        <form className="stack" onSubmit={onSubmit} noValidate>
          <Alert tone="info">Partial deliveries are allowed. Posting increases on-hand stock and records a purchase receipt movement for each line in a single transaction.</Alert>
          {receive.isError ? <ApiErrorAlert error={receive.error}/> : null}
          <div className="form-grid">
            <Field label="Supplier delivery note" error={errors.deliveryNoteRef?.message} hint="A delivery note can only be received once per PO">
              {(c) => <Input {...c} {...register('deliveryNoteRef')}/>}
            </Field>
            <Field label="Notes" error={errors.notes?.message}>{(c) => <Textarea {...c} rows={1} style={{ minBlockSize: 36 }} {...register('notes')}/>}</Field>
          </div>
          <div className="table-wrap line-items">
            <table className="table">
              <thead><tr><th>Material</th><th className="num">Ordered</th><th className="num">Already received</th><th className="num">Remaining</th><th className="num">Receive now</th><th /></tr></thead>
              <tbody>
                {lines.fields.map((field, index) => {
            const item = po.items.find((candidate) => candidate.id === field.purchaseOrderItemId);
            if (!item)
                return null;
            return (<tr key={field.id}>
                      <td><span className="mono">{item.sku}</span> {item.productName}</td>
                      <td className="num">{formatQuantity(item.quantityOrdered)} {item.uomCode}</td>
                      <td className="num">{formatQuantity(item.quantityReceived)}</td>
                      <td className="num">{formatQuantity(item.quantityRemaining)}</td>
                      <td style={{ width: 160 }}>
                        <NumberInput aria-label={`Receive quantity for ${item.sku}`} min={0} max={item.quantityRemaining} {...register(`lines.${index}.quantity`, { valueAsNumber: true })}/>
                        {errors.lines?.[index]?.quantity ? <div className="field__error">{errors.lines[index]?.quantity?.message}</div> : null}
                      </td>
                      <td><Button size="sm" variant="ghost" onClick={() => setValue(`lines.${index}.quantity`, item.quantityRemaining)}>All</Button></td>
                    </tr>);
        })}
              </tbody>
            </table>
          </div>
          {errors.lines?.root?.message || errors.lines?.message ? <Alert tone="danger">{errors.lines?.root?.message ?? errors.lines?.message}</Alert> : null}
          <FormActions submitLabel="Post receipt" loading={receive.isPending} cancelTo={`/purchase-orders/${id}`}/>
        </form>
      </Card>
    </>);
}
