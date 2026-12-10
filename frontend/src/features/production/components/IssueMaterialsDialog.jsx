import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { NumberInput } from '@/components/ui/FormControls';
import { Alert } from '@/components/ui/Alert';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { formatQuantity } from '@/utils/format';
import { newIdempotencyKey } from '@/utils/idempotency';
/** Records actual material issues. Quantities are capped by the open reservation (enforced by the API too). */
export function IssueMaterialsDialog({ materials, loading, error, onClose, onIssue }) {
    const open = materials.filter((m) => m.reservationOpen > 0);
    const [quantities, setQuantities] = useState(() => Object.fromEntries(open.map((m) => [m.id, m.reservationOpen])));
    const [idempotencyKey] = useState(() => newIdempotencyKey('issue'));
    const invalid = open.some((m) => {
        const q = quantities[m.id] ?? 0;
        return !Number.isFinite(q) || q < 0 || q > m.reservationOpen;
    });
    const lines = open.map((m) => ({ materialId: m.id, quantity: quantities[m.id] ?? 0 })).filter((l) => l.quantity > 0);
    return (<Modal open wide title="Issue materials to production" onClose={onClose} footer={<><Button onClick={onClose} disabled={loading}>Cancel</Button><Button variant="primary" loading={loading} disabled={invalid || lines.length === 0} onClick={() => onIssue(lines, idempotencyKey)}>Issue materials</Button></>}>
      <Alert tone="info">Issuing reduces on-hand and reserved stock and writes a production-issue movement. You cannot issue more than is reserved for this order.</Alert>
      {error ? <ApiErrorAlert error={error}/> : null}
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Material</th><th className="num">Required</th><th className="num">Issued</th><th className="num">Open reservation</th><th className="num">Issue now</th></tr></thead>
          <tbody>
            {open.map((m) => {
            const value = quantities[m.id] ?? 0;
            const tooMuch = value > m.reservationOpen;
            return (<tr key={m.id}>
                  <td><span className="mono">{m.sku}</span> {m.name}</td>
                  <td className="num">{formatQuantity(m.requiredQuantity)} {m.uomCode}</td>
                  <td className="num">{formatQuantity(m.issuedQuantity)}</td>
                  <td className="num">{formatQuantity(m.reservationOpen)}</td>
                  <td style={{ width: 150 }}>
                    <NumberInput aria-label={`Issue quantity for ${m.sku}`} min={0} max={m.reservationOpen} aria-invalid={tooMuch} value={Number.isFinite(value) ? value : ''} onChange={(e) => setQuantities((current) => ({ ...current, [m.id]: e.target.valueAsNumber }))}/>
                    {tooMuch ? <div className="field__error">Exceeds reservation</div> : null}
                  </td>
                </tr>);
        })}
          </tbody>
        </table>
      </div>
    </Modal>);
}
