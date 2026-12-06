import { Link } from 'react-router';
import { Spinner } from './Spinner';
function classes(variant, size, extra) {
    return ['btn', `btn--${variant}`, size === 'sm' ? 'btn--sm' : '', extra ?? ''].filter(Boolean).join(' ');
}
export function Button({ variant = 'secondary', size = 'md', loading = false, icon, className, children, disabled, type = 'button', ...props }) {
    return (<button type={type} className={classes(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Spinner size="sm"/> : icon}
      {children}
    </button>);
}
export function ButtonLink({ variant = 'secondary', size = 'md', className, ...props }) {
    return <Link className={classes(variant, size, className)} {...props}/>;
}
