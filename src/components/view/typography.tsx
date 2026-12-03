import * as React from 'react'
import { cn } from '@/lib/utils'

type TypographyVariant =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'subtitle'
  | 'body'
  | 'secondary'
  | 'muted'
  | 'small'
  | 'caption'
  | 'overline'

interface TypographyProps {
  variant?: TypographyVariant
  as?: React.ElementType
  children: React.ReactNode
  className?: string
}

const defaultElements: Record<TypographyVariant, React.ElementType> = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  subtitle: 'p',
  body: 'p',
  secondary: 'p',
  muted: 'p',
  small: 'p',
  caption: 'span',
  overline: 'span',
}

const headingVariants = new Set<TypographyVariant>([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
])

const variantStyles: Record<TypographyVariant, string> = {
  h1: 'text-[length:var(--td-h1,1.953rem)] tracking-[-0.03em] leading-tight',
  h2: 'text-[length:var(--td-h2,1.563rem)] tracking-[-0.02em] leading-tight',
  h3: 'text-[length:var(--td-h3,1.25rem)] tracking-[-0.01em] leading-tight',
  h4: 'text-[length:var(--td-h3,1.25rem)] tracking-[-0.01em] leading-tight',
  h5: 'text-[length:var(--td-body,1rem)] tracking-[-0.01em] leading-tight',
  h6: 'text-[length:var(--td-body,1rem)] tracking-normal leading-tight',
  subtitle:
    'text-[length:var(--td-h3,1.25rem)] text-[color:var(--td-text-secondary,#3f3f46)] leading-snug',
  body: 'text-[length:var(--td-body,1rem)] text-[color:var(--td-text,#18181b)] font-[number:var(--td-body-weight,400)] leading-relaxed',
  secondary:
    'text-[length:var(--td-body,1rem)] text-[color:var(--td-text-secondary,#3f3f46)] font-[number:var(--td-body-weight,400)] leading-relaxed',
  muted:
    'text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-muted,#a1a1aa)] leading-relaxed',
  small:
    'text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-secondary,#3f3f46)] leading-relaxed',
  caption:
    'text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-muted,#a1a1aa)]',
  overline:
    'text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-muted,#a1a1aa)] uppercase tracking-[0.08em]',
}

export function Typography({
  variant = 'body',
  as,
  children,
  className,
}: TypographyProps) {
  const Tag = as ?? defaultElements[variant]
  const isHeading = headingVariants.has(variant)

  return (
    <Tag
      className={cn(
        'm-0',
        isHeading
          ? 'font-[family-name:var(--td-heading-font)] font-[number:var(--td-heading-weight,600)] text-[color:var(--td-text,#18181b)]'
          : 'font-[family-name:var(--td-body-font)]',
        variantStyles[variant],
        className,
      )}
    >
      {children}
    </Tag>
  )
}

// Backward-compatible wrappers
export function Heading({
  level = 2,
  children,
  className,
}: {
  level?: 1 | 2 | 3
  children: React.ReactNode
  className?: string
}) {
  return (
    <Typography
      variant={`h${level}` as TypographyVariant}
      className={className}
    >
      {children}
    </Typography>
  )
}

export function Text({
  variant = 'body',
  as,
  children,
  className,
}: {
  variant?: 'body' | 'secondary' | 'muted' | 'small'
  as?: 'p' | 'span' | 'div'
  children: React.ReactNode
  className?: string
}) {
  return (
    <Typography variant={variant} as={as} className={className}>
      {children}
    </Typography>
  )
}
