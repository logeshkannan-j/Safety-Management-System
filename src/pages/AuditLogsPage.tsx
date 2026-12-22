import { useQuery } from '@tanstack/react-query'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { Activity, ArrowDownLeft, ArrowUpRight, RefreshCw, ScrollText, ShieldAlert, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useApp } from '../lib/app-context'
import { getAudit } from '../lib/api'
import type { AuditEvent, GateEvent } from '../lib/types'
import { cn, evidenceLabel, exportCsv, formatDate, formatDateTime, formatRelative, formatTime, humanizeAction, roleLabel, statusTone, titleCase } from '../lib/utils'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { DataTable } from '../components/ui/data-table'
import { Tabs } from '../components/ui/tabs'
import { ErrorState, TableSkeleton } from '../components/ui/states'
import { useToast } from '../components/ui/toast'

type AuditTab = 'workflow' | 'gate'

export function AuditLogsPage() {
  const { projectId, projects, openRecord } = useApp()
  const toast = useToast()
  const activeProject = projects.find((project) => project.id === projectId)
  const [tab, setTab] = useState<AuditTab>('workflow')
  const [actionFilter, setActionFilter] = useState('all')
  const [resultFilter, setResultFilter] = useState('all')

  const auditQuery = useQuery({ queryKey: ['audit', projectId], queryFn: ({ signal }) => getAudit(signal) })
  const events = useMemo(() => auditQuery.data?.events ?? [], [auditQuery.data])
  const gateEvents = useMemo(() => auditQuery.data?.gateEvents ?? [], [auditQuery.data])

  const actions = useMemo(() => Array.from(new Set(events.map((event) => event.action))).sort(), [events])
  const filteredEvents = useMemo(() => events.filter((event) => actionFilter === 'all' || event.action === actionFilter), [events, actionFilter])
  const filteredGate = useMemo(() => gateEvents.filter((event) => resultFilter === 'all' || event.result === resultFilter), [gateEvents, resultFilter])

  const deniedCount = gateEvents.filter((event) => event.result === 'Denied').length
  const actorCount = new Set(events.map((event) => event.actorId)).size

  const openEventRecord = (event: AuditEvent) => {
    if (event.recordId) openRecord({ id: event.recordId, module: event.module })
  }

  const workflowColumns = useMemo<LegacyColumnDef<AuditEvent, any>[]>(() => [
    {
      accessorKey: 'createdAt', header: 'When', size: 148,
      cell: ({ row }) => (
        <div>
          <div className="whitespace-nowrap font-mono text-[10.5px] font-semibold text-ink-2">{formatDateTime(row.original.createdAt)}</div>
          <div className="mt-0.5 text-[10px] text-ink-3">{formatRelative(row.original.createdAt)}</div>
        </div>
      ),
    },
    {
      id: 'record', header: 'Record', size: 230,
      accessorFn: (row) => `${row.recordCode ?? ''} ${row.recordName ?? ''} ${row.module ?? ''}`,
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[260px]">
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); openEventRecord(row.original) }}
            disabled={!row.original.recordId}
            className="font-mono text-[10.5px] font-bold text-gold hover:underline disabled:no-underline"
          >
            {row.original.recordCode ?? 'Record'}
          </button>
          <div className="mt-0.5 truncate text-[12px] font-semibold text-ink">{row.original.recordName ?? '—'}</div>
          <div className="truncate text-[10px] text-ink-3">{row.original.module ?? ''}</div>
        </div>
      ),
    },
    {
      accessorKey: 'action', header: 'Action', size: 160,
      cell: ({ row }) => <span className="text-[12px] font-semibold text-ink">{humanizeAction(row.original.action)}</span>,
    },
    {
      id: 'transition', header: 'Transition', size: 200,
      accessorFn: (row) => `${row.fromStatus} ${row.toStatus}`,
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge tone={statusTone(row.original.fromStatus)}>{row.original.fromStatus}</Badge>
          <span className="text-ink-3" aria-hidden="true">→</span>
          <Badge tone={statusTone(row.original.toStatus)}>{row.original.toStatus}</Badge>
        </div>
      ),
    },
    {
      accessorKey: 'actorId', header: 'Actor', size: 160,
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[160px]">
          <div className="truncate font-mono text-[11px] font-semibold text-ink">{row.original.actorId}</div>
          <div className="truncate text-[10px] text-ink-3">{roleLabel(row.original.actorRole)}</div>
        </div>
      ),
    },
    {
      id: 'reason', header: 'Reason / evidence', size: 240,
      accessorFn: (row) => `${row.reason} ${Object.keys(row.evidence ?? {}).join(' ')}`,
      cell: ({ row }) => {
        const evidenceKeys = Object.keys(row.original.evidence ?? {})
        return (
          <div className="min-w-0 max-w-[280px]">
            {row.original.reason && <div className="line-clamp-2 text-[11.5px] leading-snug text-ink-2">{row.original.reason}</div>}
            {evidenceKeys.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {evidenceKeys.slice(0, 3).map((key) => <span key={key} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[9.5px] font-semibold text-ink-3" title={evidenceLabel(key)}>{evidenceLabel(key)}</span>)}
                {evidenceKeys.length > 3 && <span className="text-[9.5px] font-bold text-ink-3">+{evidenceKeys.length - 3} more</span>}
              </div>
            )}
            {!row.original.reason && evidenceKeys.length === 0 && <span className="text-[11px] text-ink-3">—</span>}
          </div>
        )
      },
    },
  ], [])

  const gateColumns = useMemo<LegacyColumnDef<GateEvent, any>[]>(() => [
    {
      accessorKey: 'createdAt', header: 'When', size: 140,
      cell: ({ row }) => (
        <div>
          <div className="whitespace-nowrap font-mono text-[10.5px] font-semibold text-ink-2">{formatTime(row.original.createdAt)}</div>
          <div className="mt-0.5 text-[10px] text-ink-3">{formatDate(row.original.createdAt)}</div>
        </div>
      ),
    },
    {
      accessorKey: 'code', header: 'Credential', size: 130,
      cell: ({ row }) => (
        <div>
          <div className="font-mono text-[11px] font-bold text-gold">{row.original.code}</div>
          <div className="text-[10px] text-ink-3">{titleCase(row.original.kind)}</div>
        </div>
      ),
    },
    {
      accessorKey: 'name', header: 'Holder', size: 170,
      cell: ({ row }) => <span className="block max-w-[180px] truncate text-[12px] font-semibold text-ink">{row.original.name || '—'}</span>,
    },
    {
      accessorKey: 'direction', header: 'Movement', size: 100,
      cell: ({ row }) => (
        <span className={cn('inline-flex items-center gap-1 text-[11.5px] font-bold', row.original.direction === 'IN' ? 'text-success' : 'text-info')}>
          {row.original.direction === 'IN' ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}{row.original.direction}
        </span>
      ),
    },
    {
      accessorKey: 'gate', header: 'Gate / method', size: 150,
      accessorFn: (row) => `${row.gate} ${row.method}`,
      cell: ({ row }) => <span className="whitespace-nowrap text-[11.5px] text-ink-2">{row.original.gate} · {row.original.method}</span>,
    },
    {
      accessorKey: 'result', header: 'Result', size: 108,
      cell: ({ row }) => <Badge tone={row.original.result === 'Denied' ? 'critical' : 'success'} dot>{row.original.result}</Badge>,
    },
    {
      accessorKey: 'detail', header: 'Detail', size: 260,
      cell: ({ row }) => <span className="block max-w-[320px] text-[11.5px] leading-snug text-ink-2">{row.original.detail || '—'}</span>,
    },
  ], [])

  const exportWorkflow = (rows: AuditEvent[]) => {
    exportCsv(`sentrava-audit-workflow-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((event) => ({
      Timestamp: event.createdAt, Record: event.recordCode ?? '', RecordName: event.recordName ?? '', Module: event.module ?? '',
      Action: event.action, From: event.fromStatus, To: event.toStatus, Actor: event.actorId, Role: event.actorRole, Reason: event.reason,
      Evidence: Object.keys(event.evidence ?? {}).join('; '),
    })))
    toast.success(`Exported ${rows.length} workflow event${rows.length === 1 ? '' : 's'}`, 'CSV file downloaded to your device.')
  }

  const exportGate = (rows: GateEvent[]) => {
    exportCsv(`sentrava-audit-gate-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((event) => ({
      Timestamp: event.createdAt, Code: event.code, Kind: event.kind, Holder: event.name, Direction: event.direction, Gate: event.gate,
      Method: event.method, Result: event.result, Detail: event.detail, Project: event.projectId ?? '',
    })))
    toast.success(`Exported ${rows.length} gate event${rows.length === 1 ? '' : 's'}`, 'CSV file downloaded to your device.')
  }

  const refresh = () => { void auditQuery.refetch() }
  const scopeName = projectId === 'all' ? 'All authorised projects' : activeProject?.name ?? 'Active project'

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · Audit Logs"
        title="Audit Logs"
        description={`Immutable trail of workflow transitions, gate movements and denied attempts for ${scopeName}. Every entry is recorded by the API with actor, role, time and reason.`}
        actions={<Button variant="secondary" size="sm" icon={<RefreshCw size={13} className={auditQuery.isFetching ? 'animate-spin' : undefined} />} onClick={refresh} disabled={auditQuery.isFetching}>Refresh</Button>}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Workflow events', value: events.length, hint: 'Record transitions in scope', icon: Activity, tone: 'border-gold-bright/25 bg-gold-soft text-gold' },
          { label: 'Gate register events', value: gateEvents.length, hint: 'Entries, exits and denials', icon: ScrollText, tone: 'border-info/25 bg-info-soft text-info' },
          { label: 'Denied gate attempts', value: deniedCount, hint: 'Blocked credentials and passes', icon: ShieldAlert, tone: deniedCount > 0 ? 'border-critical/25 bg-critical-soft text-critical' : 'border-success/25 bg-success-soft text-success' },
          { label: 'Distinct workflow actors', value: actorCount, hint: 'People or services who acted', icon: Users, tone: 'border-violet/25 bg-violet-soft text-violet' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="surface flex items-center gap-3 p-4">
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl border', item.tone)}><Icon size={17} /></span>
              <div className="min-w-0">
                <div className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3">{item.label}</div>
                <div className="font-display text-[22px] font-semibold leading-tight text-ink">{item.value}</div>
                <div className="truncate text-[10.5px] text-ink-2">{item.hint}</div>
              </div>
            </div>
          )
        })}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          value={tab}
          onValueChange={(id) => setTab(id as AuditTab)}
          tabs={[
            { id: 'workflow', label: 'Workflow & record events', count: events.length, icon: <Activity size={13} /> },
            { id: 'gate', label: 'Gate register', count: gateEvents.length, icon: <ScrollText size={13} /> },
          ]}
        />
      </div>

      {auditQuery.isLoading && !auditQuery.data ? (
        <TableSkeleton rows={8} />
      ) : auditQuery.isError && !auditQuery.data ? (
        <ErrorState message={(auditQuery.error as Error).message} onRetry={refresh} />
      ) : tab === 'workflow' ? (
        <DataTable<AuditEvent>
          key="workflow"
          tableId="audit-workflow"
          data={filteredEvents}
          columns={workflowColumns}
          getRowId={(row) => row.id}
          enableSelection={false}
          searchPlaceholder="Search by record, action, actor, reason or evidence…"
          onExport={exportWorkflow}
          exportLabel="Export CSV"
          onRowClick={openEventRecord}
          emptyTitle="No workflow events in this scope"
          emptyDescription="Submitting, approving, verifying or closing records will write events to this audit trail."
          filters={
            <select value={actionFilter} onChange={(event) => setActionFilter(event.target.value)} className="field h-9 w-auto min-w-[160px] py-0 text-[12px]" aria-label="Filter by action">
              <option value="all">All actions</option>
              {actions.map((action) => <option key={action} value={action}>{humanizeAction(action)}</option>)}
            </select>
          }
        />
      ) : (
        <DataTable<GateEvent>
          key="gate"
          tableId="audit-gate"
          data={filteredGate}
          columns={gateColumns}
          getRowId={(row) => row.id}
          enableSelection={false}
          searchPlaceholder="Search by credential, holder, gate, method or detail…"
          onExport={exportGate}
          exportLabel="Export CSV"
          emptyTitle="No gate events in this scope"
          emptyDescription="Scan a credential in the Gate Terminal to record the first gate movement."
          filters={
            <select value={resultFilter} onChange={(event) => setResultFilter(event.target.value)} className="field h-9 w-auto min-w-[140px] py-0 text-[12px]" aria-label="Filter by result">
              <option value="all">All results</option>
              <option value="Granted">Granted</option>
              <option value="Denied">Denied</option>
            </select>
          }
        />
      )}

      <p className="px-1 text-[10.5px] leading-relaxed text-ink-3">
        Audit entries are append-only in the local SQLite datastore. Workflow events capture record transitions with actor, role, reason and evidence; gate events capture every permitted movement and logged denied attempt. Gate events shown here follow the active project scope and recent gate register window.
      </p>
    </div>
  )
}
