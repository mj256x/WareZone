export function Card({ title, actions, children, footer, flush, className }) {
    return (<section className={['card', className].filter(Boolean).join(' ')}>
      {title || actions ? (<header className="card__header">
          {typeof title === 'string' ? <h2>{title}</h2> : title}
          {actions ? <div className="row">{actions}</div> : null}
        </header>) : null}
      <div className={flush ? 'card__body card__body--flush' : 'card__body'}>{children}</div>
      {footer ? <footer className="card__footer">{footer}</footer> : null}
    </section>);
}
