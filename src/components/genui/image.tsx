import * as React from 'react'
import { ImageBroken } from '@/components/icons'
import { type ImageRatio, UPLOAD_REF } from '@shared/lib/genui/catalog'

/**
 * Turns an upload id into an address the browser can load, or null when it
 * cannot be shown. A view never carries a URL: the catalog accepts only
 * `upload:<id>` references, and the host decides where an id is read from.
 * That keeps a model from making the reader's browser fetch an arbitrary
 * address.
 */
export type ResolveUpload = (id: string) => string | null

const ResolveUploadContext = React.createContext<ResolveUpload>(() => null)

/** Supplies the upload resolver for every `Image` (and card picture) below. */
export function UploadResolverProvider({
  resolve,
  children,
}: {
  resolve: ResolveUpload
  children: React.ReactNode
}) {
  return (
    <ResolveUploadContext.Provider value={resolve}>
      {children}
    </ResolveUploadContext.Provider>
  )
}

/** Where an upload reference is read from; null for anything else. */
export function uploadSrc(src: string, resolve: ResolveUpload): string | null {
  if (!UPLOAD_REF.test(src)) return null
  return resolve(src.slice('upload:'.length))
}

/**
 * The picture itself, or its description in a quiet box where it cannot be
 * shown: when the host cannot resolve it, or when the file is gone. Shared by `Image` and
 * by a `Card`'s heading picture.
 */
export function UploadPicture({ src, alt }: { src: string; alt: string }) {
  const address = uploadSrc(src, React.useContext(ResolveUploadContext))
  // Remembered per address, so a picture that failed is tried again when the
  // view names another.
  const [failed, setFailed] = React.useState<string | null>(null)
  if (!address || failed === address) {
    return (
      <div className="td-image-missing" role="img" aria-label={alt}>
        <ImageBroken size={16} aria-hidden="true" />
        <span aria-hidden="true">{alt}</span>
      </div>
    )
  }
  return (
    <img
      src={address}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(address)}
    />
  )
}

interface ViewImageProps {
  src: string
  alt: string
  caption?: string
  ratio?: ImageRatio
}

/** A picture the host resolves, in its own shape or cropped to a frame. */
export function ViewImage({ src, alt, caption, ratio }: ViewImageProps) {
  return (
    <figure className="td-image" data-ratio={ratio}>
      <div className="td-image-frame">
        <UploadPicture src={src} alt={alt} />
      </div>
      {caption && (
        <figcaption className="td-image-caption">{caption}</figcaption>
      )}
    </figure>
  )
}
