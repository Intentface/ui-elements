import * as React from 'react'
import { cn } from '@/lib/utils'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange?: (page: number) => void
  className?: string
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  const pages = React.useMemo(() => {
    const arr: (number | '...')[] = []
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - 1 && i <= page + 1)) {
        arr.push(i)
      } else if (arr[arr.length - 1] !== '...') {
        arr.push('...')
      }
    }
    return arr
  }, [page, totalPages])

  return (
    <nav aria-label="pagination" className={cn('td-pagination', className)}>
      <button
        disabled={page <= 1}
        onClick={() => onPageChange?.(page - 1)}
        className="td-pagination-btn"
      >
        Prev
      </button>
      {pages.map((p, i) =>
        p === '...' ? (
          <span key={`e${i}`} className="td-pagination-ellipsis">
            ...
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange?.(p)}
            className={cn(
              'td-pagination-btn',
              p === page && 'td-pagination-btn-active',
            )}
          >
            {p}
          </button>
        ),
      )}
      <button
        disabled={page >= totalPages}
        onClick={() => onPageChange?.(page + 1)}
        className="td-pagination-btn"
      >
        Next
      </button>
    </nav>
  )
}
