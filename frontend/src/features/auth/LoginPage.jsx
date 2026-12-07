import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useState } from 'react';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/FormControls';
import { Alert } from '@/components/ui/Alert';
import { errorMessage } from '@/services/apiClient';
import { useUiStore } from '@/stores/uiStore';
import { t } from '@/i18n';
const loginSchema = z.object({
    email: z.string().trim().min(1, 'Email is required').pipe(z.email({ error: 'Enter a valid email address' })),
    password: z.string().min(1, 'Password is required'),
});
/** Only allow in-app redirects (prevents open-redirects via ?redirect=https://evil). */
function safeRedirect(value) {
    return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}
export default function LoginPage() {
    const status = useAuthStore((state) => state.status);
    const locale = useUiStore((state) => state.locale);
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const [serverError, setServerError] = useState(null);
    const { register, handleSubmit, formState: { errors, isSubmitting }, } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
    if (status === 'authenticated') {
        return <Navigate to={safeRedirect(params.get('redirect'))} replace/>;
    }
    const onSubmit = handleSubmit(async (values) => {
        setServerError(null);
        try {
            await authService.login(values);
            navigate(safeRedirect(params.get('redirect')), { replace: true });
        }
        catch (error) {
            setServerError(errorMessage(error));
        }
    });
    return (
    <form className="card auth-card" style={{ padding: 28 }} onSubmit={onSubmit} noValidate>
      <div className="stack-sm">
        <h1>{t('Sign in', locale)}</h1>
        <span className="muted">{t('Use the account provided by your administrator.', locale)}</span>
      </div>
      {serverError ? <Alert tone="danger">{serverError}</Alert> : null}
      <Field label={t('Email', locale)} error={errors.email?.message} required>
        {(control) => <Input {...control} type="email" autoComplete="username" autoFocus {...register('email')}/>}
      </Field>
      <Field label={t('Password', locale)} error={errors.password?.message} required>
        {(control) => <Input {...control} type="password" autoComplete="current-password" {...register('password')}/>}
      </Field>
      <Button type="submit" variant="primary" loading={isSubmitting}>
        {t('Sign in', locale)}
      </Button>
    </form>
    );
}
