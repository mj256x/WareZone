import { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field, Textarea } from './FormControls';
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', tone = 'primary', loading, reasonLabel, onConfirm, onClose, }) {
    const [reason, setReason] = useState('');
    const reasonMissing = Boolean(reasonLabel) && reason.trim().length === 0;
    const close = () => {
        setReason('');
        onClose();
    };
    return (<Modal open={open} title={title} onClose={close} footer={<>
          <Button onClick={close} disabled={loading}>
            Back
          </Button>
          <Button variant={tone} loading={loading} disabled={reasonMissing} onClick={() => onConfirm(reasonLabel ? reason.trim() : undefined)}>
            {confirmLabel}
          </Button>
        </>}>
      <div>{message}</div>
      {reasonLabel ? (<Field label={reasonLabel} required>
          {(control) => <Textarea {...control} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500}/>}
        </Field>) : null}
    </Modal>);
}
