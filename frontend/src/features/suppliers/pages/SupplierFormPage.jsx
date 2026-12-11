import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState } from '@/components/common/QueryState';
import { useCan } from '@/hooks/usePermission';
import { toast } from '@/stores/toastStore';
import { useSaveSupplier, useSupplier } from '../hooks';
const supplierSchema = z.object({
    code: z.string().trim().min(1, 'Code is required').max(20).regex(/^[A-Za-z0-9_-]+$/, 'Letters, digits, _ and - only'),
    name: z.string().trim().min(1, 'Name is required').max(200),
    contactName: z.string().max(150).optional(),
    email: z.union([z.literal(''), z.email({ error: 'Enter a valid email' })]).optional(),
    phone: z.string().max(50).optional(),
    address: z.string().max(1000).optional(),
    taxNumber: z.string().max(50).optional(),
    paymentTerms: z.string().max(100).optional(),
    notes: z.string().max(2000).optional(),
    isActive: z.boolean(),
});
const EMPTY = { code: '', name: '', contactName: '', email: '', phone: '', address: '', taxNumber: '', paymentTerms: '', notes: '', isActive: true };
export default function SupplierFormPage() {
    const { id } = useParams();
    const supplier = useSupplier(id);
    const save = useSaveSupplier(id);
    const canManage = useCan('suppliers:manage');
    const navigate = useNavigate();
    const { register, handleSubmit, reset, setError, formState: { errors } } = useForm({ resolver: zodResolver(supplierSchema), defaultValues: EMPTY });
    useEffect(() => {
        if (supplier.data) {
            const s = supplier.data;
            reset({ code: s.code, name: s.name, contactName: s.contactName ?? '', email: s.email ?? '', phone: s.phone ?? '', address: s.address ?? '', taxNumber: s.taxNumber ?? '', paymentTerms: s.paymentTerms ?? '', notes: s.notes ?? '', isActive: s.isActive });
        }
    }, [supplier.data, reset]);
    if (id && supplier.isPending)
        return <LoadingState />;
    const onSubmit = handleSubmit(async ({ code, isActive, ...values }) => {
        try {
            const payload = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'string' && value.trim() === '' ? null : value]));
            const result = await save.mutateAsync(id ? { ...payload, isActive } : { ...payload, code: code.toUpperCase() });
            toast.success(id ? 'Supplier updated' : 'Supplier created', result.data.name);
            navigate('/suppliers');
        }
        catch (error) {
            applyServerErrors(error, setError);
        }
    });
    return (<>
      <PageHeader title={id ? `Supplier ${supplier.data?.code ?? ''}` : 'New supplier'} breadcrumbs={[{ label: 'Suppliers', to: '/suppliers' }, { label: id ? 'Edit' : 'New' }]}/>
      <Card>
        <form className="stack" onSubmit={onSubmit} noValidate>
          {save.isError ? <ApiErrorAlert error={save.error}/> : null}
          <fieldset disabled={!canManage} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="form-grid">
              <Field label="Code" error={errors.code?.message} required>{(c) => <Input {...c} {...register('code')} disabled={Boolean(id)} className="mono"/>}</Field>
              <Field label="Name" error={errors.name?.message} required>{(c) => <Input {...c} {...register('name')}/>}</Field>
              <Field label="Contact person" error={errors.contactName?.message}>{(c) => <Input {...c} {...register('contactName')}/>}</Field>
              <Field label="Email" error={errors.email?.message}>{(c) => <Input {...c} type="email" {...register('email')}/>}</Field>
              <Field label="Phone" error={errors.phone?.message}>{(c) => <Input {...c} {...register('phone')}/>}</Field>
              <Field label="Tax number" error={errors.taxNumber?.message}>{(c) => <Input {...c} {...register('taxNumber')}/>}</Field>
              <Field label="Payment terms" error={errors.paymentTerms?.message}>{(c) => <Input {...c} placeholder="e.g. Net 30" {...register('paymentTerms')}/>}</Field>
              <Field label="Address" error={errors.address?.message}>{(c) => <Input {...c} {...register('address')}/>}</Field>
              <Field label="Notes" className="span-all" error={errors.notes?.message}>{(c) => <Textarea {...c} {...register('notes')}/>}</Field>
              {id ? <Checkbox label="Active (inactive suppliers cannot receive new purchase orders)" {...register('isActive')}/> : null}
            </div>
          </fieldset>
          {canManage ? <FormActions submitLabel={id ? 'Save changes' : 'Create supplier'} loading={save.isPending} cancelTo="/suppliers"/> : null}
        </form>
      </Card>
    </>);
}
