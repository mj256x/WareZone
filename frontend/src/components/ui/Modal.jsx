import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { Icon } from './Icon';
/** Keep in sync with --dur-exit in global.css. */
const EXIT_MS = 180;
export function Modal({ open, title, onClose, children, footer, wide }) {
    const titleId = useId();
    // Stay mounted for the exit animation after `open` turns false.
    const [rendered, setRendered] = useState(open);
    if (open && !rendered)
        setRendered(true);
    useEffect(() => {
        if (open || !rendered)
            return;
        const timer = window.setTimeout(() => setRendered(false), EXIT_MS);
        return () => window.clearTimeout(timer);
    }, [open, rendered]);
    useEffect(() => {
        if (!open)
            return;
        const onKey = (event) => {
            if (event.key === 'Escape')
                onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open, onClose]);
    if (!open && !rendered)
        return null;
    return createPortal(<div className="modal-backdrop" data-state={open ? 'open' : 'closed'} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={wide ? 'modal modal--wide' : 'modal'} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal__header">
          <h2 id={titleId}>{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={16}/>
          </Button>
        </header>
        <div className="modal__body">{children}</div>
        {footer ? <footer className="modal__footer">{footer}</footer> : null}
      </div>
    </div>, document.body);
}
