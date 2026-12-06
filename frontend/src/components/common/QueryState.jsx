import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { ApiError, errorMessage } from '@/services/apiClient';
export function LoadingState({ label = 'Loading...' }) {
    return (
    <div className="state" aria-busy="true">
        <Spinner />
        <span>{label}</span>
    </div>
    );
}
export function EmptyState({ title, description, action }) {
    return (
    <div className="state">
        <div className="state__title">{title}</div>
        {description ? <div>{description}</div> : null}
        {action}
    </div>);
}
export function ErrorState({ error, onRetry }) {
    const forbidden = error instanceof ApiError && error.status === 403;
    return (
    <div className="state" role="alert">
        <div className="state__title">{forbidden ? 'Access denied' : 'Could not load data'}</div>
        <div>{errorMessage(error)}</div>
        {onRetry && !forbidden ? (<Button size="sm" onClick={onRetry}>
            Try again
        </Button>) : null}
    </div>);
}
/** Renders loading / error / empty / success states for a TanStack Query result. */
export function QueryBoundary({ query, isEmpty, empty, children }) {
    if (query.isPending)
        return <LoadingState />;
    if (query.isError || query.data === undefined)
        return <ErrorState error={query.error} onRetry={() => void query.refetch()}/>;
    if (isEmpty?.(query.data))
        return <>{empty ?? <EmptyState title="Nothing here yet"/>}</>;
    return <>{children(query.data)}</>;
}
