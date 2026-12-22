import { useQuery } from '@tanstack/react-query'
import {
  ArrowDownLeft, ArrowUpRight, Car, CheckCircle2, ClipboardList, DoorOpen, FileCheck2, LogIn, LogOut, PackageCheck, QrCode, ScanLine, ShieldAlert, ShieldCheck,
  Truck, UserCheck, UserPlus, Users, XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../lib/app-context'
import { getGate } from '../lib/api'
import type { GateEvent } from '../lib/types'
import { cn, formatDate, formatRelative, formatTime, priorityTone, statusTone, titleCase } from '../lib/utils'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/states'
import { Tabs } from '../components/ui/tabs'
import { WorkerPortrait } from '../components/brand/WorkerPortrait'

export function GateDashboardPage() {
  const { projectId, projects, navigate, openRecord } = useApp()
  const [tab, setTab] = useState('occupancy')
  const gateQuery = useQuery({ queryKey: ['gate', projectId], queryFn: ({ signal }) => getGate(signal) })
  const data = gateQuery.data
  const activeProject = projects.find((project) => project.id === projectId)
  const readOnlyScope = projectId === 'all'

  if (gateQuery.isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Security & Access" title="Gate Control Room" description="Real-time gate occupancy, approvals and movement register." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[...Array(8)].map((_, index) => <div key={index} className="surface p-4"><Skeleton className="h-3 w-24" /><Skeleton className="mt-3 h-7 w-16" /><Skeleton className="mt-2 h-2.5 w-28" /></div>)}</div>
        <div className="surface p-5"><Skeleton className="h-9 w-72" /><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...Array(6)].map((_, index) => <Skeleton key={index} className="h-24 rounded-xl" />)}</div></div>
      </div>
    )
  }
  if (gateQuery.isError || !data) {
    return <div className="mt-8"><ErrorState message={(gateQuery.error as Error)?.message ?? 'Gate data could not be loaded.'} onRetry={() => { void gateQuery.refetch() }} /></div>
  }

  const s = data.stats
  const events = data.events
  const denied = events.filter((event) => event.result === 'Denied')
  const kpis = [
    { label: 'Workforce on site', value: `${s.insideWorkers}`, suffix: `/ ${s.totalWorkforce}`, hint: 'Active workers inside', icon: Users, tone: 'info' },
    { label: 'Entries today', value: String(s.entriesToday), hint: 'Granted gate entries', icon: LogIn, tone: 'success' },
    { label: 'Exits today', value: String(s.exitsToday), hint: 'Granted gate exits', icon: LogOut, tone: 'gold' },
    { label: 'Pending approvals', value: String(s.pendingApprovals), hint: 'Passes & visitors waiting', icon: ClipboardList, tone: s.pendingApprovals > 0 ? 'warning' : 'success' },
    { label: 'Denied today', value: String(s.deniedToday), hint: `${s.invalidAlerts} denied in recent register`, icon: ShieldAlert, tone: s.deniedToday > 0 ? 'critical' : 'success' },
    { label: 'Visitors inside', value: String(s.insideVisitors), hint: 'Checked in with host', icon: UserCheck, tone: 'violet' },
    { label: 'Vehicles inside', value: String(s.vehiclesInside), hint: `${s.vehicleScheduled} scheduled`, icon: Truck, tone: 'info' },
    { label: 'Material passes pending', value: String(s.materialPending), hint: `${s.materialToday} gate passes in register`, icon: PackageCheck, tone: s.materialPending > 0 ? 'warning' : 'success' },
  ] as const
  const toneClasses = {
    info: 'border-info/25 bg-info-soft text-info', success: 'border-success/25 bg-success-soft text-success', gold: 'border-gold-bright/25 bg-gold-soft text-gold',
    warning: 'border-warning/25 bg-warning-soft text-warning', critical: 'border-critical/25 bg-critical-soft text-critical', violet: 'border-violet/25 bg-violet-soft text-violet',
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Security & Access · Gate Control"
        title="Gate Control Room"
        description={`Real-time occupancy, approvals and movement register for ${readOnlyScope ? 'all authorized projects' : activeProject?.name ?? 'the active project'}.`}
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<UserPlus size={13} />} onClick={() => navigate('worker-registration')}>Register worker</Button>
            <Button variant="primary" size="sm" icon={<QrCode size={14} />} onClick={() => navigate('worker-entry')}>Open Gate Terminal</Button>
          </>
        }
      />

      {readOnlyScope && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-[11.5px] font-semibold text-warning">
          <ShieldAlert size={14} />Portfolio scope is read-only for gate operations. Select a project in the top bar to scan or record movements.
        </div>
      )}

      {/* KPI grid */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Gate indicators">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="surface flex items-start gap-3 p-3.5">
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl border', toneClasses[kpi.tone])}><Icon size={17} /></span>
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-ink-3">{kpi.label}</div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="font-display text-[24px] font-semibold leading-none tracking-tight text-ink">{kpi.value}</span>
                  {'suffix' in kpi && kpi.suffix && <span className="text-[11px] font-bold text-ink-3">{kpi.suffix}</span>}
                </div>
                <div className="mt-1 truncate text-[10.5px] text-ink-2">{kpi.hint}</div>
              </div>
            </div>
          )
        })}
      </section>

      {/* Terminal launch banner */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(118deg,rgba(141,185,240,.34)_0%,rgba(233,232,248,.9)_50%,rgba(245,182,158,.3)_100%)] p-4 text-ink shadow-[var(--shadow-card)] sm:p-5">
        <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-50" />
        <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full" style={{ background: 'radial-gradient(circle, rgba(141,185,240,.42), transparent 64%)' }} />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-gold-bright/35 bg-gold-soft text-gold"><ScanLine size={22} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">Fast lane</div>
            <h2 className="mt-0.5 font-display text-[18px] font-semibold tracking-tight text-ink">Dedicated Gate Terminal</h2>
            <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-ink-2">A focused, large-target terminal for the gate operator: scan QR or enter an ID, verify identity, induction and authorisation, then confirm entry or exit in one tap.</p>
          </div>
          <Button variant="primary" size="md" icon={<QrCode size={15} />} onClick={() => navigate('worker-entry')} className="shrink-0">Launch terminal</Button>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Gate locations */}
        <section className="surface p-4 sm:p-5">
          <div className="eyebrow mb-3">Perimeter gates</div>
          <div className="space-y-2">
            {data.gateLocations.map((location) => (
              <div key={location.id} className="flex items-center gap-3 rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-gold"><DoorOpen size={16} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-bold text-ink">{location.name}</div>
                  <div className="text-[10.5px] text-ink-3">{location.type} · {location.id}</div>
                </div>
                <Badge tone={statusTone(location.status)} dot>{location.status}</Badge>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-3">
            Gate operators must verify worker identity, induction validity and project authorisation before every entry. Denied attempts are recorded automatically in the gate register.
          </div>
        </section>

        {/* Tabs area */}
        <section className="surface overflow-hidden xl:col-span-2">
          <div className="border-b border-line-soft p-3 sm:px-4">
            <Tabs
              value={tab}
              onValueChange={setTab}
              tabs={[
                { id: 'occupancy', label: 'On site now', count: data.insideWorkerList.length + data.insideVisitorList.length + data.insideVehicleList.length, icon: <Users size={13} /> },
                { id: 'approvals', label: 'Pending approvals', count: data.pendingList.length, icon: <ClipboardList size={13} /> },
                { id: 'register', label: 'Gate register', count: events.length, icon: <FileCheck2 size={13} /> },
                { id: 'materials', label: 'Material passes', count: data.materials.length, icon: <PackageCheck size={13} /> },
              ]}
            />
          </div>

          {tab === 'occupancy' && (
            <div className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <div className="eyebrow mb-2.5 flex items-center gap-1.5"><Users size={12} />Workers inside · {data.insideWorkerList.length}</div>
                {data.insideWorkerList.length === 0 ? (
                  <EmptyState icon={<UserCheck size={19} />} title="No workers inside" description="Admit an eligible worker from the Gate Terminal." className="py-6" />
                ) : (
                  <ul className="space-y-2">
                    {data.insideWorkerList.map((worker) => (
                      <li key={worker.id}>
                        <button type="button" onClick={() => openRecord({ id: worker.id, type: worker.type, module: worker.module })} className="flex w-full items-center gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 p-2.5 text-left transition-colors hover:border-gold-bright/40 hover:bg-surface-2">
                          <WorkerPortrait name={worker.name} code={worker.code} className="size-10 shrink-0" rounded="lg" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-bold text-ink">{worker.name}</span>
                            <span className="block truncate font-mono text-[10px] font-semibold text-ink-3">{worker.code} · {worker.trade || 'General'}</span>
                          </span>
                          <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-success-soft text-success"><ArrowDownLeft size={13} /></span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div className="eyebrow mb-2.5 flex items-center gap-1.5"><UserCheck size={12} />Visitors inside · {data.insideVisitorList.length}</div>
                {data.insideVisitorList.length === 0 ? (
                  <EmptyState icon={<UserCheck size={19} />} title="No visitors inside" description="Approved visitors appear here after check-in." className="py-6" />
                ) : (
                  <ul className="space-y-2">
                    {data.insideVisitorList.map((visitor) => (
                      <li key={visitor.id}>
                        <button type="button" onClick={() => openRecord({ id: visitor.id, type: visitor.type, module: visitor.module })} className="flex w-full items-start gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 p-2.5 text-left transition-colors hover:border-gold-bright/40 hover:bg-surface-2">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-violet/25 bg-violet-soft text-violet"><UserCheck size={15} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-bold text-ink">{visitor.name}</span>
                            <span className="block truncate font-mono text-[10px] font-semibold text-ink-3">{visitor.code} · {String(visitor.meta?.company ?? 'Visitor')}</span>
                            <span className="mt-0.5 block truncate text-[10.5px] text-ink-2">Host {String(visitor.meta?.host ?? 'Reception')}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div className="eyebrow mb-2.5 flex items-center gap-1.5"><Car size={12} />Vehicles inside · {data.insideVehicleList.length}</div>
                {data.insideVehicleList.length === 0 ? (
                  <EmptyState icon={<Car size={19} />} title="No vehicles inside" description="Scheduled and admitted vehicles appear here." className="py-6" />
                ) : (
                  <ul className="space-y-2">
                    {data.insideVehicleList.map((vehicle) => (
                      <li key={vehicle.id}>
                        <button type="button" onClick={() => openRecord({ id: vehicle.id, type: vehicle.type, module: vehicle.module })} className="flex w-full items-start gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 p-2.5 text-left transition-colors hover:border-gold-bright/40 hover:bg-surface-2">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-info/25 bg-info-soft text-info"><Truck size={15} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-bold text-ink">{vehicle.name}</span>
                            <span className="block truncate font-mono text-[10px] font-semibold text-ink-3">{vehicle.code} · {String(vehicle.meta?.plate ?? '—')}</span>
                            <span className="mt-0.5 block truncate text-[10.5px] text-ink-2">Driver {String(vehicle.meta?.driver ?? '—')}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === 'approvals' && (
            <div>
              {data.pendingList.length === 0 ? (
                <EmptyState icon={<CheckCircle2 size={21} />} title="No pending gate approvals" description="Pending access passes and visitor requests will appear here for decision." />
              ) : (
                <ul className="divide-y divide-line-soft">
                  {data.pendingList.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl border', item.type === 'visitor' ? 'border-violet/25 bg-violet-soft text-violet' : 'border-warning/25 bg-warning-soft text-warning')}>
                        {item.type === 'visitor' ? <UserCheck size={16} /> : <ShieldCheck size={16} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[12.5px] font-bold text-ink">{item.name}</span>
                          <span className="font-mono text-[10px] font-bold text-gold">{item.code}</span>
                          <Badge tone="info">{titleCase(item.type)}</Badge>
                        </div>
                        <div className="mt-0.5 truncate text-[10.5px] text-ink-3">{item.owner} · {item.location || 'Gate'} · raised {formatDate(item.date)}{item.priority ? ` · ${item.priority}` : ''}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge tone={priorityTone(item.priority)}>{item.priority ?? 'Medium'}</Badge>
                        <Button size="sm" variant="secondary" icon={<ArrowUpRight size={12} />} onClick={() => openRecord({ id: item.id, type: item.type, module: item.module })}>Review</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-line-soft px-4 py-2.5 text-[10.5px] text-ink-3 sm:px-5">Open a request to verify evidence and approve, or ask the host to confirm before admitting the visitor.</div>
            </div>
          )}

          {tab === 'register' && (
            <div>
              {events.length === 0 ? (
                <EmptyState icon={<FileCheck2 size={21} />} title="Gate register is empty" description="Scan a credential in the Gate Terminal to record the first movement." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line-soft text-[9.5px] uppercase tracking-[0.13em] text-ink-3">
                        <th className="px-4 py-2.5 font-extrabold sm:px-5">Time</th>
                        <th className="px-3 py-2.5 font-extrabold">Credential</th>
                        <th className="px-3 py-2.5 font-extrabold">Holder</th>
                        <th className="px-3 py-2.5 font-extrabold">Movement</th>
                        <th className="px-3 py-2.5 font-extrabold">Gate / method</th>
                        <th className="px-3 py-2.5 font-extrabold">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((event) => <RegisterRow key={event.id} event={event} />)}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'materials' && (
            <div>
              {data.materials.length === 0 ? (
                <EmptyState icon={<PackageCheck size={21} />} title="No material gate passes" description="Material inward and outward passes for this project will be listed here." />
              ) : (
                <ul className="divide-y divide-line-soft">
                  {data.materials.map((material) => (
                    <li key={material.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-ink-2"><PackageCheck size={16} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><span className="truncate text-[12.5px] font-bold text-ink">{material.name}</span><span className="font-mono text-[10px] font-bold text-gold">{material.code}</span></div>
                        <div className="mt-0.5 truncate text-[10.5px] text-ink-3">{material.owner} · {String(material.meta?.vehicle ?? material.location ?? '—')} · {String(material.meta?.quantity ?? '')}</div>
                      </div>
                      <Badge tone={statusTone(material.status)} dot>{material.status}</Badge>
                      <Button size="sm" variant="ghost" icon={<ArrowUpRight size={12} />} onClick={() => openRecord({ id: material.id, type: material.type, module: material.module })}>Open</Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>

      {denied.length > 0 && (
        <section className="surface p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="eyebrow flex items-center gap-1.5 text-critical"><XCircle size={12} />Recent denied attempts</div>
            <span className="text-[10.5px] text-ink-3">{denied.length} in the recent register</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {denied.slice(0, 6).map((event) => (
              <div key={event.id} className="flex items-start gap-2.5 rounded-xl border border-critical/25 bg-critical-soft/50 px-3 py-2.5">
                <ShieldAlert size={14} className="mt-0.5 shrink-0 text-critical" />
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-bold text-ink">{event.name || 'Unregistered credential'} <span className="font-mono text-[10px] font-bold text-ink-2">{event.code}</span></div>
                  <div className="mt-0.5 text-[10.5px] leading-snug text-ink-2">{event.detail || 'Denied at gate'} · {event.gate} · {formatRelative(event.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function RegisterRow({ event }: { event: GateEvent }) {
  const denied = event.result === 'Denied'
  return (
    <tr className="border-b border-line-soft last:border-0 hover:bg-surface-2/40">
      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[10.5px] font-semibold text-ink-2 sm:px-5">{formatTime(event.createdAt)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[10.5px] font-bold text-gold">{event.code}</td>
      <td className="px-3 py-2.5">
        <div className="max-w-[200px] truncate text-[12px] font-semibold text-ink">{event.name || titleCase(event.kind)}</div>
        <div className="text-[10px] text-ink-3">{titleCase(event.kind)}</div>
      </td>
      <td className="whitespace-nowrap px-3 py-2.5">
        <span className={cn('inline-flex items-center gap-1 text-[11px] font-bold', event.direction === 'IN' ? 'text-success' : 'text-info')}>
          {event.direction === 'IN' ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}{event.direction}
        </span>
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-ink-2">{event.gate} · {event.method}</td>
      <td className="whitespace-nowrap px-3 py-2.5"><Badge tone={denied ? 'critical' : 'success'} dot>{event.result}</Badge></td>
    </tr>
  )
}
