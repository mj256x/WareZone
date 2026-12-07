import { ApiError } from '@/services/apiClient';
/**
 * Copies backend validation details ({ field: 'body.items.0.quantity' }) onto
 * react-hook-form fields. Returns true when at least one field was matched.
 */
export function applyServerErrors(error, setError) {
    if (!(error instanceof ApiError) || error.details.length === 0)
        return false;
    let matched = false;
    for (const detail of error.details) {
        if (!detail.field)
            continue;
        const name = detail.field.replace(/^body\./, '');
        setError(name, { type: 'server', message: detail.message });
        matched = true;
    }
    return matched;
}
