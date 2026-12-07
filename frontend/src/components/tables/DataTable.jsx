import { LoadingState, EmptyState, ErrorState } from '@/components/common/QueryState';
/** Reusable table with loading / error / empty states and server-side sorting. */
export function DataTable({ columns, rows, rowKey, loading, error, onRetry, emptyTitle = 'No records found', emptyDescription, sortBy, sortOrder, onSort, rowClassName, footer, caption, }) {
    if (loading && !rows)
        return <LoadingState />;
    if (error)
        return <ErrorState error={error} onRetry={onRetry}/>;
    if (!rows || rows.length === 0)
        return <EmptyState title={emptyTitle} description={emptyDescription}/>;
    return (<div className="table-wrap">
      <table className="table">
        {caption ? <caption className="visually-hidden">{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => {
            const active = column.sortKey && column.sortKey === sortBy;
            return (<th key={column.key} className={column.numeric ? 'num' : undefined} style={column.width ? { width: column.width } : undefined} aria-sort={active ? (sortOrder === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {column.sortKey && onSort ? (<button type="button" className="table__sort" onClick={() => onSort(column.sortKey ?? column.key)}>
                      {column.header}
                      <span aria-hidden="true">{active ? (sortOrder === 'asc' ? '▲' : '▼') : '↕'}</span>
                    </button>) : (column.header)}
                </th>);
        })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (<tr key={rowKey(row)} className={rowClassName?.(row)}>
              {columns.map((column) => (<td key={column.key} className={column.numeric ? 'num' : undefined}>
                  {column.render(row)}
                </td>))}
            </tr>))}
        </tbody>
        {footer ? <tfoot>{footer}</tfoot> : null}
      </table>
    </div>);
}
