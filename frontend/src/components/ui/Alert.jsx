export function Alert({ tone = 'info', title, children }) {
    return (<div className={`alert alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <div>
        {title ? <div className="alert__title">{title}</div> : null}
        {children}
      </div>
    </div>);
}
