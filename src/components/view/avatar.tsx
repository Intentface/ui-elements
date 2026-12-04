import * as React from 'react'
import { cn } from '@/lib/utils'

type AvatarSize = 'sm' | 'default' | 'lg'

interface AvatarProps {
  src?: string
  alt?: string
  fallback?: string
  size?: AvatarSize
  className?: string
}

const sizeStyles: Record<AvatarSize, string> = {
  sm: 'size-8 text-xs',
  default: 'size-10 text-sm',
  lg: 'size-14 text-base',
}

export function Avatar({
  src,
  alt = '',
  fallback,
  size = 'default',
  className,
}: AvatarProps) {
  const [imgError, setImgError] = React.useState(false)
  const showFallback = !src || imgError
  const initials = fallback ?? alt.slice(0, 2).toUpperCase()

  return (
    <div
      className={cn('td-avatar', sizeStyles[size], className)}
      data-td-component="avatar"
      // Initials stand in for the picture, so they carry its name: "AL" read
      // out letter by letter names nobody. With no `alt` it is decoration.
      {...(showFallback
        ? alt
          ? { role: 'img', 'aria-label': alt }
          : { 'aria-hidden': true }
        : {})}
    >
      {showFallback ? (
        <span className="td-avatar-fallback" aria-hidden="true">
          {initials}
        </span>
      ) : (
        <img
          src={src}
          alt={alt}
          className="td-avatar-image"
          onError={() => setImgError(true)}
        />
      )}
    </div>
  )
}
