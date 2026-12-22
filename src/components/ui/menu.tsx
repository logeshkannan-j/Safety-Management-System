import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'
import type { ComponentPropsWithoutRef, ElementRef } from 'react'
import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

export const DropdownMenu = DropdownMenuPrimitive.Root
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger

export const DropdownMenuContent = forwardRef<ElementRef<typeof DropdownMenuPrimitive.Content>, ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>>(function DropdownMenuContent(
  { className, sideOffset = 7, align = 'end', ...props }, ref,
) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        className={cn('z-[120] min-w-[210px] overflow-hidden rounded-xl border border-line bg-surface p-1.5 text-ink shadow-pop data-[state=open]:animate-scale-in', className)}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
})

export const DropdownMenuItem = forwardRef<ElementRef<typeof DropdownMenuPrimitive.Item>, ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> & { inset?: boolean }>(function DropdownMenuItem(
  { className, inset, ...props }, ref,
) {
  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      className={cn('relative flex min-h-8 cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-ink-2 outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-surface-3 data-[highlighted]:text-ink', inset && 'pl-8', className)}
      {...props}
    />
  )
})

export const DropdownMenuLabel = forwardRef<ElementRef<typeof DropdownMenuPrimitive.Label>, ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label>>(function DropdownMenuLabel({ className, ...props }, ref) {
  return <DropdownMenuPrimitive.Label ref={ref} className={cn('px-2.5 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-3', className)} {...props} />
})

export const DropdownMenuSeparator = forwardRef<ElementRef<typeof DropdownMenuPrimitive.Separator>, ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>>(function DropdownMenuSeparator({ className, ...props }, ref) {
  return <DropdownMenuPrimitive.Separator ref={ref} className={cn('my-1 h-px bg-line-soft', className)} {...props} />
})

export const DropdownMenuCheckboxItem = forwardRef<ElementRef<typeof DropdownMenuPrimitive.CheckboxItem>, ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>>(function DropdownMenuCheckboxItem({ className, children, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      ref={ref}
      className={cn('relative flex min-h-8 cursor-pointer select-none items-center gap-2 rounded-lg py-1.5 pl-7 pr-2.5 text-[12.5px] font-medium text-ink-2 outline-none transition-colors data-[highlighted]:bg-surface-3 data-[highlighted]:text-ink', className)}
      {...props}
    >
      <span className="absolute left-2.5 grid size-3.5 place-items-center rounded border border-line bg-surface-2 data-[state=checked]:border-gold-bright data-[state=checked]:bg-gold-bright data-[state=checked]:text-[#101827]">
        <DropdownMenuPrimitive.ItemIndicator>
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  )
})
