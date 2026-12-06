import { Alert } from '@/components/ui/Alert';
import { ApiError, errorMessage } from '@/services/apiClient';
/** Shows a server error including its detail lines (e.g. which materials are short). */
export function ApiErrorAlert({ error, title }) {
    if (!error)
        return null;
    const details = error instanceof ApiError ? error.details : [];
    return (
    <Alert tone="danger" title={title ?? errorMessage(error)}>
        {title ? <div>{errorMessage(error)}</div> : null}
        {details.length > 0 ? (<ul>
            {details.map((detail, index) => (<li key={`${detail.field ?? 'detail'}-${index}`}>{detail.message}</li>))}
        </ul>) : null}
    </Alert>);
}
