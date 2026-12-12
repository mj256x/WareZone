import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Field, Input, Select } from '@/components/ui/FormControls';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState } from '@/components/common/QueryState';
import { apiClient } from '@/services/apiClient';
import { queryKeys } from '@/services/queryKeys';
import { useSettings } from '@/hooks/useMasterData';
import { useUiStore } from '@/stores/uiStore';
import { translateVisibleText } from '@/i18n';
import { toast } from '@/stores/toastStore';
const settingsSchema = z.object({
    companyName: z.string().trim().min(1, 'Company name is required').max(200),
    currencyCode: z.string().trim().regex(/^[A-Za-z]{3}$/, '3-letter ISO 4217 code, e.g. EGP, USD, EUR'),
    timezone: z.string().trim().min(1, 'Time zone is required'),
});
export default function SettingsPage() {
    const settings = useSettings();
    const queryClient = useQueryClient();
    const locale = useUiStore((s) => s.locale);
    const direction = useUiStore((s) => s.direction);
    const setDirection = useUiStore((s) => s.setDirection);
    const save = useMutation({
        mutationFn: (values) => apiClient.patch('/settings', { ...values, currencyCode: values.currencyCode.toUpperCase() }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
            await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
            await queryClient.invalidateQueries({ queryKey: ['brand'] });
            toast.success('Settings saved');
        },
    });
    const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(settingsSchema) });
    useEffect(() => {
        if (settings.data)
            reset({ companyName: settings.data.companyName, currencyCode: settings.data.currencyCode, timezone: settings.data.timezone });
    }, [settings.data, reset]);
    if (settings.isPending)
        return <LoadingState />;
    return (<>
      <PageHeader title="Settings"/>
      <Card title="Company">
        <form className="stack" onSubmit={handleSubmit((values) => save.mutate(values))} noValidate>
          {save.isError ? <ApiErrorAlert error={save.error}/> : null}
          <Alert tone="info">{translateVisibleText('The currency applies to new purchase orders and all money values shown. Existing purchase orders keep the currency they were created with.', locale)}</Alert>
          <div className="form-grid form-grid--3">
            <Field label="Company name" error={errors.companyName?.message} required>{(c) => <Input {...c} {...register('companyName')}/>}</Field>
            <Field label="Currency" error={errors.currencyCode?.message} required>{(c) => <Input {...c} maxLength={3} className="mono" {...register('currencyCode')}/>}</Field>
            <Field label="Time zone" error={errors.timezone?.message} required>{(c) => <Input {...c} {...register('timezone')} placeholder="e.g. Africa/Cairo"/>}</Field>
          </div>
          <div className="form-actions"><Button type="submit" variant="primary" loading={save.isPending}>Save settings</Button></div>
        </form>
      </Card>
      <Card title="Display (this browser)">
        <Field label="Text direction" hint={translateVisibleText("Preparation for Arabic: the layout mirrors automatically in right-to-left mode.", locale)}>
          {(c) => (<Select {...c} value={direction} onChange={(e) => setDirection(e.target.value === 'rtl' ? 'rtl' : 'ltr')} style={{ maxWidth: 260 }}>
              <option value="ltr">Left to right (English)</option>
              <option value="rtl">Right to left (Arabic layout preview)</option>
            </Select>)}
        </Field>
      </Card>
    </>);
}
