import { Link } from 'react-router';
import { Icon } from './Icon';
export function StatCard({ label, value, hint, tone = 'default', to, icon }) {
    const body = (<div className={tone === 'default' ? 'stat' : `stat stat--${tone}`}>
      {icon ? (<span className="stat__icon" aria-hidden="true">
          <Icon name={icon} size={18}/>
        </span>) : null}
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
      {hint ? <span className="stat__hint">{hint}</span> : null}
    </div>);
    return <div className={to ? 'card card--interactive' : 'card'}>{to ? <Link to={to} className="stat-link">{body}</Link> : body}</div>;
}
