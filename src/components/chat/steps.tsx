import { Steps as StepsPrimitive, type StepStatus } from '@intentface/ui/steps'
import { Children, type ComponentProps, type ComponentType, type ReactNode } from 'react'
import { CaretDown, Check, Circle, Warning } from '@/components/icons'
import { cn } from '@/lib/utils'

export type { StepStatus }

/**
 * What the model did before it answered, as a disclosure that nests: a
 * header over a timeline of thoughts and tool calls, each of which may open
 * to its own detail. Behaviour (open state, nesting, status attributes) is
 * the headless primitive's; this is its look.
 */
const StepsRoot = ({ className, ...props }: ComponentProps<typeof StepsPrimitive.Root>) => (
  <StepsPrimitive.Root className={cn('td-chat-steps', className)} {...props} />
)

const StepsItem = (props: ComponentProps<typeof StepsPrimitive.Item>) => (
  <StepsPrimitive.Item {...props} />
)

const StepsTrigger = ({ className, ...props }: ComponentProps<typeof StepsPrimitive.Trigger>) => (
  <StepsPrimitive.Trigger className={cn('td-chat-steps-trigger', className)} {...props} />
)

const StepsPanel = ({ className, ...props }: ComponentProps<typeof StepsPrimitive.Panel>) => (
  <StepsPrimitive.Panel className={cn('td-chat-steps-panel', className)} {...props} />
)

type IconComponent = ComponentType<{ size?: number | string }>

/**
 * A step's state in words, for a reader who cannot see its icon and colour.
 * A finished step says nothing: that is what a step in a list of them is.
 */
const STATUS_SAID: Record<string, string | undefined> = {
  active: ', in progress',
  pending: ', not started',
  error: ', failed',
}

const Said = ({ status }: { status: StepStatus }) =>
  STATUS_SAID[status] ? (
    <StepsPrimitive.Status>{STATUS_SAID[status]}</StepsPrimitive.Status>
  ) : null

const STATUS_ICONS: Record<StepStatus, IconComponent> = {
  complete: Check,
  active: Circle,
  pending: Circle,
  error: Warning,
}

/**
 * One row of the timeline. With children it opens to them, and its icon
 * turns into the caret on hover; without, it is a plain line.
 */
function StepsRow({
  label,
  status = 'complete',
  icon,
  children,
}: {
  label: ReactNode
  status?: StepStatus
  icon?: IconComponent
  children?: ReactNode
}) {
  const Icon = icon ?? STATUS_ICONS[status]
  if (Children.toArray(children).length === 0) {
    return (
      <StepsPrimitive.Item status={status}>
        <div className="td-chat-step-row">
          <StepsPrimitive.Icon className="td-chat-step-icon">
            <Icon size={14} />
          </StepsPrimitive.Icon>
          <span>
            {label}
            <Said status={status} />
          </span>
        </div>
      </StepsPrimitive.Item>
    )
  }
  return (
    <StepsPrimitive.Item status={status}>
      <StepsTrigger>
        <StepsPrimitive.Icon className="td-chat-step-icon">
          <Icon size={14} />
          <CaretDown size={14} data-caret="" />
        </StepsPrimitive.Icon>
        <span>
          {label}
          <Said status={status} />
        </span>
      </StepsTrigger>
      <StepsPrimitive.Panel className="td-chat-steps-panel" data-nested-panel="">
        <div className="td-chat-step-detail">{children}</div>
      </StepsPrimitive.Panel>
    </StepsPrimitive.Item>
  )
}

export const Steps = Object.assign(StepsRoot, {
  Item: StepsItem,
  Trigger: StepsTrigger,
  Panel: StepsPanel,
  Row: StepsRow,
  Icon: StepsPrimitive.Icon,
  Label: StepsPrimitive.Label,
})
