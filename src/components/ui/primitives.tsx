import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { cn, type Tone } from '../../lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[0.7rem] font-semibold transition-all duration-150 select-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
  {
    variants: {
      variant: {
        primary: 'bg-gold-bright text-[#13213A] shadow-[0_8px_20px_-10px_rgba(47,101,157,.5)] hover:brightness-[1.06]',
        secondary: 'border border-line bg-surface-2 text-ink hover:border-ink-3/50 hover:bg-surface-3',
        ghost: 'text-ink-2 hover:bg-surface-3 hover:text-ink',
        outline: 'border border-line bg-transparent text-ink hover:border-gold-bright/50 hover:bg-gold-soft',
        danger: 'bg-critical text-white hover:brightness-110',
        success: 'bg-success text-white hover:brightness-110',
        dark: 'bg-[#0B111C] text-[#F7F9FC] border border-white/10 hover:border-gold-bright/40',
      },
      size: {
        xs: 'h-7 px-2.5 text-[11px] rounded-lg',
        sm: 'h-8 px-3 text-xs rounded-[0.6rem]',
        md: 'h-10 px-4 text-[13px]',
        lg: 'h-11 px-5 text-sm',
        icon: 'size-9 p-0',
        'icon-sm': 'size-8 p-0 rounded-lg',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean
  icon?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ className, variant, size, loading, icon, children, disabled, type = 'button', ...props }, ref) {
  return (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {loading ? <Loader2 size={15} className="animate-spin" /> : icon}
      {children}
    </button>
  )
})

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }>(function IconButton({ className, label, active, children, type = 'button', ...props }, ref) {
  return (
    <button ref={ref} type={type} aria-label={label} title={label} className={cn('inline-grid size-9 shrink-0 place-items-center rounded-[0.7rem] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink disabled:pointer-events-none disabled:opacity-40', active && 'bg-gold-soft text-gold', className)} {...props}>
      {children}
    </button>
  )
})

const badgeVariants: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-ink-2 border-line',
  gold: 'bg-gold-soft text-gold border-gold-bright/30',
  success: 'bg-success-soft text-success border-success/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  critical: 'bg-critical-soft text-critical border-critical/25',
  info: 'bg-info-soft text-info border-info/25',
  violet: 'bg-violet-soft text-violet border-violet/25',
}

export function Badge({ tone = 'neutral', children, className, dot = false, icon }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10.5px] font-bold leading-4 tracking-[0.01em]', badgeVariants[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {icon}
      {children}
    </span>
  )
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('surface', className)} {...props}>{children}</div>
}

export function SectionHeading({ eyebrow, title, description, actions, className }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-ink sm:text-xl">{title}</h2>
        {description && <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, actions, children }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="animate-fade-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 sm:min-w-[18rem] sm:flex-1">
          {eyebrow && <div className="eyebrow mb-1.5 flex items-center gap-2"><span className="h-px w-5 bg-gold-bright/70" />{eyebrow}</div>}
          <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-ink-2">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

export function Separator({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-line', className)} role="separator" />
}

export function ProgressBar({ value, tone = 'gold', className, label }: { value: number; tone?: Tone; className?: string; label?: string }) {
  const colors: Record<Tone, string> = { neutral: 'bg-ink-3', gold: 'bg-gold-bright', success: 'bg-success', warning: 'bg-warning', critical: 'bg-critical', info: 'bg-info', violet: 'bg-violet' }
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', colors[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-surface-3 px-1.5 font-mono text-[10px] font-semibold text-ink-2">{children}</kbd>
}
