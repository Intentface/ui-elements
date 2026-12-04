import * as React from 'react'
import { cn } from '@/lib/utils'
import { scrollRegion } from './scroll-region'

const tableScroll = scrollRegion('Table, scrolls sideways')

interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  // no extra props
}

export function Table({ className, ...props }: TableProps) {
  return (
    <div className="td-table-inner" ref={tableScroll}>
      <table className={cn(className)} {...props} />
    </div>
  )
}

export function TableHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn(className)} {...props} />
}

export function TableBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn(className)} {...props} />
}

export function TableRow({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn(className)} {...props} />
}

export function TableHead({
  className,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn(className)} {...props} />
}

export function TableCell({
  className,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn(className)} {...props} />
}
