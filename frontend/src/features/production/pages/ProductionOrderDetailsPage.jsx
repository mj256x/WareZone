import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { Alert } from '@/components/ui/Alert';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { Field, Input, NumberInput } from '@/components/ui/FormControls';
import { DataTable } from '@/components/tables/DataTable';
import { QueryBoundary } from '@/components/common/QueryState';
import { ApiErrorAlert } from '@/components/common/ApiErrorAlert';
import { Can } from '@/components/common/Can';
import { useCan } from '@/hooks/usePermission';
import { toast } from '@/stores/toastStore';
import { formatDate, formatDateTime, formatQuantity } from '@/utils/format';
import { newIdempotencyKey } from '@/utils/idempotency';
import { ProductionStepper } from '../components/ProductionStepper';
import { MaterialAvailabilityPanel } from '../components/MaterialAvailabilityPanel';
import { IssueMaterialsDialog } from '../components/IssueMaterialsDialog';
import { useProductionAction, useProductionOrder, useWorkOrderAction } from '../hooks';
const SUCCESS = {
    plan: 'Order planned - work orders created',
    release: 'Order released - materials reserved',
    start: 'Production started',
    issue: 'Materials issued to production',
    complete: 'Production finished - waiting for quality control',
    cancel: 'Production order cancelled',
};
function WorkOrdersCard({ order }) {
    const action = useWorkOrderAction();
    const canExecute = useCan('work-orders:execute');
    const running = order.status === 'IN_PROGRESS';
    const nextPending = order.workOrders.find((wo) => wo.status === 'PENDING');
    const anyRunning = order.workOrders.some((wo) => wo.status === 'IN_PROGRESS');
    const run = (id, kind, label) => action.mutate({ id, action: kind }, {
        onSuccess: () => toast.success(`${label} ${kind === 'start' ? 'started' : 'completed'}`),
        onError: (error) => toast.error(`Could not ${kind} ${label}`, error.message),
    });
    return (<Card title="Work orders" actions={<Link to="/work-orders">Open board</Link>} flush>
      <DataTable rows={order.workOrders} rowKey={(wo) => wo.id} emptyTitle="No work orders yet" emptyDescription="Work orders are created when the order is planned." columns={[
            { key: 'seq', header: 'Seq', render: (wo) => wo.sequence },
            { key: 'op', header: 'Operation', render: (wo) => <><strong>{wo.operationName}</strong> <span className="subtle">{wo.workCenter}</span></> },
            { key: 'no', header: 'Work order', render: (wo) => <span className="mono">{wo.workOrderNumber}</span> },
            { key: 'status', header: 'Status', render: (wo) => <StatusBadge status={wo.status}/> },
            { key: 'qty', header: 'Completed', numeric: true, render: (wo) => `${formatQuantity(wo.completedQuantity)} / ${formatQuantity(wo.plannedQuantity)}` },
            { key: 'done', header: 'Finished', render: (wo) => formatDateTime(wo.completedAt) },
            {
                key: 'actions',
                header: '',
                render: (wo) => canExecute && running ? (wo.status === 'PENDING' && wo.id === nextPending?.id && !anyRunning ? (<Button size="sm" loading={action.isPending} onClick={() => run(wo.id, 'start', wo.operationName)}>Start</Button>) : wo.status === 'IN_PROGRESS' ? (<Button size="sm" variant="primary" loading={action.isPending} onClick={() => run(wo.id, 'complete', wo.operationName)}>Complete</Button>) : null) : null,
            },
        ]}/>
    </Card>);
}
function ExecutionScreen({ order }) {
    const action = useProductionAction(order.id);
    const [dialog, setDialog] = useState(null);
    const [planDates, setPlanDates] = useState({ start: order.plannedStartDate ?? '', end: order.plannedEndDate ?? '' });
    const [produced, setProduced] = useState(order.quantityOrdered);
    const [releaseKey] = useState(() => newIdempotencyKey('release'));
    const run = (payload) => action.mutate(payload, {
        onSuccess: () => {
            toast.success(SUCCESS[payload.type]);
            setDialog(null);
        },
        onError: (error) => {
            if (payload.type !== 'issue')
                toast.error('Action failed', error.message);
        },
    });
    const openReservations = order.materials.some((m) => m.reservationOpen > 0);
    const allIssued = order.materials.every((m) => m.issuedQuantity >= m.requiredQuantity);
    const workOrdersDone = order.workOrders.every((wo) => wo.status === 'COMPLETED' || wo.status === 'CANCELLED');
    const cancellable = ['DRAFT', 'PLANNED', 'RELEASED', 'IN_PROGRESS'].includes(order.status);
    const lastError = action.isError && dialog === null ? action.error : null;
    return (<>
      <PageHeader title={<span className="row">Production order <span className="mono">{order.orderNumber}</span> <StatusBadge status={order.status}/></span>} subtitle={<>{formatQuantity(order.quantityOrdered)} {order.uomCode} × <Link to={`/products/${order.productId}`}>{order.productName}</Link> · BOM <Link to={`/boms/${order.bomHeaderId}`}>v{order.bomVersion}</Link> · Warehouse {order.warehouseCode}</>} breadcrumbs={[{ label: 'Production orders', to: '/production-orders' }, { label: order.orderNumber }]} actions={<>
            <Can permission="production:manage">
              {cancellable ? <Button variant="danger" onClick={() => setDialog('cancel')}>Cancel order</Button> : null}
              {order.status === 'DRAFT' ? <Button variant="primary" onClick={() => setDialog('plan')}>Plan</Button> : null}
              {order.status === 'PLANNED' ? <Button variant="primary" onClick={() => setDialog('release')}>Release &amp; reserve materials</Button> : null}
              {order.status === 'RELEASED' ? <Button variant="primary" onClick={() => setDialog('start')}>Start production</Button> : null}
              {order.status === 'IN_PROGRESS' ? (<Button variant="primary" disabled={!allIssued || !workOrdersDone} title={!allIssued ? 'Issue all materials first' : !workOrdersDone ? 'Complete all work orders first' : undefined} onClick={() => setDialog('complete')}>
                  Finish production
                </Button>) : null}
            </Can>
            <Can permission="production:issue-materials">
              {order.status === 'IN_PROGRESS' && openReservations ? <Button variant={allIssued ? 'secondary' : 'primary'} onClick={() => setDialog('issue')}>Issue materials</Button> : null}
            </Can>
            <Can permission="quality:inspect">
              {order.status === 'PENDING_QC' && order.quality.awaitingInspection > 0 ? (<ButtonLink variant="primary" to={`/quality-checks/new?productionOrderId=${order.id}`}>Record inspection</ButtonLink>) : null}
            </Can>
          </>}/>
      <Card flush><ProductionStepper status={order.status}/></Card>
      {order.status === 'CANCELLED' ? <Alert tone="danger" title="Cancelled">{order.cancelReason}. Open reservations were released; issued materials were not restored.</Alert> : null}
      {lastError ? <ApiErrorAlert error={lastError} title="The last action was rejected"/> : null}
      {order.status === 'PENDING_QC' ? (<Alert tone="warning" title="Waiting for quality control">
          {formatQuantity(order.quality.awaitingInspection)} unit(s) awaiting inspection, {formatQuantity(order.quality.pendingInspection)} in inspections pending approval.
          Finished goods enter available stock only after QC approval.
        </Alert>) : null}

      <div className="grid grid-4">
        <StatCard label="Ordered" value={formatQuantity(order.quantityOrdered)} hint={order.uomCode}/>
        <StatCard label="Produced" value={formatQuantity(order.quantityCompleted)} hint={order.status === 'PENDING_QC' ? 'Not in stock until QC approval' : undefined}/>
        <StatCard label="Accepted (in stock)" value={formatQuantity(order.quantityAccepted)}/>
        <StatCard label="Rejected / scrapped" value={`${formatQuantity(order.quantityRejected)} / ${formatQuantity(order.quantityScrapped)}`} tone={order.quantityRejected + order.quantityScrapped > 0 ? 'warning' : 'default'}/>
      </div>

      {order.status === 'DRAFT' || order.status === 'PLANNED' ? <MaterialAvailabilityPanel orderId={order.id} warehouseId={order.warehouseId}/> : null}

      <Card title="Materials (BOM snapshot)" flush>
        <DataTable rows={order.materials} rowKey={(m) => m.id} columns={[
            { key: 'sku', header: 'Material', render: (m) => <Link to={`/products/${m.productId}`}><span className="mono">{m.sku}</span> {m.name}</Link> },
            { key: 'qpu', header: 'Per unit', numeric: true, render: (m) => `${formatQuantity(m.quantityPerUnit, 6)} (+${formatQuantity(m.wastePercent, 2)}%)` },
            { key: 'required', header: 'Planned', numeric: true, render: (m) => `${formatQuantity(m.requiredQuantity)} ${m.uomCode}` },
            { key: 'reserved', header: 'Reserved', numeric: true, render: (m) => formatQuantity(m.reservedQuantity) },
            { key: 'issued', header: 'Issued (actual)', numeric: true, render: (m) => <strong>{formatQuantity(m.issuedQuantity)}</strong> },
            { key: 'open', header: 'Open reservation', numeric: true, render: (m) => formatQuantity(m.reservationOpen) },
            { key: 'res', header: 'Reservation', render: (m) => (m.reservationStatus ? <StatusBadge status={m.reservationStatus}/> : <span className="subtle">none</span>) },
        ]}/>
      </Card>

      <WorkOrdersCard order={order}/>

      <div className="grid grid-2">
        <Card title="Quality checks" flush>
          <DataTable rows={order.qualityChecks} rowKey={(q) => q.id} emptyTitle="No inspections yet" columns={[
            { key: 'no', header: 'Check', render: (q) => <Link className="mono" to={`/quality-checks/${q.id}`}>{q.checkNumber}</Link> },
            { key: 'result', header: 'Result', render: (q) => <StatusBadge status={q.result}/> },
            { key: 'status', header: 'Status', render: (q) => <StatusBadge status={q.status}/> },
            { key: 'qty', header: 'Accepted / rejected', numeric: true, render: (q) => `${formatQuantity(q.acceptedQuantity)} / ${formatQuantity(q.rejectedQuantity)}` },
        ]}/>
        </Card>
        <Card title="Order information">
          <DescriptionList items={[
            { label: 'Planned', value: order.plannedStartDate || order.plannedEndDate ? `${formatDate(order.plannedStartDate)} → ${formatDate(order.plannedEndDate)}` : 'Not scheduled' },
            { label: 'Released', value: formatDateTime(order.releasedAt) },
            { label: 'Started', value: formatDateTime(order.actualStartAt) },
            { label: 'Production finished', value: formatDateTime(order.productionFinishedAt) },
            { label: 'Completed', value: formatDateTime(order.completedAt) },
            { label: 'Created by', value: order.createdByName },
            { label: 'Linked purchase orders', value: order.purchaseOrders.length ? order.purchaseOrders.map((po) => <div key={po.id}><Link to={`/purchase-orders/${po.id}`}>{po.poNumber}</Link> <StatusBadge status={po.status}/></div>) : '-' },
            { label: 'Notes', value: order.notes ?? '-' },
        ]}/>
        </Card>
      </div>

      <Modal open={dialog === 'plan'} title="Plan production order" onClose={() => setDialog(null)} footer={<><Button onClick={() => setDialog(null)}>Back</Button><Button variant="primary" loading={action.isPending} onClick={() => run({ type: 'plan', plannedStartDate: planDates.start || null, plannedEndDate: planDates.end || null })}>Plan order</Button></>}>
        <p>Planning creates the shop-floor work orders (Cutting → Assembly → Finishing). No stock is reserved yet.</p>
        {action.isError && dialog === 'plan' ? <ApiErrorAlert error={action.error}/> : null}
        <div className="form-grid">
          <Field label="Planned start">{(c) => <Input {...c} type="date" value={planDates.start} onChange={(e) => setPlanDates((d) => ({ ...d, start: e.target.value }))}/>}</Field>
          <Field label="Planned end">{(c) => <Input {...c} type="date" value={planDates.end} onChange={(e) => setPlanDates((d) => ({ ...d, end: e.target.value }))}/>}</Field>
        </div>
      </Modal>

      <ConfirmDialog open={dialog === 'release'} title="Release and reserve materials" confirmLabel="Release" message={<>All required materials are reserved atomically in warehouse {order.warehouseCode}. If any material is short, nothing is reserved and the order stays planned.{action.isError && dialog === 'release' ? <div style={{ marginTop: 12 }}><ApiErrorAlert error={action.error}/></div> : null}</>} loading={action.isPending} onClose={() => setDialog(null)} onConfirm={() => run({ type: 'release', idempotencyKey: releaseKey })}/>

      <ConfirmDialog open={dialog === 'start'} title="Start production" confirmLabel="Start" message="The order moves to IN PROGRESS so materials can be issued and work orders executed." loading={action.isPending} onClose={() => setDialog(null)} onConfirm={() => run({ type: 'start' })}/>

      {dialog === 'issue' ? (<IssueMaterialsDialog materials={order.materials} loading={action.isPending} error={action.isError ? action.error : null} onClose={() => { action.reset(); setDialog(null); }} onIssue={(lines, idempotencyKey) => run({ type: 'issue', lines, idempotencyKey })}/>) : null}

      <Modal open={dialog === 'complete'} title="Finish production" onClose={() => setDialog(null)} footer={<><Button onClick={() => setDialog(null)}>Back</Button><Button variant="primary" loading={action.isPending} disabled={!(produced > 0) || produced > order.quantityOrdered} onClick={() => run({ type: 'complete', quantityProduced: produced })}>Send to quality control</Button></>}>
        <p>Record how many units were produced. They are <strong>not</strong> added to stock until a quality inspection is approved.</p>
        {action.isError && dialog === 'complete' ? <ApiErrorAlert error={action.error}/> : null}
        <Field label={`Quantity produced (max ${formatQuantity(order.quantityOrdered)})`} error={produced > order.quantityOrdered ? 'Cannot exceed the ordered quantity' : undefined}>
          {(c) => <NumberInput {...c} min={1} max={order.quantityOrdered} value={Number.isFinite(produced) ? produced : ''} onChange={(e) => setProduced(e.target.valueAsNumber)}/>}
        </Field>
      </Modal>

      <ConfirmDialog open={dialog === 'cancel'} title="Cancel production order" confirmLabel="Cancel order" tone="danger" reasonLabel="Reason" message="Open reservations are released back to available stock. Materials already issued are NOT restored automatically - post a stock adjustment if they are returned." loading={action.isPending} onClose={() => setDialog(null)} onConfirm={(reason) => run({ type: 'cancel', reason: reason ?? '' })}/>
    </>);
}
export default function ProductionOrderDetailsPage() {
    const { id = '' } = useParams();
    const order = useProductionOrder(id);
    return <QueryBoundary query={order}>{(data) => <ExecutionScreen order={data}/>}</QueryBoundary>;
}
