import { useId } from 'react';
/**
 * Form primitives. React 19 passes `ref` as a regular prop, so these work
 * directly with react-hook-form's `register()`.
 */
export function Input({ className, ...props }) {
    return <input className={['input', className].filter(Boolean).join(' ')} {...props}/>;
}
export function NumberInput({ className, ...props }) {
    return <input type="number" inputMode="decimal" step="any" className={['input input--num', className].filter(Boolean).join(' ')} {...props}/>;
}
export function Select({ className, children, ...props }) {
    return (<select className={['select', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </select>);
}
export function Textarea({ className, ...props }) {
    return <textarea className={['textarea', className].filter(Boolean).join(' ')} {...props}/>;
}
/** Label + control + hint/error, wired for accessibility. */
export function Field({ label, error, hint, required, className, children }) {
    const id = useId();
    const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
    return (<div className={['field', className].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required ? <span className="required" aria-hidden="true">*</span> : null}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {error ? (<span className="field__error" id={`${id}-error`} role="alert">
          {error}
        </span>) : hint ? (<span className="field__hint" id={`${id}-hint`}>
          {hint}
        </span>) : null}
    </div>);
}
export function Checkbox({ label, ...props }) {
    return (<label className="checkbox">
      <input type="checkbox" {...props}/>
      <span>{label}</span>
    </label>);
}
