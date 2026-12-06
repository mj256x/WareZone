import { useToastStore } from '@/stores/toastStore';
import { Button } from './Button';
import { Icon } from './Icon';
export function Toaster() {
    const toasts = useToastStore((state) => state.toasts);
    const dismiss = useToastStore((state) => state.dismiss);
    return (<div className="toaster" aria-live="polite">
      {toasts.map((item) => (<div key={item.id} className={`toast toast--${item.tone}`} data-state={item.leaving ? 'closed' : 'open'} role={item.tone === 'error' ? 'alert' : 'status'}>
          <div className="toast__body">
            <strong>{item.title}</strong>
            {item.description ? <div className="muted">{item.description}</div> : null}
          </div>
          <Button variant="ghost" size="sm" onClick={() => dismiss(item.id)} aria-label="Dismiss notification">
            <Icon name="close" size={16}/>
          </Button>
        </div>))}
    </div>);
}
