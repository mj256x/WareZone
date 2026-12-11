import { useEffect } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Field, Input, NumberInput, Textarea } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { ProductSelect } from '@/components/forms/ProductSelect';
import { useProductOptions } from '@/components/forms/useProductOptions';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState } from '@/components/common/QueryState';
import { toast } from '@/stores/toastStore';
import { formatQuantity } from '@/utils/format';
import { useBom, useSaveBom } from '../hooks';
const bomSchema = z.object({
    productId: z.string().min(1, 'Choose the finished product'),
    name: z.string().max(200).optional(),
    notes: z.string().max(2000).optional(),
    items: z
        .array(z.object({
        componentProductId: z.string().min(1, 'Choose a raw material'),
        quantityPerUnit: z.number({ error: 'Enter a quantity' }).positive('Must be greater than zero'),
        wastePercent: z.number({ error: 'Enter 0-99.99' }).min(0, 'Cannot be negative').lt(100, 'Must be below 100%'),
    }))
        .min(1, 'Add at least one component')
        .refine((items) => new Set(items.map((item) => item.componentProductId)).size === items.length, 'Each component may appear only once'),
});
export default function BomFormPage() {
    const { id } = useParams();
    const [params] = useSearchParams();
    const existing = useBom(id);
    const save = useSaveBom(id);
    const materials = useProductOptions('RAW_MATERIAL');
    const navigate = useNavigate();
    const { register, control, handleSubmit, reset, setError, formState: { errors } } = useForm({
        resolver: zodResolver(bomSchema),
        defaultValues: { productId: params.get('productId') ?? '', name: '', notes: '', items: [{ componentProductId: '', quantityPerUnit: Number.NaN, wastePercent: 0 }] },
    });
    const items = useFieldArray({ control, name: 'items' });
    const watched = useWatch({ control, name: 'items' });
    useEffect(() => {
        if (existing.data) {
            const bom = existing.data;
            reset({
                productId: bom.productId,
                name: bom.name,
                notes: bom.notes ?? '',
                items: bom.items.map((item) => ({ componentProductId: item.componentProductId, quantityPerUnit: item.quantityPerUnit, wastePercent: item.wastePercent })),
            });
        }
    }, [existing.data, reset]);
    if (id && existing.isPending)
        return <LoadingState />;
    if (existing.data && existing.data.status !== 'DRAFT') {
        return <Alert tone="warning" title="Read-only">Version {existing.data.version} is {existing.data.status}. Create a new version to make changes.</Alert>;
    }
    const onSubmit = handleSubmit(async (values) => {
        try {
            const result = await save.mutateAsync({
                ...(id ? {} : { productId: values.productId }),
                name: values.name?.trim() || undefined,
                notes: values.notes?.trim() || null,
                items: values.items,
            });
            toast.success(id ? 'BOM updated' : `BOM version ${result.data.version} created`, 'Activate it to use it for production.');
            navigate(`/boms/${result.data.id}`);
        }
        catch (error) {
            applyServerErrors(error, setError);
        }
    });
    return (<>
      <PageHeader title={id ? `Edit BOM v${existing.data?.version ?? ''}` : 'New bill of materials'} breadcrumbs={[{ label: 'BOMs', to: '/boms' }, { label: id ? 'Edit' : 'New' }]}/>
      <Card>
        <form className="stack" onSubmit={onSubmit} noValidate>
          {save.isError ? <ApiErrorAlert error={save.error}/> : null}
          <Alert tone="info">Single-level BOM: components must be raw materials. Quantities are per <strong>one</strong> finished unit; waste % is added on top when planning.</Alert>
          <div className="form-grid">
            <Field label="Finished product" error={errors.productId?.message} required hint={id ? 'The product of an existing BOM cannot change' : 'A new version number is assigned automatically'}>
              {(c) => <ProductSelect {...c} productType="FINISHED_GOOD" disabled={Boolean(id)} {...register('productId')}/>}
            </Field>
            <Field label="BOM name" error={errors.name?.message} hint="Defaults to '<product> BOM v<n>'">{(c) => <Input {...c} {...register('name')}/>}</Field>
            <Field label="Notes" className="span-all" error={errors.notes?.message}>{(c) => <Textarea {...c} {...register('notes')}/>}</Field>
          </div>
          <div className="table-wrap line-items">
            <table className="table">
              <thead><tr><th>Raw material</th><th className="num">Qty per unit</th><th className="num">Waste %</th><th className="num">Effective per unit</th><th /></tr></thead>
              <tbody>
                {items.fields.map((field, index) => {
            const line = watched[index];
            const material = materials.data?.find((m) => m.id === line?.componentProductId);
            const effective = (Number(line?.quantityPerUnit) || 0) * (1 + (Number(line?.wastePercent) || 0) / 100);
            return (<tr key={field.id}>
                      <td style={{ minWidth: 280 }}>
                        <ProductSelect productType="RAW_MATERIAL" aria-label={`Component line ${index + 1}`} {...register(`items.${index}.componentProductId`)}/>
                        {errors.items?.[index]?.componentProductId ? <div className="field__error">{errors.items[index]?.componentProductId?.message}</div> : null}
                      </td>
                      <td>
                        <NumberInput aria-label={`Quantity per unit line ${index + 1}`} min={0} {...register(`items.${index}.quantityPerUnit`, { valueAsNumber: true })}/>
                        {errors.items?.[index]?.quantityPerUnit ? <div className="field__error">{errors.items[index]?.quantityPerUnit?.message}</div> : null}
                      </td>
                      <td style={{ width: 120 }}>
                        <NumberInput aria-label={`Waste percent line ${index + 1}`} min={0} max={99.99} {...register(`items.${index}.wastePercent`, { valueAsNumber: true })}/>
                        {errors.items?.[index]?.wastePercent ? <div className="field__error">{errors.items[index]?.wastePercent?.message}</div> : null}
                      </td>
                      <td className="num">{effective > 0 ? `${formatQuantity(effective, 6)} ${material?.uom.code ?? ''}` : '-'}</td>
                      <td><Button size="sm" variant="ghost" aria-label={`Remove line ${index + 1}`} disabled={items.fields.length === 1} onClick={() => items.remove(index)}><Icon name="close" size={16}/></Button></td>
                    </tr>);
        })}
              </tbody>
            </table>
          </div>
          {errors.items?.root?.message || errors.items?.message ? <Alert tone="danger">{errors.items?.root?.message ?? errors.items?.message}</Alert> : null}
          <div><Button size="sm" onClick={() => items.append({ componentProductId: '', quantityPerUnit: Number.NaN, wastePercent: 0 })}>+ Add component</Button></div>
          <FormActions submitLabel={id ? 'Save draft' : 'Create draft BOM'} loading={save.isPending} cancelTo={id ? `/boms/${id}` : '/boms'}/>
        </form>
      </Card>
    </>);
}
