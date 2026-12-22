import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn, type Tone } from '../../lib/utils'
import { Skeleton } from './states'

const iconTones: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-ink-2 border-line',
  gold: 'bg-gold-soft text-gold border-gold-bright/25',
  success: 'bg-success-soft text-success border-success/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  critical: 'bg-critical-soft text-critical border-critical/25',
  info: 'bg-info-soft text-info border-info/25',
  violet: 'bg-violet-soft text-violet border-violet/25',
}

const sparkTones: Record<Tone, string> = {
  neutral: 'var(--chart-slate)', gold: 'var(--chart-gold)', success: 'var(--chart-green)', warning: 'var(--chart-orange)',
  critical: 'var(--chart-red)', info: 'var(--chart-blue)', violet: 'var(--chart-violet)',
}

function useCountUp(target: number, duration = 750) {
  const [display, setDisplay] = useState(target)
  const previous = useRef(target)
  const frame = useRef<number>(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setDisplay(target); previous.current = target; return }
    const startValue = previous.current
    const diff = target - startValue
    if (diff === 0) return
    const startedAt = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(startValue + diff * eased)
      if (progress < 1) frame.current = requestAnimationFrame(tick)
      else previous.current = target
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [target, duration])
  return display
}

export interface KpiCardProps {
  label: string
  value: number | string
  suffix?: string
  prefix?: string
  decimals?: number
  icon: ReactNode
  tone?: Tone
  hint?: ReactNode
  trend?: { value: number; label?: string; goodWhenDown?: boolean }
  sparkline?: number[]
  progress?: number
  progressTone?: Tone
  loading?: boolean
  className?: string
}

export function KpiCard({ label, value, suffix, prefix, decimals = 0, icon, tone = 'gold', hint, trend, sparkline, progress, progressTone, loading, className }: KpiCardProps) {
  const numeric = typeof value === 'number'
  const animated = useCountUp(numeric ? (value as number) : 0)
  const shown = numeric ? animated.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : value
  const trendDirection = trend ? (trend.value > 0 ? 'up' : trend.value < 0 ? 'down' : 'flat') : null
  const good = trend ? (trend.goodWhenDown ? trend.value <= 0 : trend.value >= 0) : true
  const TrendIcon = trendDirection === 'up' ? ArrowUpRight : trendDirection === 'down' ? ArrowDownRight : Minus
  const progressColors: Record<Tone, string> = { neutral: 'bg-ink-2', gold: 'bg-gold-bright', success: 'bg-success', warning: 'bg-warning', critical: 'bg-critical', info: 'bg-info', violet: 'bg-violet' }

  if (loading) {
    return (
      <div className={cn('surface p-4', className)}>
        <div className="flex items-start justify-between gap-2"><Skeleton className="h-3 w-24" /><Skeleton className="size-8 rounded-lg" /></div>
        <Skeleton className="mt-4 h-8 w-20" />
        <Skeleton className="mt-2 h-2.5 w-32" />
      </div>
    )
  }

  const sparkPath = (() => {
    if (!sparkline?.length) return ''
    const min = Math.min(...sparkline)
    const max = Math.max(...sparkline)
    const range = max - min || 1
    return sparkline.map((point, index) => `${index === 0 ? 'M' : 'L'}${(index / (sparkline.length - 1)) * 76 + 2},${24 - ((point - min) / range) * 20}`).join(' ')
  })()

  return (
    <div className={cn('group surface relative overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-ink-3/35', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[11.5px] font-semibold tracking-[0.01em] text-ink-2">{label}</div>
          <div className="mt-2 flex items-baseline gap-1 font-display text-[27px] font-semibold leading-none tracking-[-0.035em] text-ink">
            {prefix && <span className="text-base font-medium text-ink-2">{prefix}</span>}
            <span>{shown}</span>
            {suffix && <span className="ml-0.5 text-sm font-medium text-ink-2">{suffix}</span>}
          </div>
        </div>
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl border', iconTones[tone])}>{icon}</span>
      </div>
      {(hint || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
          {trend ? (
            <span className={cn('inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-bold', good ? 'bg-success-soft text-success' : 'bg-critical-soft text-critical')}>
              <TrendIcon size={12} />{trend.value > 0 ? '+' : ''}{trend.value}{trend.label ? ` ${trend.label}` : ''}
            </span>
          ) : <span />}
          {hint && <span className="truncate text-ink-3">{hint}</span>}
        </div>
      )}
      {sparkPath && (
        <svg viewBox="0 0 80 28" className="mt-3 h-6 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
          <path d={sparkPath} fill="none" stroke={sparkTones[tone]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
        </svg>
      )}
      {typeof progress === 'number' && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
          <div className={cn('h-full rounded-full transition-[width] duration-700', progressColors[progressTone ?? tone])} style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>
      )}
    </div>
  )
}
