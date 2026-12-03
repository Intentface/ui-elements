import { cn } from '@/lib/utils'

interface MediaImageProps {
  src: string
  alt?: string
  caption?: string
  className?: string
}

/**
 * Themed image with radius, shadow, and optional caption.
 * Inherits corner radius and shadow from theme CSS variables.
 */
export function MediaImage({
  src,
  alt = '',
  caption,
  className,
}: MediaImageProps) {
  return (
    <figure className={cn('m-0', className)}>
      <img
        src={src}
        alt={alt}
        className="w-full h-auto rounded-[var(--td-img-corner,0)] shadow-[var(--td-img-shadow,none)]"
      />
      {caption && (
        <figcaption className="text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-muted,#a1a1aa)] mt-2 text-center">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}
