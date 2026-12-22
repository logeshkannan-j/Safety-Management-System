import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity, AlertTriangle, ArrowRight, BellRing, CheckCircle2, ClipboardCheck, Clock3, DoorOpen, Eye, FileBarChart, HardHat, History, Layers, Map,
  Radar, RefreshCw, ScanLine, ShieldAlert, ShieldCheck, Sparkles, UserCheck, Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useApp } from '../lib/app-context'
import { getDashboard, getGate, getNotifications, getOverview } from '../lib/api'
import { canCreateType, navByKey } from '../lib/navigation'
import type { GateData, NotificationRow, OverviewData, RecordRow } from '../lib/types'
import { cn, formatDate, formatRelative, humanizeAction, isOverdue, priorityTone, roleLabel, severityTone, statusTone } from '../lib/utils'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { EmptyState, ErrorState, KpiSkeleton, Skeleton } from '../components/ui/states'

export function CommandCentrePage() {
  const { projectId, projects, navigate, openRecord, openAI, openQuickCreate, context } = useApp()
  const canUseGate = Boolean(context?.canUseGate)
  const ppeRequestCreate = navByKey['purchase-request']?.create
  const canRaisePpeRequest = Boolean(ppeRequestCreate) && canCreateType('purchase_request', context)
  const queryClient = useQueryClient()
  const activeProject = projects.find((project) => project.id === projectId)
  const scopeName = projectId === 'all' ? 'All authorised projects' : activeProject?.name ?? 'Active project'

  const dashboardQuery = useQuery({ queryKey: ['dashboard', projectId], queryFn: ({ signal }) => getDashboard(signal) })
  const gateQuery = useQuery({ queryKey: ['gate', projectId], queryFn: ({ signal }) => getGate(signal) })
  const notificationsQuery = useQuery({ queryKey: ['notifications', projectId], queryFn: ({ signal }) => getNotifications(signal) })
  const overviewQuery = useQuery({ queryKey: ['overview', projectId], queryFn: ({ signal }) => getOverview(signal) })

  const dashboard = dashboardQuery.data
  const gate = gateQuery.data
  const overview = overviewQuery.data
  const notifications = notificationsQuery.data?.notifications ?? []

  const refreshing = dashboardQuery.isFetching || gateQuery.isFetching || notificationsQuery.isFetching || overviewQuery.isFetching
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['gate', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['notifications', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['overview', projectId] })
  }

  if (dashboardQuery.isLoading && !dashboard) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Overview · Command Centre" title="Command Centre" description="Live operational picture combining gates, alerts, approvals and site activity." />
        <KpiSkeleton count={4} />
        <div className="grid gap-4 xl:grid-cols-12">
          <div className="space-y-4 xl:col-span-8">{[...Array(3)].map((_, index) => <div key={index} className="surface p-5"><Skeleton className="h-4 w-44" /><div className="mt-4 space-y-2.5">{[...Array(3)].map((__, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div></div>)}</div>
          <div className="space-y-4 xl:col-span-4">{[...Array(3)].map((_, index) => <div key={index} className="surface p-5"><Skeleton className="h-4 w-36" /><div className="mt-4 space-y-2.5">{[...Array(3)].map((__, i) => <Skeleton key={i} className="h-10 rounded-xl" />)}</div></div>)}</div>
        </div>
      </div>
    )
  }
  if (dashboardQuery.isError || !dashboard) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Overview · Command Centre" title="Command Centre" description="Live operational picture combining gates, alerts, approvals and site activity." />
        <ErrorState message={(dashboardQuery.error as Error)?.message ?? 'Command Centre data could not be loaded.'} onRetry={() => { void dashboardQuery.refetch() }} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Overview · Command Centre"
        title="Command Centre"
        description={`Real-time operational picture for ${scopeName}: gate occupancy, alerts, approvals and site activity in one place.`}
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<RefreshCw size={13} className={refreshing ? 'animate-spin' : undefined} />} onClick={refresh} disabled={refreshing}>Refresh</Button>
            <Button variant="secondary" size="sm" icon={<Sparkles size={13} />} onClick={() => openAI()}><span className="hidden sm:inline">Ask Biggie</span><span className="sm:hidden">AI</span></Button>
            {canUseGate && <Button variant="primary" size="sm" icon={<ScanLine size={14} />} onClick={() => navigate('worker-entry')}>Open Gate Terminal</Button>}
          </>
        }
      />

      {projectId === 'all' && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-[11.5px] font-semibold text-warning">
          <ShieldAlert size={14} />
          Portfolio scope is read-only for gate movements and record creation. Switch to a specific project to act on alerts and approvals.
        </div>
      )}

      {/* Status tiles */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatusTile
          label="Safety compliance"
          value={`${dashboard.stats.compliance}%`}
          hint={`${dashboard.stats.complianceDelta >= 0 ? '+' : ''}${dashboard.stats.complianceDelta} pts vs previous · target ${dashboard.stats.complianceTarget}%`}
          icon={ShieldCheck}
          tone={dashboard.stats.compliance >= dashboard.stats.complianceTarget ? 'success' : 'warning'}
          onClick={() => navigate('analytics')}
        />
        <StatusTile
          label="Workforce on site"
          value={`${gate?.stats.insideWorkers ?? dashboard.stats.workforceInside}`}
          suffix={`/ ${gate?.stats.totalWorkforce ?? dashboard.stats.totalWorkforce}`}
          hint={`${gate?.stats.insideVisitors ?? 0} visitor${(gate?.stats.insideVisitors ?? 0) === 1 ? '' : 's'} inside · ${gate?.stats.vehiclesInside ?? 0} vehicle${(gate?.stats.vehiclesInside ?? 0) === 1 ? '' : 's'} inside`}
          icon={Users}
          tone="info"
          onClick={canUseGate ? () => navigate('gate-dashboard') : undefined}
        />
        <StatusTile
          label="Active permits"
          value={String(dashboard.stats.activePermits)}
          hint={`${dashboard.stats.pendingPermitApprovals} awaiting approval · ${dashboard.stats.expiringPermits} expiring soon`}
          icon={ClipboardCheck}
          tone={dashboard.stats.pendingPermitApprovals > 0 ? 'warning' : 'success'}
          onClick={() => navigate('permits')}
        />
        <StatusTile
          label="Open observations"
          value={String(dashboard.stats.openObservations)}
          hint={`${dashboard.stats.openObservationsOverdue} overdue · ${dashboard.stats.openIncidents} open incident${dashboard.stats.openIncidents === 1 ? '' : 's'} · ${dashboard.stats.openNcr} open NCR`}
          icon={Eye}
          tone={dashboard.stats.openObservationsOverdue > 0 ? 'critical' : 'gold'}
          onClick={() => navigate('observations')}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left column */}
        <div className="space-y-4 xl:col-span-8">
          {/* Alerts */}
          <section className="surface overflow-hidden">
            <SectionBar icon={<AlertTriangle size={15} />} tone="warning" title="Alerts requiring attention" hint={`${dashboard.alerts.length} open signal${dashboard.alerts.length === 1 ? '' : 's'} across permits, PPE, equipment and observations`} />
            {dashboard.alerts.length === 0 ? (
              <EmptyState icon={<CheckCircle2 size={21} />} title="No active alerts" description="Expiring permits, low stock and overdue items will appear here." className="py-8" />
            ) : (
              <ul className="divide-y divide-line-soft">
                {dashboard.alerts.slice(0, 6).map((record) => <AlertRow key={record.id} record={record} onOpen={() => openRecord({ id: record.id, type: record.type, module: record.module })} onOpenModule={() => navigate(moduleNav(record))} />)}
              </ul>
            )}
          </section>

          {/* Approvals */}
          <section className="surface overflow-hidden">
            <SectionBar icon={<ClipboardCheck size={15} />} tone="info" title="Approvals & pending decisions" hint={`${dashboard.approvals.length} item${dashboard.approvals.length === 1 ? '' : 's'} awaiting an authorised approver`} />
            {dashboard.approvals.length === 0 ? (
              <EmptyState icon={<CheckCircle2 size={21} />} title="Nothing awaiting approval" description="Pending permits, visitors and observations needing decision will appear here." className="py-8" />
            ) : (
              <ul className="divide-y divide-line-soft">
                {dashboard.approvals.slice(0, 6).map((record) => <ApprovalRow key={record.id} record={record} onOpen={() => openRecord({ id: record.id, type: record.type, module: record.module })} />)}
              </ul>
            )}
          </section>

          {/* Activity */}
          <section className="surface overflow-hidden">
            <SectionBar icon={<History size={15} />} tone="neutral" title="Recent audit activity" hint="Workflow transitions recorded in the immutable audit trail" />
            {dashboard.activityFeed.length === 0 ? (
              <EmptyState icon={<Activity size={21} />} title="No workflow activity yet" description="Submitting, approving or closing records will show up here." className="py-8" />
            ) : (
              <ol className="divide-y divide-line-soft">
                {dashboard.activityFeed.slice(0, 8).map((event) => (
                  <li key={event.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-gold"><Activity size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px]">
                        <span className="font-bold text-ink">{humanizeAction(event.action)}</span>
                        {event.recordId && (
                          <button type="button" onClick={() => openRecord({ id: event.recordId as string, type: undefined, module: event.module })} className="font-mono text-[10.5px] font-bold text-gold hover:underline">{event.recordCode ?? 'Record'}</button>
                        )}
                        <span className="truncate text-ink-2">· {event.recordName ?? 'Record'}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[10.5px] text-ink-3">
                        {event.actorId} ({roleLabel(event.actorRole)}) · {event.fromStatus} → {event.toStatus}{event.reason ? ` · ${event.reason}` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-ink-3">{formatRelative(event.createdAt)}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className="border-t border-line-soft px-4 py-2.5 sm:px-5">
              <Button variant="ghost" size="xs" icon={<ArrowRight size={12} />} onClick={() => navigate('audit-logs')}>Open audit logs</Button>
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-4 xl:col-span-4">
          <GateSnapshot gate={gate} loading={gateQuery.isLoading} projectId={projectId} canUseGate={canUseGate} onOpen={() => navigate('gate-dashboard')} onTerminal={() => navigate('worker-entry')} />
          <NotificationsSnapshot notifications={notifications} loading={notificationsQuery.isLoading} error={notificationsQuery.isError ? (notificationsQuery.error as Error).message : null} onOpen={() => navigate('notifications')} />
          <ZonesSnapshot overview={overview} loading={overviewQuery.isLoading} onOpen={() => navigate('project-overview')} />
          <section className="surface p-4">
            <div className="eyebrow mb-3 flex items-center gap-1.5"><Radar size={12} />Quick actions</div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" className="justify-start" icon={<Sparkles size={13} className="text-gold" />} onClick={() => openAI()}>Ask Biggie</Button>
              {canRaisePpeRequest && ppeRequestCreate && (
                <Button variant="secondary" size="sm" className="justify-start" icon={<HardHat size={13} className="text-gold" />} onClick={() => openQuickCreate(ppeRequestCreate)}>PPE request</Button>
              )}
              <Button variant="secondary" size="sm" className="justify-start" icon={<Eye size={13} className="text-info" />} onClick={() => openQuickCreate(null)}>New observation</Button>
              <Button variant="secondary" size="sm" className="justify-start" icon={<Map size={13} className="text-success" />} onClick={() => navigate('project-overview')}>Site map</Button>
              <Button variant="secondary" size="sm" className="justify-start" icon={<FileBarChart size={13} className="text-violet" />} onClick={() => navigate('reports')}>Reports</Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function moduleNav(record: RecordRow): string {
  if (record.type === 'permit') return 'permits'
  if (record.type === 'observation') return 'observations'
  if (record.type === 'incident') return 'incidents'
  if (record.type === 'ncr') return 'ncr'
  if (record.type === 'ppe') return 'ppe'
  if (record.type === 'equipment') return 'equipment'
  if (record.type === 'visitor') return 'visitors'
  return 'dashboard'
}

const toneMap: Record<string, string> = {
  success: 'border-success/25 bg-success-soft text-success',
  warning: 'border-warning/25 bg-warning-soft text-warning',
  critical: 'border-critical/25 bg-critical-soft text-critical',
  info: 'border-info/25 bg-info-soft text-info',
  gold: 'border-gold-bright/25 bg-gold-soft text-gold',
  neutral: 'border-line bg-surface-2 text-ink-2',
  violet: 'border-violet/25 bg-violet-soft text-violet',
}

function StatusTile({ label, value, suffix, hint, icon: Icon, tone, onClick }: { label: string; value: string; suffix?: string; hint: string; icon: typeof ShieldCheck; tone: 'success' | 'warning' | 'info' | 'critical' | 'gold'; onClick?: () => void }) {
  const body = (
    <>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl border', toneMap[tone])}><Icon size={17} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3">{label}</span>
        <span className="mt-1 flex items-baseline gap-1.5">
          <span className="font-display text-[25px] font-semibold leading-none tracking-tight text-ink">{value}</span>
          {suffix && <span className="text-[11px] font-bold text-ink-3">{suffix}</span>}
        </span>
        <span className="mt-1.5 block text-[10.5px] leading-snug text-ink-2">{hint}</span>
      </span>
    </>
  )
  if (!onClick) return <div className="surface flex items-start gap-3 p-4 text-left">{body}</div>
  return (
    <button type="button" onClick={onClick} className="surface group flex items-start gap-3 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-gold-bright/40">
      {body}
    </button>
  )
}

function SectionBar({ icon, tone, title, hint }: { icon: ReactNode; tone: keyof typeof toneMap; title: string; hint: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-line-soft px-4 py-3.5 sm:px-5">
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg border', toneMap[tone])}>{icon}</span>
      <div className="min-w-0">
        <h2 className="font-display text-[14.5px] font-semibold tracking-tight text-ink">{title}</h2>
        <p className="mt-0.5 text-[10.5px] leading-snug text-ink-2">{hint}</p>
      </div>
    </div>
  )
}

function AlertRow({ record, onOpen, onOpenModule }: { record: RecordRow; onOpen: () => void; onOpenModule: () => void }) {
  const overdue = isOverdue(record.date, record.status)
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/40 sm:px-5">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl border', toneMap[statusTone(record.status) === 'neutral' ? 'warning' : statusTone(record.status)])}>
        {record.type === 'permit' ? <ShieldCheck size={15} /> : record.type === 'incident' ? <AlertTriangle size={15} /> : record.type === 'observation' ? <Eye size={15} /> : <AlertTriangle size={15} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="truncate text-[12.5px] font-bold text-ink">{record.name}</span>
          <span className="font-mono text-[10px] font-bold text-gold">{record.code}</span>
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-ink-3">
          <span>{record.module}</span><span aria-hidden="true">·</span><span>{record.owner}</span><span aria-hidden="true">·</span>
          <span className={cn('inline-flex items-center gap-1', overdue && 'font-bold text-critical')}><Clock3 size={10} />{formatDate(record.date)}{overdue ? ' · overdue' : ''}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Badge tone={priorityTone(record.priority)}>{record.priority ?? 'Medium'}</Badge>
        <Badge tone={statusTone(record.status)} dot>{record.status}</Badge>
        <Button variant="secondary" size="xs" onClick={onOpen}>Open</Button>
        <Button variant="ghost" size="xs" onClick={onOpenModule} aria-label={`Open ${record.module} module`}><ArrowRight size={12} /></Button>
      </div>
    </li>
  )
}

function ApprovalRow({ record, onOpen }: { record: RecordRow; onOpen: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/40 sm:px-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-info/25 bg-info-soft text-info"><ClipboardCheck size={15} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="truncate text-[12.5px] font-bold text-ink">{record.name}</span>
          <span className="font-mono text-[10px] font-bold text-gold">{record.code}</span>
        </div>
        <div className="mt-0.5 truncate text-[10.5px] text-ink-3">{record.module} · {record.owner} · {record.date ? formatDate(record.date) : 'No due date'}{record.location ? ` · ${record.location}` : ''}</div>
      </div>
      <Badge tone={statusTone(record.status)} dot>{record.status}</Badge>
      <Button variant="secondary" size="xs" icon={<ArrowRight size={11} />} onClick={onOpen}>Review</Button>
    </li>
  )
}

function GateSnapshot({ gate, loading, projectId, canUseGate, onOpen, onTerminal }: { gate: GateData | undefined; loading: boolean; projectId: string; canUseGate: boolean; onOpen: () => void; onTerminal: () => void }) {
  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-gold-bright/25 bg-gold-soft text-gold"><DoorOpen size={15} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[14.5px] font-semibold tracking-tight text-ink">Gate snapshot</h2>
          <p className="mt-0.5 text-[10.5px] text-ink-2">Live occupancy &amp; movement register</p>
        </div>
        {gate && <Badge tone={gate.stats.deniedToday > 0 ? 'warning' : 'success'} dot>{gate.stats.deniedToday > 0 ? `${gate.stats.deniedToday} denied today` : 'Gates clear'}</Badge>}
      </div>
      {loading && !gate ? (
        <div className="grid grid-cols-2 gap-2 p-4">{[...Array(4)].map((_, index) => <Skeleton key={index} className="h-14 rounded-xl" />)}</div>
      ) : !gate ? (
        <div className="px-4 py-5 text-[11.5px] text-ink-2">Gate data is not available right now.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 p-4">
            {[
              { label: 'Workers inside', value: `${gate.stats.insideWorkers}/${gate.stats.totalWorkforce}`, icon: Users },
              { label: 'Visitors inside', value: String(gate.stats.insideVisitors), icon: UserCheck },
              { label: 'Vehicles inside', value: String(gate.stats.vehiclesInside), icon: DoorOpen },
              { label: 'Pending approvals', value: String(gate.stats.pendingApprovals), icon: ClipboardCheck },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div key={item.label} className="rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-1"><span className="text-[9px] font-extrabold uppercase tracking-[0.11em] text-ink-3">{item.label}</span><Icon size={12} className="text-ink-3" /></div>
                  <div className="mt-1 font-display text-[19px] font-semibold leading-none text-ink">{item.value}</div>
                </div>
              )
            })}
          </div>
          <ul className="space-y-1.5 px-4 pb-3">
            {gate.gateLocations.map((location) => (
              <li key={location.id} className="flex items-center gap-2 text-[11.5px]">
                <span className={cn('size-1.5 rounded-full', location.status === 'Open' ? 'bg-success' : 'bg-warning')} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink-2">{location.name}</span>
                <span className="text-[10.5px] text-ink-3">{location.type}</span>
                <Badge tone={statusTone(location.status)}>{location.status}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
      {canUseGate && (
        <div className="flex flex-wrap gap-2 border-t border-line-soft px-4 py-3">
          <Button variant="secondary" size="sm" icon={<DoorOpen size={13} />} onClick={onOpen} className="flex-1">Control Room</Button>
          <Button variant="primary" size="sm" icon={<ScanLine size={13} />} onClick={onTerminal} disabled={projectId === 'all'} className="flex-1">Gate Terminal</Button>
        </div>
      )}
    </section>
  )
}

function NotificationsSnapshot({ notifications, loading, error, onOpen }: { notifications: NotificationRow[]; loading: boolean; error: string | null; onOpen: () => void }) {
  const sorted = [...notifications].sort((a, b) => Number(a.read) - Number(b.read)).slice(0, 4)
  const unread = notifications.filter((item) => !item.read).length
  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-info/25 bg-info-soft text-info"><BellRing size={15} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[14.5px] font-semibold tracking-tight text-ink">Notifications</h2>
          <p className="mt-0.5 text-[10.5px] text-ink-2">{unread > 0 ? `${unread} unread of ${notifications.length}` : `${notifications.length} in scope · all read`}</p>
        </div>
        {unread > 0 && <Badge tone="gold" dot>{unread} new</Badge>}
      </div>
      {loading ? (
        <div className="space-y-2 p-4">{[...Array(3)].map((_, index) => <Skeleton key={index} className="h-11 rounded-xl" />)}</div>
      ) : error ? (
        <div className="px-4 py-4 text-[11.5px] text-critical">{error}</div>
      ) : sorted.length === 0 ? (
        <div className="px-4 py-5 text-[11.5px] text-ink-2">No notifications in this scope.</div>
      ) : (
        <ul className="divide-y divide-line-soft">
          {sorted.map((item) => (
            <li key={item.id} className={cn('px-4 py-2.5', !item.read && 'bg-gold-soft/20')}>
              <div className="flex items-center gap-2">
                <Badge tone={severityTone(item.severity)} dot>{item.severity}</Badge>
                {!item.read && <span className="size-1.5 rounded-full bg-gold-bright" aria-label="Unread" />}
                <span className="ml-auto shrink-0 font-mono text-[9.5px] text-ink-3">{formatRelative(item.createdAt)}</span>
              </div>
              <div className="mt-1 truncate text-[12px] font-bold text-ink">{item.title}</div>
              <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-ink-2">{item.body}</div>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-line-soft px-4 py-2.5">
        <Button variant="ghost" size="xs" icon={<ArrowRight size={12} />} onClick={onOpen}>Open notification centre</Button>
      </div>
    </section>
  )
}

function ZonesSnapshot({ overview, loading, onOpen }: { overview: OverviewData | undefined; loading: boolean; onOpen: () => void }) {
  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-success/25 bg-success-soft text-success"><Layers size={15} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[14.5px] font-semibold tracking-tight text-ink">Site zones</h2>
          <p className="mt-0.5 truncate text-[10.5px] text-ink-2">{overview?.project ? `${overview.project.name} · live distribution` : 'Project site map'}</p>
        </div>
      </div>
      {loading ? (
        <div className="space-y-2 p-4">{[...Array(3)].map((_, index) => <Skeleton key={index} className="h-10 rounded-xl" />)}</div>
      ) : !overview ? (
        <div className="px-4 py-5 text-[11.5px] text-ink-2">Site map data is not available right now.</div>
      ) : (
        <ul className="space-y-1.5 p-3">
          {overview.zones.map((zone) => (
            <li key={zone.id} className="flex items-center gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: zone.color }} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11.5px] font-bold text-ink">{zone.name}</div>
                <div className="text-[10px] text-ink-3">{zone.permits} permits · {zone.observations} obs · {zone.incidents} incidents</div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] font-bold text-ink-2"><Users size={11} />{zone.workforce}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-line-soft px-4 py-2.5">
        <Button variant="ghost" size="xs" icon={<Map size={12} />} onClick={onOpen}>Open interactive site map</Button>
      </div>
    </section>
  )
}
