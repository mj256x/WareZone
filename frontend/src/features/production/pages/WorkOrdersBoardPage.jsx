import { Link } from 'react-router';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingState, ErrorState } from '@/components/common/QueryState';
import { Can } from '@/components/common/Can';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatQuantity } from '@/utils/format';
import { useWorkOrderAction, useWorkOrders } from '../hooks';
const COLUMNS = [
    { status: 'PENDING', title: 'To do' },
    { status: 'IN_PROGRESS', title: 'In progress' },
    { status: 'COMPLETED', title: 'Done' },
];
function WorkOrderCard({ wo }) {
    const action = useWorkOrderAction();
    const running = wo.productionOrderStatus === 'IN_PROGRESS';
    const run = (kind) => action.mutate({ id: wo.id, action: kind }, {
        onSuccess: () => toast.success(`${wo.workOrderNumber} ${kind === 'start' ? 'started' : 'completed'}`),
        onError: (error) => toast.error(`Could not ${kind} ${wo.workOrderNumber}`, error.message),
    });
    return (<article className="board__card" aria-label={`${wo.workOrderNumber} ${wo.operationName}`}>
      <div className="row row--between">
        <strong>{wo.sequence}. {wo.operationName}</strong>
        <span className="mono subtle">{wo.workOrderNumber}</span>
      </div>
      <div className="subtle">
        <Link to={`/production-orders/${wo.productionOrderId}`}>{wo.productionOrderNumber}</Link> · {wo.productName}
      </div>
      <div className="row">
        <Badge>{formatQuantity(wo.plannedQuantity)} {wo.uomCode}</Badge>
        {wo.workCenter ? <Badge tone="info">{wo.workCenter}</Badge> : null}
        {!running && wo.status !== 'COMPLETED' ? <Badge tone="warning">Order {wo.productionOrderStatus.replace('_', ' ').toLowerCase()}</Badge> : null}
      </div>
      {wo.completedAt ? <div className="subtle">Done {formatDateTime(wo.completedAt)} by {wo.completedByName}</div> : wo.startedAt ? <div className="subtle">Started {formatDateTime(wo.startedAt)}</div> : null}
      <Can permission="work-orders:execute">
        {wo.status === 'PENDING' ? <Button size="sm" disabled={!running} loading={action.isPending} onClick={() => run('start')}>Start</Button> : null}
        {wo.status === 'IN_PROGRESS' ? <Button size="sm" variant="primary" loading={action.isPending} onClick={() => run('complete')}>Complete</Button> : null}
      </Can>
    </article>);
}
export default function WorkOrdersBoardPage() {
    const workOrders = useWorkOrders({ activeOnly: true, pageSize: 200 });
    return (<>
      <PageHeader title="Work orders" subtitle="Shop-floor operations of active production orders. Operations run in sequence."/>
      {workOrders.isPending ? <LoadingState /> : workOrders.isError ? <ErrorState error={workOrders.error} onRetry={() => void workOrders.refetch()}/> : (<div className="board">
          {COLUMNS.map((column) => {
                const items = workOrders.data.items.filter((wo) => wo.status === column.status);
                return (<section key={column.status} className="board__column" aria-label={column.title}>
                <div className="board__column-header"><span>{column.title}</span><Badge>{items.length}</Badge></div>
                {items.length === 0 ? <div className="subtle" style={{ padding: 8 }}>Nothing here</div> : items.map((wo) => <WorkOrderCard key={wo.id} wo={wo}/>)}
              </section>);
            })}
        </div>)}
    </>);
}
