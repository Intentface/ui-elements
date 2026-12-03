import ReactMarkdown from 'react-markdown'
import { cn } from '@/lib/utils'

interface QuoteBlockProps {
  quote: string
  attribution?: string
  className?: string
}

/**
 * Styled blockquote with optional attribution.
 * Uses theme heading font for the quote and secondary font for attribution.
 */
export function QuoteBlock({ quote, attribution, className }: QuoteBlockProps) {
  return (
    <div
      className={cn('td-quote-inner', className)}
      data-td-component="quote-block"
    >
      <blockquote className="td-quote-text">
        <ReactMarkdown>{quote}</ReactMarkdown>
      </blockquote>
      {attribution && (
        <p className="td-quote-attribution">
          <ReactMarkdown>{attribution}</ReactMarkdown>
        </p>
      )}
    </div>
  )
}
