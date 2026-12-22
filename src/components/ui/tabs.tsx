import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export interface TabItem {
  id: string
  label: string
  icon?: ReactNode
  count?: number
}

export function Tabs({ tabs, value, onValueChange, className, size = 'md' }: { tabs: TabItem[]; value: string; onValueChange: (id: string) => void; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div role="tablist" className={cn('no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-line bg-surface-2 p-1', className)}>
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(tab.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-lg font-semibold transition-all duration-150',
              size === 'sm' ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-[12px]',
              active ? 'bg-surface text-ink shadow-[0_1px_0_rgba(255,255,255,0.03)_inset,0_6px_14px_-10px_rgba(0,0,0,0.5)] ring-1 ring-line' : 'text-ink-2 hover:bg-surface-3/70 hover:text-ink',
            )}
          >
            {tab.icon}
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className={cn('rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-bold leading-none', active ? 'bg-gold-soft text-gold' : 'bg-surface-3 text-ink-3')}>{tab.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function SegmentedControl<T extends string>({ options, value, onChange, className, size = 'md' }: { options: Array<{ value: T; label: string; icon?: ReactNode }>; value: T; onChange: (value: T) => void; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cn('inline-flex items-center rounded-lg border border-line bg-surface-2 p-0.5', className)} role="group">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md font-semibold transition-colors',
            size === 'sm' ? 'h-6 px-2 text-[10.5px]' : 'h-7 px-2.5 text-[11.5px]',
            option.value === value ? 'bg-surface text-ink shadow-sm ring-1 ring-line' : 'text-ink-3 hover:text-ink',
          )}
        >
          {option.icon}{option.label}
        </button>
      ))}
    </div>
  )
}

export function DetailGrid({ items, columns = 2, className }: { items: Array<{ label: string; value: ReactNode; wide?: boolean }>; columns?: 2 | 3 | 4; className?: string }) {
  return (
    <dl className={cn('grid gap-x-5 gap-y-3.5', columns === 2 ? 'sm:grid-cols-2' : columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4', className)}>
      {items.map((item) => (
        <div key={item.label} className={cn('min-w-0', item.wide && 'sm:col-span-2')}>
          <dt className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-ink-3">{item.label}</dt>
          <dd className="mt-1 break-words text-[12.5px] font-medium leading-relaxed text-ink">{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StatPill({ label, value, tone = 'neutral' }: { label: string; value: ReactNode; tone?: 'neutral' | 'gold' | 'success' | 'warning' | 'critical' | 'info' }) {
  const tones = {
    neutral: 'border-line bg-surface-2 text-ink',
    gold: 'border-gold-bright/25 bg-gold-soft text-gold',
    success: 'border-success/25 bg-success-soft text-success',
    warning: 'border-warning/25 bg-warning-soft text-warning',
    critical: 'border-critical/25 bg-critical-soft text-critical',
    info: 'border-info/25 bg-info-soft text-info',
  }
  return (
    <div className={cn('rounded-xl border px-3 py-2', tones[tone])}>
      <div className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] opacity-75">{label}</div>
      <div className="mt-0.5 font-display text-base font-semibold leading-none tracking-tight">{value}</div>
    </div>
  )
}
