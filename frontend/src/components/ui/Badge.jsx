import { humanize } from '@/utils/format';
import { translateVisibleText } from '@/i18n';
import { useUiStore } from '@/stores/uiStore';
export function Badge({ tone = 'neutral', children }) {
    return <span className={tone === 'neutral' ? 'badge' : `badge badge--${tone}`}>{children}</span>;
}
/** Colour coding for every business status in the system. */
const STATUS_TONES = {
    DRAFT: 'neutral',
    PLANNED: 'info',
    SUBMITTED: 'info',
    RELEASED: 'primary',
    IN_PROGRESS: 'warning',
    PARTIALLY_RECEIVED: 'warning',
    PENDING_QC: 'warning',
    PENDING: 'neutral',
    ACTIVE: 'success',
    APPROVED: 'success',
    RECEIVED: 'success',
    COMPLETED: 'success',
    FULFILLED: 'success',
    PASS: 'success',
    PARTIAL_PASS: 'warning',
    REWORK: 'warning',
    ARCHIVED: 'neutral',
    CANCELLED: 'danger',
    REJECTED: 'danger',
    FAIL: 'danger',
    SCRAP: 'danger',
    INACTIVE: 'danger',
    RAW_MATERIAL: 'info',
    FINISHED_GOOD: 'primary',
    PURCHASE_RECEIPT: 'success',
    PRODUCTION_RECEIPT: 'success',
    ADJUSTMENT_IN: 'info',
    PRODUCTION_ISSUE: 'warning',
    ADJUSTMENT_OUT: 'danger',
};
export function StatusBadge({ status }) {
    const locale = useUiStore((state) => state.locale);
    return <Badge tone={STATUS_TONES[status] ?? 'neutral'}>{translateVisibleText(humanize(status), locale)}</Badge>;
}
export function ActiveBadge({ active }) {
    return <Badge tone={active ? 'success' : 'danger'}>{active ? 'Active' : 'Inactive'}</Badge>;
}
