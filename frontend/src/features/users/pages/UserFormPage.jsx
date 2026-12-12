import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router';

import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/FormControls';
import { FormActions } from '@/components/forms/FormActions';
import { applyServerErrors } from '@/components/forms/serverErrors';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { LoadingState } from '@/components/common/QueryState';
import { toast } from '@/stores/toastStore';

import { useRoles, useSaveUser, useUser } from '../hooks';

// A password needs at least 4 characters.
// Any characters are allowed: letters, numbers, or symbols.
const passwordRule = z.string().min(4, 'Password must be at least 4 characters');

const ROLE_CODES = [
    'ADMIN',
    'INVENTORY_MANAGER',
    'PROCUREMENT_OFFICER',
    'PRODUCTION_MANAGER',
    'QUALITY_INSPECTOR',
    'OPERATOR',
];

function buildSchema(isEdit) {
    return z.object({
        fullName: z.string().trim().min(1, 'Name is required').max(150),
        fullNameAlt: z.string().trim().max(150),
        email: z.string().trim().pipe(z.email({ error: 'Enter a valid email' })),
        role: z.enum(ROLE_CODES, { error: 'Choose a role' }),

        // When editing a user, an empty password means keep the current password.
        password: isEdit
            ? z.union([z.literal(''), passwordRule])
            : passwordRule,
    });
}

export default function UserFormPage() {
    const { id } = useParams();
    const isEditing = Boolean(id);
    const navigate = useNavigate();

    const user = useUser(id);
    const roles = useRoles();
    const saveUser = useSaveUser(id);

    const {
        register,
        control,
        handleSubmit,
        reset,
        setError,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(buildSchema(isEditing)),
        defaultValues: {
            fullName: '',
            fullNameAlt: '',
            email: '',
            role: 'OPERATOR',
            password: '',
        },
    });

    const selectedRoleCode = useWatch({
        control,
        name: 'role',
    });

    const selectedRole = roles.data?.find(
        (role) => role.code === selectedRoleCode
    );

    // Fill the form with the existing user's details when editing.
    useEffect(() => {
        if (!user.data) {
            return;
        }

        reset({
            fullName: user.data.fullName,
            fullNameAlt: user.data.fullNameAlt ?? '',
            email: user.data.email,
            role: user.data.role,
            password: '',
        });
    }, [user.data, reset]);

    if (isEditing && user.isPending) {
        return <LoadingState />;
    }

    async function submitForm(values) {
        const userData = {
            fullName: values.fullName,
            fullNameAlt: values.fullNameAlt,
            email: values.email.toLowerCase(),
            role: values.role,
        };

        // Do not send an empty password when editing a user.
        if (values.password) {
            userData.password = values.password;
        }

        try {
            const result = await saveUser.mutateAsync(userData);

            toast.success(
                isEditing ? 'User updated' : 'User created',
                result.data.email
            );

            navigate('/users');
        } catch (error) {
            applyServerErrors(error, setError);
        }
    }

    return (
        <>
            <PageHeader
                title={
                    isEditing
                        ? `Edit ${user.data?.fullName ?? 'user'}`
                        : 'New user'
                }
                breadcrumbs={[
                    { label: 'Users', to: '/users' },
                    { label: isEditing ? 'Edit' : 'New' },
                ]}
            />

            <Card>
                <form
                    className="stack"
                    onSubmit={handleSubmit(submitForm)}
                    noValidate
                >
                    {saveUser.isError && (
                        <ApiErrorAlert error={saveUser.error} />
                    )}

                    <div className="form-grid">
                        <Field
                            label="Full name"
                            error={errors.fullName?.message}
                            required
                        >
                            {(fieldProps) => (
                                <Input
                                    {...fieldProps}
                                    autoComplete="off"
                                    {...register('fullName')}
                                />
                            )}
                        </Field>

                        <Field
                            label="Name in the other language"
                            error={errors.fullNameAlt?.message}
                            hint="Arabic or English. Used when the site is shown in that language."
                        >
                            {(fieldProps) => (
                                <Input {...fieldProps} autoComplete="off" {...register('fullNameAlt')} />
                            )}
                        </Field>

                        <Field
                            label="Email"
                            error={errors.email?.message}
                            required
                        >
                            {(fieldProps) => (
                                <Input
                                    {...fieldProps}
                                    type="email"
                                    autoComplete="off"
                                    {...register('email')}
                                />
                            )}
                        </Field>

                        <Field
                            label="Role"
                            error={errors.role?.message}
                            required
                            hint={selectedRole?.description}
                        >
                            {(fieldProps) => (
                                <Select
                                    {...fieldProps}
                                    {...register('role')}
                                >
                                    {roles.data?.map((role) => (
                                        <option
                                            key={role.code}
                                            value={role.code}
                                        >
                                            {role.name}
                                        </option>
                                    ))}
                                </Select>
                            )}
                        </Field>

                        <Field
                            label={
                                isEditing
                                    ? 'New password (leave empty to keep)'
                                    : 'Initial password'
                            }
                            error={errors.password?.message}
                            required={!isEditing}
                            hint="At least 4 characters. Letters, numbers, and symbols are all accepted."
                        >
                            {(fieldProps) => (
                                <Input
                                    {...fieldProps}
                                    type="password"
                                    autoComplete="new-password"
                                    {...register('password')}
                                />
                            )}
                        </Field>
                    </div>

                    <FormActions
                        submitLabel={isEditing ? 'Save changes' : 'Create user'}
                        loading={saveUser.isPending}
                        cancelTo="/users"
                    />
                </form>
            </Card>
        </>
    );
}
