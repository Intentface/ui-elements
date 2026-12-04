import * as React from 'react'
import { cn } from '@/lib/utils'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange?: (page: number) => void
  /** What is paged, where a page holds more than one pager: "Deals pages". */
  'aria-label'?: string
  className?: string
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  'aria-label': ariaLabel = 'Pagination',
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
    <nav aria-label={ariaLabel} className={cn('td-pagination', className)}>
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPageChange?.(page - 1)}
        className="td-pagination-btn"
      >
        Prev
      </button>
      {pages.map((p, i) =>
        p === '...' ? (
          <span
            key={`e${i}`}
            aria-hidden="true"
            className="td-pagination-ellipsis"
          >
            ...
          </span>
        ) : (
          <button
            key={p}
            type="button"
            // A bare "3" says nothing out of its row; the current page is
            // marked for a screen reader as the fill marks it for the eye.
            aria-label={`Page ${p}`}
            aria-current={p === page ? 'page' : undefined}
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
        type="button"
        aria-label="Next page"
        disabled={page >= totalPages}
        onClick={() => onPageChange?.(page + 1)}
        className="td-pagination-btn"
      >
        Next
      </button>
    </nav>
  )
}
