import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { Check } from 'lucide-react'
import type { ComponentPropsWithoutRef, ElementRef, ReactNode } from 'react'
import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

export const Checkbox = forwardRef<ElementRef<typeof CheckboxPrimitive.Root>, ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>>(function Checkbox({ className, ...props }, ref) {
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      className={cn('peer grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-line bg-input text-[#101827] transition-colors data-[state=checked]:border-gold-bright data-[state=checked]:bg-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-50', className)}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check size={13} strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
})

export const Switch = forwardRef<ElementRef<typeof SwitchPrimitive.Root>, ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(function Switch({ className, ...props }, ref) {
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn('peer inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full border border-line bg-surface-3 p-[2px] transition-colors data-[state=checked]:border-gold-bright data-[state=checked]:bg-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-50', className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-[16px] rounded-full bg-ink-2 shadow-sm transition-transform data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-[#101827]" />
    </SwitchPrimitive.Root>
  )
})

export const TooltipProvider = TooltipPrimitive.Provider
export const TooltipRoot = TooltipPrimitive.Root
export const TooltipTrigger = TooltipPrimitive.Trigger

export function Tooltip({ content, children, side = 'bottom', align = 'center', delay }: { content: ReactNode; children: ReactNode; side?: 'top' | 'right' | 'bottom' | 'left'; align?: 'start' | 'center' | 'end'; delay?: number }) {
  if (!content) return <>{children}</>
  return (
    <TooltipPrimitive.Root delayDuration={delay ?? 320}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={8}
          className="z-[140] max-w-[260px] rounded-lg border border-line bg-surface-3 px-2.5 py-1.5 text-[11.5px] font-medium leading-snug text-ink shadow-pop data-[state=delayed-open]:animate-scale-in data-[state=instant-open]:animate-scale-in"
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-[var(--surface-3)]" width={10} height={5} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1 text-[11px] font-medium leading-snug text-critical" role="alert">{message}</p>
}
