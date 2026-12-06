import { Link } from 'react-router';
export function PageHeader({ title, subtitle, actions, breadcrumbs }) {
    return (<div className="page-header">
      <div className="page-header__titles">
        {breadcrumbs ? (<nav className="breadcrumbs" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, index) => (<span key={`${crumb.label}-${index}`}>
                {index > 0 ? ' / ' : ''}
                {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : crumb.label}
              </span>))}
          </nav>) : null}
        <h1>{title}</h1>
        {subtitle ? <div className="muted">{subtitle}</div> : null}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </div>);
}
