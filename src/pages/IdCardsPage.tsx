import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle, BadgeCheck, Building2, CheckCircle2, Droplet, IdCard as IdCardIcon, Lock, Phone, Printer, RefreshCw, Search, ShieldAlert, ShieldCheck, UserPlus, Users, X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../lib/app-context'
import { getRecords } from '../lib/api'
import type { RecordRow } from '../lib/types'
import { cn, formatDate, statusTone, todayISO } from '../lib/utils'
import { IdCardBack, IdCardFront, type IdCardData } from '../components/brand/IdCard'
import { WorkerPortrait } from '../components/brand/WorkerPortrait'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/states'

type StatusFilter = 'all' | 'active' | 'pending' | 'other'

interface PrintPayload {
  data: IdCardData
  provisional: boolean
  projectName: string
  workerStatus: string
}

function textMeta(record: RecordRow, key: string): string | undefined {
  const value = record.meta?.[key]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

// Seeded and gate-processed workers carry live gate states ("Inside" / "Outside")
// once they are inducted; workflow-only profiles carry "Active". All three are valid
// site credentials and are treated as eligible by the gate scan API.
const VALID_CREDENTIAL_STATUSES = new Set(['Active', 'Inside', 'Outside'])

function isActiveStatus(status: string): boolean {
  return VALID_CREDENTIAL_STATUSES.has(status)
}

function statusCategory(status: string): Exclude<StatusFilter, 'all'> {
  if (isActiveStatus(status)) return 'active'
  if (/pending|draft/i.test(status)) return 'pending'
  return 'other'
}

function toCardData(worker: RecordRow, projectName: string, projectCode?: string): IdCardData {
  return {
    name: worker.name,
    code: worker.code,
    role: worker.trade ?? textMeta(worker, 'trade') ?? 'General worker',
    contractor: worker.owner,
    project: projectName,
    site: projectCode,
    bloodGroup: textMeta(worker, 'bloodGroup'),
    validUntil: textMeta(worker, 'validUntil') ?? worker.date,
    issued: worker.date,
    phone: textMeta(worker, 'phone'),
    emergency: textMeta(worker, 'emergencyContact'),
    photoUrl: textMeta(worker, 'photoDataUrl'),
    status: worker.status,
    idNumber: textMeta(worker, 'idNumber'),
    nationality: textMeta(worker, 'nationality'),
  }
}

function statusGuidance(status: string): { tone: 'success' | 'warning' | 'critical' | 'neutral'; title: string; body: string; icon: typeof CheckCircle2 } {
  if (isActiveStatus(status)) {
    return {
      tone: 'success',
      title: status === 'Active' ? 'Active · valid for gate access' : `${status} · valid for gate access`,
      body: 'This worker is verified and inducted. The QR credential can be scanned at any authorised gate terminal for entry and exit. Print at 100% scale and laminate before issue.',
      icon: CheckCircle2,
    }
  }
  if (/suspended|rejected/i.test(status)) {
    return {
      tone: 'critical',
      title: `${status} · access blocked`,
      body: 'This credential is not valid. Scanning the QR code at the gate will deny access. Do not print or issue a card until the worker is reinstated to Active.',
      icon: ShieldAlert,
    }
  }
  return {
    tone: 'warning',
    title: `${status} · provisional only`,
    body: 'The worker has not completed independent verification and induction sign-off. Scanning this QR code at the gate will deny access. Any printout is a provisional preview and must be marked “Not valid for site access”.',
    icon: Lock,
  }
}

export function IdCardsPage() {
  const { projectId, projects, openRecord, navigate } = useApp()
  const activeProject = projects.find((project) => project.id === projectId)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null)

  const workersQuery = useQuery({
    queryKey: ['records', projectId, 'id-cards', 'worker'],
    queryFn: ({ signal }) => getRecords({ types: ['worker'], limit: 100, sort: 'name' }, signal),
    placeholderData: (previous) => previous,
  })
  const workers = useMemo(() => workersQuery.data?.records ?? [], [workersQuery.data])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return workers.filter((worker) => {
      if (statusFilter !== 'all' && statusCategory(worker.status) !== statusFilter) return false
      if (query && !`${worker.name} ${worker.code} ${worker.owner} ${worker.trade ?? ''}`.toLowerCase().includes(query)) return false
      return true
    })
  }, [workers, search, statusFilter])

  const selected = useMemo<RecordRow | null>(() => {
    return filtered.find((worker) => worker.id === selectedId)
      ?? workers.find((worker) => worker.id === selectedId)
      ?? filtered.find((worker) => isActiveStatus(worker.status))
      ?? filtered[0]
      ?? workers.find((worker) => isActiveStatus(worker.status))
      ?? workers[0]
      ?? null
  }, [filtered, workers, selectedId])

  // Trigger the browser print dialog once the print portal has rendered.
  useEffect(() => {
    if (!printPayload) return
    const clear = () => setPrintPayload(null)
    window.addEventListener('afterprint', clear)
    const timer = window.setTimeout(() => { window.print() }, 160)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('afterprint', clear)
    }
  }, [printPayload])

  const counts = useMemo(() => ({
    all: workers.length,
    active: workers.filter((worker) => statusCategory(worker.status) === 'active').length,
    pending: workers.filter((worker) => statusCategory(worker.status) === 'pending').length,
    other: workers.filter((worker) => statusCategory(worker.status) === 'other').length,
  }), [workers])

  const projectName = activeProject?.name ?? 'Project'
  const projectCode = activeProject?.code

  const startPrint = (worker: RecordRow) => {
    setPrintPayload({
      data: toCardData(worker, projectName, projectCode),
      provisional: !isActiveStatus(worker.status),
      projectName,
      workerStatus: worker.status,
    })
  }

  const guidance = selected ? statusGuidance(selected.status) : null
  const GuidanceIcon = guidance?.icon ?? CheckCircle2
  const cardData = selected ? toCardData(selected, projectName, projectCode) : null
  const guidanceTone = guidance ? {
    success: 'border-success/30 bg-success-soft/60 text-success',
    warning: 'border-warning/30 bg-warning-soft/60 text-warning',
    critical: 'border-critical/30 bg-critical-soft/60 text-critical',
    neutral: 'border-line bg-surface-2 text-ink-2',
  }[guidance.tone] : ''

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workforce · Digital ID Cards"
        title="Digital ID Cards"
        description="Generate, verify and print premium workforce credentials from live worker records. Only inducted workers with an Active, Inside or Outside status receive a valid site credential — Draft, Pending verification and Suspended profiles stay clearly provisional."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<RefreshCw size={13} className={workersQuery.isFetching ? 'animate-spin' : undefined} />} onClick={() => { void workersQuery.refetch() }} disabled={workersQuery.isFetching}>Refresh</Button>
            <Button variant="primary" size="sm" icon={<UserPlus size={14} />} onClick={() => navigate('worker-registration')}>Register worker</Button>
          </>
        }
      />

      {!activeProject && projectId !== 'all' && (
        <div className="rounded-xl border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-[11.5px] font-semibold text-warning">No active project selected. Choose a project in the top bar to load its workforce.</div>
      )}

      {workersQuery.isLoading && workers.length === 0 ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="surface space-y-2 p-4 lg:col-span-4">{[...Array(5)].map((_, index) => <Skeleton key={index} className="h-16 rounded-xl" />)}</div>
          <div className="surface p-5 lg:col-span-8"><Skeleton className="h-6 w-56" /><Skeleton className="mx-auto mt-6 aspect-[1.586/1] w-full max-w-[520px] rounded-[20px]" /><Skeleton className="mx-auto mt-4 aspect-[1.586/1] w-full max-w-[520px] rounded-[20px]" /></div>
        </div>
      ) : workersQuery.isError && workers.length === 0 ? (
        <ErrorState message={(workersQuery.error as Error).message} onRetry={() => { void workersQuery.refetch() }} />
      ) : workers.length === 0 ? (
        <div className="surface">
          <EmptyState
            icon={<IdCardIcon size={22} />}
            title="No workers registered in this scope yet"
            description={`${projectId === 'all' ? 'No workers exist in any authorised project' : `${projectName} has no worker profiles`}. Register a worker through the eight-step onboarding flow to generate their digital ID card.`}
            action={<Button variant="primary" size="sm" icon={<UserPlus size={13} />} onClick={() => navigate('worker-registration')}>Register worker</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Worker selector */}
          <section className="surface flex min-h-0 flex-col overflow-hidden lg:col-span-4">
            <div className="border-b border-line-soft p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="eyebrow flex items-center gap-1.5"><Users size={12} />Workforce register</div>
                  <h2 className="mt-0.5 font-display text-[15px] font-semibold tracking-tight text-ink">Select a worker</h2>
                </div>
                <span className="font-mono text-[10.5px] font-bold text-ink-3">{filtered.length}/{workers.length}</span>
              </div>
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, ID, contractor, trade…" aria-label="Search workers" className="field h-9 pl-9 pr-8 text-[12.5px]" />
                {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-ink-3 hover:bg-surface-3 hover:text-ink" aria-label="Clear search"><X size={12} /></button>}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {([
                  { id: 'all', label: 'All', count: counts.all },
                  { id: 'active', label: 'Valid credential', count: counts.active },
                  { id: 'pending', label: 'Pending / draft', count: counts.pending },
                  ...(counts.other > 0 ? [{ id: 'other' as const, label: 'Other', count: counts.other }] : []),
                ] as Array<{ id: StatusFilter; label: string; count: number }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    aria-pressed={statusFilter === item.id}
                    className={cn('inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold transition-colors', statusFilter === item.id ? 'border-gold-bright/40 bg-gold-soft text-gold' : 'border-line bg-surface-2 text-ink-2 hover:text-ink')}
                  >
                    {item.label}
                    <span className="font-mono text-[9.5px] opacity-80">{item.count}</span>
                  </button>
                ))}
              </div>
            </div>
            {filtered.length === 0 ? (
              <EmptyState icon={<Search size={20} />} title="No workers match" description="Try a different search or status filter." action={<Button variant="secondary" size="sm" onClick={() => { setSearch(''); setStatusFilter('all') }}>Clear filters</Button>} className="py-8" />
            ) : (
              <ul className="max-h-[620px] divide-y divide-line-soft overflow-y-auto muted-scroll">
                {filtered.map((worker) => {
                  const active = selected?.id === worker.id
                  const cardActive = isActiveStatus(worker.status)
                  return (
                    <li key={worker.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(worker.id)}
                        aria-pressed={active}
                        className={cn('flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors', active ? 'bg-gold-soft/50' : 'hover:bg-surface-2/60')}
                      >
                        <WorkerPortrait name={worker.name} code={worker.code} photoUrl={textMeta(worker, 'photoDataUrl')} className={cn('size-11 shrink-0 border', active ? 'border-gold-bright/50' : 'border-line')} rounded="lg" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[12.5px] font-bold text-ink">{worker.name}</span>
                            {active && <BadgeCheck size={13} className="shrink-0 text-gold" />}
                          </span>
                          <span className="mt-0.5 block truncate font-mono text-[10px] font-bold text-gold">{worker.code}</span>
                          <span className="mt-0.5 block truncate text-[10.5px] text-ink-3">{worker.trade ?? 'General worker'} · {worker.owner}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <Badge tone={cardActive ? 'success' : statusTone(worker.status)} dot>{worker.status}</Badge>
                          {!cardActive && <span className="text-[9px] font-extrabold uppercase tracking-[0.1em] text-warning">Provisional</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="border-t border-line-soft px-3.5 py-2.5 text-[10.5px] leading-snug text-ink-3">
              {projectId === 'all' ? 'Portfolio scope · workers from all authorised projects.' : `Workers registered in ${projectName}.`} Pending verification profiles appear with a provisional label and cannot be issued a valid card.
            </div>
          </section>

          {/* Preview */}
          <section className="min-w-0 lg:col-span-8">
            {selected && cardData && guidance && (
              <div className="space-y-4">
                {/* Status + actions */}
                <div className="surface p-4 sm:p-5">
                  <div className="flex flex-wrap items-start gap-4">
                    <WorkerPortrait name={selected.name} code={selected.code} photoUrl={textMeta(selected, 'photoDataUrl')} className="size-16 shrink-0 border border-line" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold tracking-[0.06em] text-gold">{selected.code}</span>
                        <Badge tone={isActiveStatus(selected.status) ? 'success' : statusTone(selected.status)} dot>{selected.status}</Badge>
                        {!isActiveStatus(selected.status) && <Badge tone="warning" icon={<Lock size={10} />}>Provisional credential</Badge>}
                      </div>
                      <h2 className="mt-1 font-display text-[21px] font-semibold leading-tight tracking-[-0.02em] text-ink">{selected.name}</h2>
                      <p className="mt-0.5 text-[12px] text-ink-2">{selected.trade ?? 'General worker'} · {selected.owner} · {projectName}</p>
                    </div>
                    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                      <Button variant="primary" size="sm" icon={<Printer size={14} />} onClick={() => startPrint(selected)}>{isActiveStatus(selected.status) ? 'Print / Save PDF' : 'Print provisional preview'}</Button>
                      <Button variant="secondary" size="sm" icon={<IdCardIcon size={13} />} onClick={() => openRecord({ id: selected.id, type: 'worker', module: selected.module })}>Open worker record</Button>
                    </div>
                  </div>
                  <div className={cn('mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3', guidanceTone)}>
                    <GuidanceIcon size={16} className="mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold">{guidance.title}</div>
                      <div className="mt-0.5 text-[11.5px] leading-relaxed text-ink-2">{guidance.body}</div>
                    </div>
                  </div>
                </div>

                {/* Card preview */}
                <div className="surface p-4 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="eyebrow">Credential preview</div>
                      <h3 className="mt-0.5 font-display text-[16px] font-semibold tracking-tight text-ink">Front &amp; reverse · 1.586 : 1 · CR80 format</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={isActiveStatus(selected.status) ? 'success' : 'warning'} icon={<ShieldCheck size={11} />}>{isActiveStatus(selected.status) ? 'Valid site credential' : 'Not valid for site access'}</Badge>
                      <Badge tone="neutral">QR · SENTRAVA:WORKER:{selected.code}</Badge>
                    </div>
                  </div>

                  <div className="mx-auto max-w-[540px] space-y-4">
                    <div className="relative">
                      {!isActiveStatus(selected.status) && (
                        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
                          <span className={cn('-rotate-6 rounded-xl border-2 bg-[#0b111c]/75 px-4 py-1.5 text-center text-[11px] font-extrabold uppercase tracking-[0.2em] backdrop-blur-[1px]', /suspended|rejected/i.test(selected.status) ? 'border-critical/80 text-[#F38B8B]' : 'border-warning/80 text-[#F5B69E]')}>
                            {/suspended|rejected/i.test(selected.status) ? 'Access blocked · do not issue' : 'Provisional · pending verification'}
                          </span>
                        </div>
                      )}
                      <div className={cn(!isActiveStatus(selected.status) && 'opacity-90 saturate-[.88]')}><IdCardFront data={cardData} /></div>
                    </div>
                    <div className={cn(!isActiveStatus(selected.status) && 'opacity-90 saturate-[.88]')}><IdCardBack data={cardData} /></div>
                  </div>

                  {/* Credential facts */}
                  <dl className="mt-6 grid gap-x-5 gap-y-3 border-t border-line-soft pt-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><Droplet size={14} /></span>
                      <div className="min-w-0"><dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Blood group</dt><dd className="truncate text-[12px] font-semibold text-ink">{cardData.bloodGroup ?? 'Not recorded'}</dd></div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><Phone size={14} /></span>
                      <div className="min-w-0"><dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Worker contact</dt><dd className="truncate text-[12px] font-semibold text-ink">{cardData.phone ?? 'Not recorded'}</dd></div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><Building2 size={14} /></span>
                      <div className="min-w-0"><dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Employer / contractor</dt><dd className="truncate text-[12px] font-semibold text-ink">{cardData.contractor}</dd></div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><ShieldCheck size={14} /></span>
                      <div className="min-w-0"><dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Credential validity</dt><dd className="truncate text-[12px] font-semibold text-ink">{cardData.validUntil ? formatDate(cardData.validUntil) : 'Not set'}</dd></div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><AlertTriangle size={14} /></span>
                      <div className="min-w-0"><dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Emergency contact</dt><dd className="truncate text-[12px] font-semibold text-ink">{cardData.emergency ?? 'Not recorded'}</dd></div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2"><IdCardIcon size={14} /></span>
                      <div className="min-w-0"><dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Government ID on file</dt><dd className="truncate text-[12px] font-semibold text-ink">{cardData.idNumber ? `•••• ${cardData.idNumber.slice(-4)}` : 'Not recorded'}</dd></div>
                    </div>
                  </dl>
                  <p className="mt-4 text-[10.5px] leading-relaxed text-ink-3">
                    The full government ID number is kept on the back-office worker record only and is not printed on the card. The QR payload encodes only the worker credential reference. To activate a provisional worker, open the worker record and complete the verification and induction workflow.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Print portal — rendered outside the app shell so print CSS shows only the ID card sheet. */}
      {printPayload && createPortal(
        <div id="print-root" style={{ fontFamily: '"Manrope Variable", "Segoe UI", sans-serif' }}>
          <div style={{ padding: '4mm 2mm', color: '#111827' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottom: '2px solid #8DB9F0', paddingBottom: '3mm' }}>
              <div>
                <div style={{ fontFamily: '"Space Grotesk Variable", sans-serif', fontSize: 16, fontWeight: 700, letterSpacing: '0.22em' }}>SENTRA<span style={{ color: '#B8860B' }}>VA</span></div>
                <div style={{ marginTop: 2, fontSize: 7.5, fontWeight: 700, letterSpacing: '0.2em', color: '#6B7280' }}>WORKFORCE DIGITAL IDENTITY</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: '#111827' }}>{printPayload.projectName}</div>
                <div style={{ marginTop: 2, fontSize: 7.5, fontWeight: 700, letterSpacing: '0.12em', color: '#6B7280' }}>CR80 · 85.6 × 53.98 mm · PRINT AT 100% SCALE</div>
              </div>
            </div>

            {printPayload.provisional && (
              <div style={{ marginTop: '4mm', border: '2px solid #B45309', background: '#FEF3C7', color: '#92400E', padding: '2.5mm 4mm', borderRadius: 8, fontSize: 9.5, fontWeight: 800, letterSpacing: '0.08em', textAlign: 'center' }}>
                PROVISIONAL PREVIEW · WORKER STATUS: {printPayload.workerStatus.toUpperCase()} · NOT VALID FOR SITE ACCESS
              </div>
            )}

            <div style={{ width: '85.6mm', margin: '7mm auto 0' }}>
              <IdCardFront data={printPayload.data} style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact', boxShadow: 'none', borderRadius: 12 }} />
              <div style={{ height: '7mm' }} />
              <IdCardBack data={printPayload.data} style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact', boxShadow: 'none', borderRadius: 12 }} />
            </div>

            <div style={{ marginTop: '7mm', textAlign: 'center', fontSize: 8.5, lineHeight: 1.6, color: '#4B5563' }}>
              {printPayload.provisional
                ? 'Provisional preview only. Do not issue this card. Complete independent identity verification and site induction to activate the worker.'
                : 'Valid site credential. Laminate or print on 300 gsm PVC. Access is granted only for the project, trade and validity shown on the card.'}
              <br />
              Serial {printPayload.data.code} · Issued {formatDate(todayISO())} · SENTRAVA · Founded &amp; envisioned by Logesh Kannan
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
