export function Spinner({ size = 'md', label = 'Loading' }) {
    return <span className={size === 'sm' ? 'spinner spinner--sm' : 'spinner'} role="status" aria-label={label}/>;
}
