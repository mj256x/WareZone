import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { Alert } from '@/components/ui/Alert';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { QueryBoundary } from '@/components/common/QueryState';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { Can } from '@/components/common/Can';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatQuantity } from '@/utils/format';
import { newIdempotencyKey } from '@/utils/idempotency';
import { useQualityCheck, useQualityDecision } from '../hooks';
export default function QualityCheckDetailsPage() {
    const { id = '' } = useParams();
    const check = useQualityCheck(id);
    const decision = useQualityDecision(id);
    const [dialog, setDialog] = useState(null);
    const [approveKey] = useState(() => newIdempotencyKey('qc'));
    return (<QueryBoundary query={check}>
      {(q) => (<>
          <PageHeader title={<span className="row">Inspection <span className="mono">{q.checkNumber}</span> <StatusBadge status={q.status}/></span>} subtitle={<>For <Link to={`/production-orders/${q.productionOrderId}`}>{q.productionOrderNumber}</Link> · {q.productName}</>} breadcrumbs={[{ label: 'Quality checks', to: '/quality-checks' }, { label: q.checkNumber }]} actions={q.status === 'PENDING' ? (<Can permission="quality:decide">
                <Button variant="danger" onClick={() => setDialog('reject')}>Reject record</Button>
                <Button variant="primary" onClick={() => setDialog('approve')}>Approve &amp; post</Button>
              </Can>) : null}/>
          {decision.isError && dialog === null ? <ApiErrorAlert error={decision.error}/> : null}
          {q.status === 'PENDING' ? <Alert tone="warning" title="Awaiting approval">No finished goods have been posted yet. Approving posts the accepted quantity to stock exactly once.</Alert> : null}
          {q.status === 'APPROVED' && q.stockMovement ? (<Alert tone="success" title="Posted to finished goods">
              {formatQuantity(q.stockMovement.quantity)} {q.uomCode} received into {q.productionOrder.warehouseCode} (movement #{q.stockMovement.movementNumber}, balance after {formatQuantity(q.stockMovement.balanceAfter)}).
            </Alert>) : null}
          {q.status === 'REJECTED' ? <Alert tone="danger" title="Inspection record rejected">{q.decisionNotes} - nothing was posted; the units can be inspected again.</Alert> : null}
          <div className="grid grid-3">
            <StatCard label="Inspected" value={formatQuantity(q.inspectedQuantity)} hint={q.uomCode}/>
            <StatCard label="Accepted" value={formatQuantity(q.acceptedQuantity)}/>
            <StatCard label="Rejected" value={formatQuantity(q.rejectedQuantity)} tone={q.rejectedQuantity > 0 ? 'danger' : 'default'} hint={q.result === 'REWORK' ? 'Returned for rework' : q.result === 'SCRAP' ? 'Scrapped' : undefined}/>
          </div>
          <div className="grid grid-2">
            <Card title="Inspection">
              <DescriptionList items={[
                { label: 'Result', value: <StatusBadge status={q.result}/> },
                { label: 'Inspector', value: q.inspectedByName },
                { label: 'Inspected at', value: formatDateTime(q.inspectedAt) },
                { label: 'Decision', value: q.decidedAt ? `${q.status.toLowerCase()} by ${q.decidedByName ?? ''} on ${formatDateTime(q.decidedAt)}` : 'Pending' },
                { label: 'Defects', value: q.defectNotes ?? '-' },
                { label: 'Notes', value: q.notes ?? '-' },
            ]}/>
            </Card>
            <Card title="Production order totals">
              <DescriptionList items={[
                { label: 'Ordered', value: formatQuantity(q.productionOrder.quantityOrdered) },
                { label: 'Produced', value: formatQuantity(q.productionOrder.quantityCompleted) },
                { label: 'Accepted', value: formatQuantity(q.productionOrder.quantityAccepted) },
                { label: 'Rejected', value: formatQuantity(q.productionOrder.quantityRejected) },
                { label: 'Scrapped', value: formatQuantity(q.productionOrder.quantityScrapped) },
                { label: 'Order status', value: <StatusBadge status={q.productionOrderStatus}/> },
            ]}/>
            </Card>
          </div>
          <ConfirmDialog open={dialog === 'approve'} title="Approve inspection" confirmLabel="Approve & post" message={<>{formatQuantity(q.acceptedQuantity)} accepted unit(s) will be added to finished goods stock.{decision.isError ? <div style={{ marginTop: 12 }}><ApiErrorAlert error={decision.error}/></div> : null}</>} loading={decision.isPending} onClose={() => setDialog(null)} onConfirm={() => decision.mutate({ type: 'approve', idempotencyKey: approveKey }, { onSuccess: (r) => { toast.success(r.message); setDialog(null); } })}/>
          <ConfirmDialog open={dialog === 'reject'} title="Reject inspection record" confirmLabel="Reject record" tone="danger" reasonLabel="Reason" message="Use this when the inspection was recorded incorrectly. Nothing is posted and the units can be re-inspected." loading={decision.isPending} onClose={() => setDialog(null)} onConfirm={(reason) => decision.mutate({ type: 'reject', reason: reason ?? '' }, { onSuccess: (r) => { toast.success(r.message); setDialog(null); }, onError: (e) => toast.error('Could not reject', e.message) })}/>
        </>)}
    </QueryBoundary>);
}
