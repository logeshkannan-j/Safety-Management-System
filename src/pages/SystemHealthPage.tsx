import { useQuery } from '@tanstack/react-query'
import {
  Activity, CheckCircle2, Clock3, Cpu, Database, HardDrive, RefreshCw, Server, ShieldCheck, Sparkles, Users,
} from 'lucide-react'
import { useApp } from '../lib/app-context'
import { getSystem } from '../lib/api'
import { formatDateTime, formatRelative, humanizeAction, roleLabel } from '../lib/utils'
import { Badge, Button, PageHeader, ProgressBar } from '../components/ui/primitives'
import { ErrorState, Skeleton } from '../components/ui/states'

function formatUptime(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m ${String(secs).padStart(2, '0')}s`
  return `${minutes}m ${String(secs).padStart(2, '0')}s`
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function SystemHealthPage() {
  const { projectId } = useApp()
  const systemQuery = useQuery({ queryKey: ['system', projectId], queryFn: ({ signal }) => getSystem(signal), refetchInterval: 20000 })
  const data = systemQuery.data

  if (systemQuery.isLoading && !data) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration · System Health" title="System Health" description="Live status of the local SENTRAVA API, SQLite datastore and services." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[...Array(4)].map((_, index) => <div key={index} className="surface p-4"><Skeleton className="h-3 w-24" /><Skeleton className="mt-3 h-7 w-20" /><Skeleton className="mt-2 h-2.5 w-32" /></div>)}</div>
        <div className="grid gap-4 lg:grid-cols-2"><div className="surface h-72 p-5"><Skeleton className="h-4 w-40" /><div className="mt-4 space-y-3">{[...Array(4)].map((_, index) => <Skeleton key={index} className="h-12 rounded-xl" />)}</div></div><div className="surface h-72 p-5"><Skeleton className="h-4 w-40" /><div className="mt-4 space-y-3">{[...Array(4)].map((_, index) => <Skeleton key={index} className="h-12 rounded-xl" />)}</div></div></div>
      </div>
    )
  }
  if (systemQuery.isError || !data) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration · System Health" title="System Health" description="Live status of the local SENTRAVA API, SQLite datastore and services." />
        <ErrorState message={(systemQuery.error as Error)?.message ?? 'System health could not be loaded.'} onRetry={() => { void systemQuery.refetch() }} />
      </div>
    )
  }

  const operational = data.status === 'operational' && data.checks.every((check) => check.status === 'operational')
  const statCards = [
    { label: 'Projects', value: data.stats.projects, icon: Server, hint: 'Stored in local datastore' },
    { label: 'Records', value: data.stats.records, icon: Database, hint: 'Across all registers' },
    { label: 'Workflow events', value: data.stats.workflowEvents, icon: ShieldCheck, hint: 'Immutable audit trail' },
    { label: 'Gate events', value: data.stats.gateEvents, icon: Activity, hint: 'Entries, exits & denials' },
    { label: 'AI conversations', value: data.stats.conversations, icon: Sparkles, hint: 'Stored Biggie conversations' },
    { label: 'Notifications', value: data.stats.notifications, icon: CheckCircle2, hint: 'Generated from live records' },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · System Health"
        title="System Health"
        description="Live status of the local SENTRAVA API, embedded SQLite datastore, workflow engine and assistant services. This view refreshes automatically every 20 seconds."
        actions={
          <Button variant="secondary" size="sm" icon={<RefreshCw size={13} className={systemQuery.isFetching ? 'animate-spin' : undefined} />} onClick={() => { void systemQuery.refetch() }} disabled={systemQuery.isFetching}>Refresh now</Button>
        }
      />

      {/* Hero status */}
      <section className="relative overflow-hidden rounded-[1.35rem] border border-line bg-[linear-gradient(118deg,rgba(141,185,240,.34)_0%,rgba(233,232,248,.92)_48%,rgba(245,182,158,.30)_100%)] p-5 text-ink shadow-[var(--shadow-card)] sm:p-6">
        <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-50" />
        <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full" style={{ background: `radial-gradient(circle, ${operational ? 'rgba(141,185,240,.42)' : 'rgba(178,58,58,.24)'}, transparent 64%)` }} />
        <div className="relative flex flex-wrap items-start gap-4">
          <span className={`grid size-14 shrink-0 place-items-center rounded-2xl border ${operational ? 'border-success/30 bg-success-soft text-success' : 'border-critical/30 bg-critical-soft text-critical'}`}>
            {operational ? <CheckCircle2 size={26} /> : <Activity size={26} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${operational ? 'text-success' : 'text-critical'}`}>{operational ? 'All systems operational' : 'Degraded service detected'}</div>
            <h2 className="mt-1 font-display text-[22px] font-semibold tracking-tight text-ink sm:text-[26px]">SENTRAVA local workspace · v{data.version}</h2>
            <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-ink-2">
              Single-node local deployment on {data.platform} with {data.database.engine}. Dataset mode <span className="font-mono font-bold text-gold">{data.dataset}</span> · started {formatDateTime(data.startedAt)} · {formatRelative(data.startedAt)}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Node {data.node}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Uptime {formatUptime(data.uptimeSeconds)}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Actor {data.actorId} · {roleLabel(data.role)}</span>
              <span className="rounded-lg border border-gold-bright/35 bg-gold-soft px-2.5 py-1 text-[10.5px] font-bold text-gold backdrop-blur">Biggie · {data.ai?.configured ? `DeepSeek ${data.ai.model}` : 'Local engine'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Service checks + resources */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <div className="eyebrow">Service checks</div>
              <h2 className="mt-0.5 font-display text-[15px] font-semibold tracking-tight text-ink">Runtime components</h2>
            </div>
            <Badge tone={operational ? 'success' : 'warning'} dot>{operational ? 'Operational' : 'Attention'}</Badge>
          </div>
          <ul className="space-y-2">
            {data.checks.map((check) => (
              <li key={check.name} className="flex items-center gap-3 rounded-xl border border-line-soft bg-surface-2/40 px-3.5 py-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-success/25 bg-success-soft text-success"><CheckCircle2 size={15} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold text-ink">{check.name}</div>
                  <div className="text-[10.5px] text-ink-3">{check.detail}</div>
                </div>
                <Badge tone={check.status === 'operational' ? 'success' : 'warning'} dot>{check.status}</Badge>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 px-3.5 py-2.5 text-[10.5px] leading-relaxed text-ink-2">
            <Sparkles size={13} className="mt-0.5 shrink-0 text-gold" />
            <span>
              <span className="font-bold text-ink">Biggie provider:</span>{' '}
              {data.ai?.configured
                ? `${data.ai.label} is active. Verified live context is routed through the secure server-side proxy; the API key never reaches the browser.`
                : 'Local deterministic engine is active — no external AI call is made. Set DEEPSEEK_API_KEY on the server to enable DeepSeek Flash through the secure server proxy.'}
            </span>
          </div>
          <p className="mt-3 text-[10.5px] leading-relaxed text-ink-3">The API binds to 127.0.0.1 for local use and has no cloud dependency or external queue. DeepSeek is only called when its server-side key is configured; otherwise Biggie stays fully local.</p>
        </section>

        <section className="surface p-4 sm:p-5">
          <div className="eyebrow">Resources &amp; datastore</div>
          <h2 className="mt-0.5 font-display text-[15px] font-semibold tracking-tight text-ink">Storage and memory</h2>
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-line-soft bg-surface-2/40 p-3.5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-lg border border-info/25 bg-info-soft text-info"><Database size={15} /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-bold text-ink">{data.database.engine}</div>
                  <div className="text-[10.5px] text-ink-3">{data.database.mode} · SQLite file on this device</div>
                </div>
                <span className="font-mono text-[12px] font-bold text-ink">{formatBytes(data.database.fileSizeBytes)}</span>
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink-2"><Cpu size={13} />Process memory · RSS</span>
                <span className="font-mono font-bold text-ink">{data.memory.rssMb} MB</span>
              </div>
              <ProgressBar value={Math.min(100, (data.memory.rssMb / 512) * 100)} tone={data.memory.rssMb > 400 ? 'warning' : 'info'} label="Resident memory against 512 MB reference" />
              <div className="mt-1 text-[10px] text-ink-3">Reference scale 512 MB · indicative only for a local Node.js process.</div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink-2"><HardDrive size={13} />Heap used</span>
                <span className="font-mono font-bold text-ink">{data.memory.heapMb} MB</span>
              </div>
              <ProgressBar value={Math.min(100, (data.memory.heapMb / 256) * 100)} tone="gold" label="Heap used against 256 MB reference" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5">
                <div className="inline-flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-3"><Clock3 size={11} />Started</div>
                <div className="mt-1 text-[12px] font-semibold text-ink">{formatDateTime(data.startedAt)}</div>
              </div>
              <div className="rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5">
                <div className="inline-flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-3"><Users size={11} />Active actor</div>
                <div className="mt-1 truncate text-[12px] font-semibold text-ink">{data.actorId} · {roleLabel(data.role)}</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Stats */}
      <section>
        <div className="eyebrow mb-2.5">Workspace totals</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {statCards.map((stat) => {
            const Icon = stat.icon
            return (
              <div key={stat.label} className="surface p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-3">{stat.label}</span>
                  <Icon size={14} className="text-gold" />
                </div>
                <div className="mt-1.5 font-display text-[24px] font-semibold leading-none tracking-tight text-ink">{stat.value.toLocaleString('en-IN')}</div>
                <div className="mt-1.5 text-[10.5px] text-ink-2">{stat.hint}</div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Recent events */}
      <section className="surface overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
          <div>
            <div className="eyebrow">Recent audit signal</div>
            <h2 className="mt-0.5 font-display text-[15px] font-semibold tracking-tight text-ink">Latest workflow events</h2>
          </div>
          <span className="text-[10.5px] text-ink-3">Last {data.recentEvents.length} event{data.recentEvents.length === 1 ? '' : 's'} in scope</span>
        </div>
        {data.recentEvents.length === 0 ? (
          <div className="px-4 py-8 text-center text-[12px] text-ink-2">No workflow events recorded in this project scope yet.</div>
        ) : (
          <ul className="divide-y divide-line-soft">
            {data.recentEvents.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center gap-2.5 px-4 py-3 sm:px-5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><Activity size={14} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="font-bold text-ink">{humanizeAction(event.action)}</span>
                    <span className="font-mono text-[10.5px] font-bold text-gold">{event.recordCode ?? 'Record'}</span>
                    <span className="truncate text-ink-2">· {event.recordName ?? event.recordId}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[10.5px] text-ink-3">{event.actorId} ({roleLabel(event.actorRole)}) · {event.fromStatus} → {event.toStatus}{event.reason ? ` · ${event.reason}` : ''}</div>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-ink-3" title={formatDateTime(event.createdAt)}>{formatRelative(event.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
