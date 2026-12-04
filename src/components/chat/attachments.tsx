import {
  type AttachmentErrorCode,
  type AttachmentItem,
  Attachments as AttachmentsPrimitive,
} from '@intentface/ui/attachments'
import type { ReactNode } from 'react'
import { File, Paperclip, X } from '@/components/icons'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/view'
import { cn } from '@/lib/utils'

export type { AttachmentErrorCode, AttachmentItem }
export {
  matchesAccept,
  revokeAllAttachmentUrls,
  revokeAttachmentUrl,
  toAttachmentItem,
} from '@intentface/ui/attachments'

export const isImageAttachment = (mediaType: string) => mediaType.startsWith('image/')
export const isPdfAttachment = (mediaType: string) => mediaType === 'application/pdf'

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** The name with its ending kept whole, so a long one still shows its type. */
function FileName({ name }: { name: string }) {
  const tail = name.length > 10 ? 7 : 0
  return (
    <span className="td-chat-file-name">
      <span>{tail ? name.slice(0, -tail) : name}</span>
      <span>{tail ? name.slice(-tail) : ''}</span>
    </span>
  )
}

type FileLike = Pick<AttachmentItem, 'url' | 'filename' | 'mediaType' | 'fileSize'>

/**
 * One attached file: a thumbnail for a picture (larger on hover), a glyph
 * for anything else, its name and size. Children sit in its corner (the
 * remove button, in the composer).
 */
function AttachmentsItem({
  item,
  children,
  className,
}: {
  item: FileLike
  children?: ReactNode
  className?: string
}) {
  const mediaType = item.mediaType ?? ''
  const filename = item.filename ?? 'Attachment'
  const Icon = isPdfAttachment(mediaType) ? File : Paperclip
  return (
    <div role="listitem" className={cn('td-chat-file', className)}>
      {isImageAttachment(mediaType) ? (
        <HoverCard>
          {/* A stop of its own, so the larger picture opens for a keyboard
              as it does for a pointer. */}
          <HoverCardTrigger>
            <span
              className="td-chat-file-thumb"
              tabIndex={0}
              role="img"
              aria-label={`Preview of ${filename}`}
            >
              <img src={item.url} alt="" />
            </span>
          </HoverCardTrigger>
          <HoverCardContent className="td-chat-file-preview">
            <img src={item.url} alt={filename} />
          </HoverCardContent>
        </HoverCard>
      ) : (
        <Icon size={13} aria-hidden="true" />
      )}
      <FileName name={filename} />
      {item.fileSize != null && (
        <span className="td-chat-file-size">{formatFileSize(item.fileSize)}</span>
      )}
      {children}
    </div>
  )
}

const AttachmentsRemove = ({ onRemove, filename }: { onRemove: () => void; filename?: string }) => (
  <button
    type="button"
    className="td-chat-file-remove"
    aria-label={filename ? `Remove ${filename}` : 'Remove attachment'}
    onClick={onRemove}
  >
    <X size={10} weight="bold" aria-hidden="true" />
  </button>
)

const AttachmentsDropzone = ({
  visible = false,
  children = 'Drop files here',
}: {
  visible?: boolean
  children?: ReactNode
}) => (visible ? <div className="td-chat-dropzone">{children}</div> : null)

const ERROR_COPY: Record<AttachmentErrorCode, string> = {
  accept: 'No files match the accepted types.',
  max_file_size: 'All files exceed the maximum size.',
  max_files: 'Too many files. Some were not added.',
}

const AttachmentsError = ({ code }: { code?: AttachmentErrorCode | null }) =>
  code ? (
    <span role="alert" className="td-chat-file-error">
      {ERROR_COPY[code]}
    </span>
  ) : null

/** A row of files, on a sent message or anywhere else. */
const AttachmentsRoot = ({ children, className }: { children: ReactNode; className?: string }) => (
  <AttachmentsPrimitive.Root
    role="list"
    aria-label="Attachments"
    className={cn('td-chat-files', className)}
  >
    {children}
  </AttachmentsPrimitive.Root>
)

export const Attachments = Object.assign(AttachmentsRoot, {
  Item: AttachmentsItem,
  Remove: AttachmentsRemove,
  Dropzone: AttachmentsDropzone,
  Error: AttachmentsError,
})
