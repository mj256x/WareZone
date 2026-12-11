import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { Field, NumberInput, Select, Textarea } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { toast } from '@/stores/toastStore';
import { formatQuantity } from '@/utils/format';
import { useProductionOrder, useProductionOrders } from '@/features/production/hooks';
import { useCreateQualityCheck } from '../hooks';
const RESULT_HELP = {
    PASS: 'All inspected units are accepted.',
    PARTIAL_PASS: 'Some units accepted, some rejected.',
    FAIL: 'All inspected units are rejected.',
    REWORK: 'Rejected units go back for rework and will be inspected again.',
    SCRAP: 'Rejected units are scrapped.',
};
const inspectionSchema = z
    .object({
    productionOrderId: z.string().min(1, 'Choose a production order'),
    inspectedQuantity: z.number({ error: 'Enter a quantity' }).positive('Must be greater than zero'),
    acceptedQuantity: z.number({ error: 'Enter a quantity' }).min(0, 'Cannot be negative'),
    rejectedQuantity: z.number({ error: 'Enter a quantity' }).min(0, 'Cannot be negative'),
    result: z.enum(['PASS', 'PARTIAL_PASS', 'FAIL', 'REWORK', 'SCRAP']),
    defectNotes: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
})
    .superRefine((v, ctx) => {
    if (Math.abs(v.acceptedQuantity + v.rejectedQuantity - v.inspectedQuantity) > 1e-9) {
        ctx.addIssue({ code: 'custom', path: ['rejectedQuantity'], message: 'Accepted + rejected must equal inspected' });
    }
    if (v.result === 'PASS' && v.rejectedQuantity > 0)
        ctx.addIssue({ code: 'custom', path: ['result'], message: 'PASS requires zero rejected units' });
    if (v.result === 'FAIL' && v.acceptedQuantity > 0)
        ctx.addIssue({ code: 'custom', path: ['result'], message: 'FAIL requires zero accepted units' });
    if (v.result === 'PARTIAL_PASS' && (v.acceptedQuantity === 0 || v.rejectedQuantity === 0))
        ctx.addIssue({ code: 'custom', path: ['result'], message: 'PARTIAL_PASS needs accepted and rejected units' });
    if ((v.result === 'REWORK' || v.result === 'SCRAP') && v.rejectedQuantity === 0)
        ctx.addIssue({ code: 'custom', path: ['result'], message: `${v.result} needs at least one rejected unit` });
});
export default function QualityCheckFormPage() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const awaiting = useProductionOrders({ status: 'PENDING_QC', pageSize: 100, sortBy: 'createdAt', sortOrder: 'asc' });
    const create = useCreateQualityCheck();
    const { register, control, handleSubmit, setValue, setError, formState: { errors } } = useForm({
        resolver: zodResolver(inspectionSchema),
        defaultValues: { productionOrderId: params.get('productionOrderId') ?? '', inspectedQuantity: Number.NaN, acceptedQuantity: Number.NaN, rejectedQuantity: 0, result: 'PASS', defectNotes: '', notes: '' },
    });
    const orderId = useWatch({ control, name: 'productionOrderId' });
    const order = useProductionOrder(orderId);
    const [inspected, accepted, result] = useWatch({ control, name: ['inspectedQuantity', 'acceptedQuantity', 'result'] });
    // Keep rejected = inspected - accepted as the inspector types.
    useEffect(() => {
        if (Number.isFinite(inspected) && Number.isFinite(accepted)) {
            setValue('rejectedQuantity', Math.max(Number((inspected - accepted).toFixed(4)), 0), { shouldValidate: false });
        }
    }, [inspected, accepted, setValue]);
    const onSubmit = handleSubmit(async (values) => {
        try {
            const created = await create.mutateAsync({ ...values, defectNotes: values.defectNotes?.trim() || null, notes: values.notes?.trim() || null });
            toast.success(`Inspection ${created.data.checkNumber} recorded`, 'It must be approved before finished goods are posted to stock.');
            navigate(`/quality-checks/${created.data.id}`);
        }
        catch (error) {
            applyServerErrors(error, setError);
        }
    });
    const awaitingQty = order.data?.quality.awaitingInspection;
    return (<>
      <PageHeader title="New inspection" breadcrumbs={[{ label: 'Quality checks', to: '/quality-checks' }, { label: 'New' }]}/>
      <Card>
        <form className="stack" onSubmit={onSubmit} noValidate>
          {create.isError ? <ApiErrorAlert error={create.error}/> : null}
          {awaiting.data && awaiting.data.items.length === 0 ? <Alert tone="info">No production orders are waiting for quality control.</Alert> : null}
          <div className="form-grid">
            <Field label="Production order (pending QC)" error={errors.productionOrderId?.message} required className="span-all">
              {(c) => (<Select {...c} {...register('productionOrderId')}>
                  <option value="">Select an order...</option>
                  {awaiting.data?.items.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} - {o.productName} ({formatQuantity(o.quantityCompleted)} produced)</option>)}
                </Select>)}
            </Field>
            {order.data ? (<div className="span-all">
                <Alert tone={awaitingQty && awaitingQty > 0 ? 'info' : 'warning'}>
                  {formatQuantity(awaitingQty ?? 0)} {order.data.uomCode} awaiting inspection · produced {formatQuantity(order.data.quantityCompleted)} ·
                  accepted so far {formatQuantity(order.data.quantityAccepted)} · pending approval {formatQuantity(order.data.quality.pendingInspection)}
                </Alert>
              </div>) : null}
            <Field label="Inspected quantity" error={errors.inspectedQuantity?.message} required hint={awaitingQty !== undefined ? `Maximum ${formatQuantity(awaitingQty)}` : undefined}>
              {(c) => <NumberInput {...c} min={0} {...register('inspectedQuantity', { valueAsNumber: true })}/>}
            </Field>
            <Field label="Result" error={errors.result?.message} required hint={RESULT_HELP[result]}>
              {(c) => (<Select {...c} {...register('result')}>
                  <option value="PASS">Pass</option>
                  <option value="PARTIAL_PASS">Partial pass</option>
                  <option value="FAIL">Fail</option>
                  <option value="REWORK">Rework</option>
                  <option value="SCRAP">Scrap</option>
                </Select>)}
            </Field>
            <Field label="Accepted quantity" error={errors.acceptedQuantity?.message} required>
              {(c) => <NumberInput {...c} min={0} {...register('acceptedQuantity', { valueAsNumber: true })}/>}
            </Field>
            <Field label="Rejected quantity" error={errors.rejectedQuantity?.message} hint="Calculated: inspected - accepted">
              {(c) => <NumberInput {...c} readOnly {...register('rejectedQuantity', { valueAsNumber: true })}/>}
            </Field>
            <Field label="Defects found" className="span-all" error={errors.defectNotes?.message}>{(c) => <Textarea {...c} {...register('defectNotes')}/>}</Field>
            <Field label="Notes" className="span-all" error={errors.notes?.message}>{(c) => <Textarea {...c} {...register('notes')}/>}</Field>
          </div>
          <FormActions submitLabel="Record inspection" loading={create.isPending} cancelTo="/quality-checks"/>
        </form>
      </Card>
    </>);
}
