import { Button } from '@/components/ui/Button';
export function Pagination({ meta, onPageChange }) {
    if (!meta || meta.total === 0)
        return null;
    const from = (meta.page - 1) * meta.pageSize + 1;
    const to = Math.min(meta.page * meta.pageSize, meta.total);
    return (<nav className="pagination" aria-label="Pagination">
      <span>
        {from}-{to} of {meta.total}
      </span>
      <div className="row">
        <Button size="sm" disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)}>
          Previous
        </Button>
        <span>
          Page {meta.page} / {Math.max(meta.totalPages, 1)}
        </span>
        <Button size="sm" disabled={meta.page >= meta.totalPages} onClick={() => onPageChange(meta.page + 1)}>
          Next
        </Button>
      </div>
    </nav>);
}
