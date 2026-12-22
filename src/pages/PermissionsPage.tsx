import { useQuery } from '@tanstack/react-query'
import {
  CheckCircle2, DoorOpen, Info, KeyRound, Layers, Lock, MessageCircle, ShieldAlert, ShieldCheck, UserCog, Users, XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useApp } from '../lib/app-context'
import { getDepartments, getRoles } from '../lib/api'
import { registerCatalog } from '../lib/registers'
import type { RoleCatalogEntry } from '../lib/types'
import { cn, roleLabel } from '../lib/utils'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { ErrorState, Skeleton } from '../components/ui/states'

function policyAllows(policy: string[] | '*' | undefined, type: string): boolean {
  if (!policy) return false
  return policy === '*' || policy.includes(type)
}

function policyCount(policy: string[] | '*' | undefined): number {
  if (!policy) return 0
  return policy === '*' ? Object.keys(registerCatalog).length : policy.length
}

function capabilityChip(label: string, enabled: boolean, detail: string) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold', enabled ? 'border-success/25 bg-success-soft text-success' : 'border-line bg-surface-2 text-ink-3')}>
      {enabled ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
      {label}
      <span className="font-medium opacity-80">· {detail}</span>
    </span>
  )
}

export function PermissionsPage() {
  const { context, projectId, projects, navigate } = useApp()
  const currentRole = context?.role ?? 'org_admin'
  const [previewId, setPreviewId] = useState<string>('')
  const actorId = context?.actorId ?? 'local-actor'
  const activeProject = projects.find((project) => project.id === projectId)
  const scopeName = projectId === 'all' ? 'Portfolio · all authorised projects' : activeProject?.name ?? 'Active project'

  const rolesQuery = useQuery({ queryKey: ['roles'], queryFn: ({ signal }) => getRoles(signal), staleTime: 300_000 })
  const departmentsQuery = useQuery({ queryKey: ['departments'], queryFn: ({ signal }) => getDepartments(signal), staleTime: 300_000 })
  const roles = useMemo(() => rolesQuery.data?.roles ?? [], [rolesQuery.data])
  const departments = useMemo(() => departmentsQuery.data?.departments ?? [], [departmentsQuery.data])
  const departmentLabels = useMemo(() => new Map(departments.map((department) => [department.id, department.label])), [departments])

  const currentRoleEntry = roles.find((role) => role.id === currentRole)
  const previewRole: RoleCatalogEntry | null = roles.find((role) => role.id === (previewId || currentRole)) ?? currentRoleEntry ?? roles[0] ?? null
  const previewRegisterRows = useMemo(() => {
    if (!previewRole) return []
    return Object.entries(registerCatalog)
      .filter(([type]) => policyAllows(previewRole.allowedTypes, type) || policyAllows(previewRole.createTypes, type))
      .map(([type, register]) => ({
        type,
        label: register.label,
        module: register.module,
        department: register.department,
        canView: policyAllows(previewRole.allowedTypes, type),
        canCreate: policyAllows(previewRole.createTypes, type),
      }))
      .sort((a, b) => a.department.localeCompare(b.department) || a.module.localeCompare(b.module) || a.label.localeCompare(b.label))
  }, [previewRole])

  const viewCount = policyCount(previewRole?.allowedTypes)
  const createCount = policyCount(previewRole?.createTypes)
  const isPreviewingOther = Boolean(previewRole && previewRole.id !== currentRole)
  const isSession = context?.authMode === 'session'
  const allowedForRole = currentRoleEntry?.allowedTypes ?? context?.allowedTypes
  const viewableInRole = policyCount(allowedForRole)
  const creatableInRole = policyCount(currentRoleEntry?.createTypes ?? context?.createTypes)

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · User Permissions"
        title="Roles & Permissions"
        description="Role-based access policy enforced by the SENTRAVA API. Inspect what each department role can view and create — the policy preview does not change your current access."
        actions={context?.canManageUsers ? <Button variant="secondary" size="sm" icon={<Users size={13} />} onClick={() => navigate('users')}>Manage users</Button> : undefined}
      />

      {/* Current access */}
      <section className="relative overflow-hidden rounded-[1.35rem] border border-line bg-[linear-gradient(118deg,rgba(141,185,240,.34)_0%,rgba(233,232,248,.92)_48%,rgba(245,182,158,.30)_100%)] p-5 text-ink shadow-[var(--shadow-card)]">
        <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-50" />
        <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full" style={{ background: 'radial-gradient(circle, rgba(141,185,240,.42), transparent 64%)' }} />
        <div className="relative flex flex-wrap items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-gold-bright/35 bg-gold-soft text-gold"><ShieldCheck size={22} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">Current workspace access</div>
            <h2 className="mt-1 font-display text-[20px] font-semibold tracking-tight text-ink sm:text-[23px]">{context?.name ?? roleLabel(currentRole)} <span className="text-ink-3">·</span> <span className="font-mono text-[16px] text-gold">{actorId}</span></h2>
            <p className="mt-1.5 max-w-3xl text-[12px] leading-relaxed text-ink-2">
              {isSession
                ? 'Signed in with a verified session. Each request resolves your role, department and assigned projects on the API server.'
                : 'No session is attached to this request, so the API is using its configured local development actor. Sign in from the account menu to work as a department user.'}{' '}
              Scope: <span className="font-semibold text-ink">{scopeName}</span>. Role-based rules are enforced server-side on create, edit, workflow, gate, WhatsApp, AI and user administration endpoints.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Actor · {actorId}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Role · {context?.roleLabel ?? roleLabel(currentRole)}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Department · {context?.departmentLabel ?? (context?.department ? departmentLabels.get(context.department) ?? context.department : 'All departments')}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Access · {isSession ? 'Verified session' : 'Local dev fallback'}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">Project · {activeProject?.code ?? 'ALL'}</span>
              <span className="rounded-lg border border-line bg-surface/70 px-2.5 py-1 text-[10.5px] font-bold text-ink-2 backdrop-blur">{projects.length} authorised project{projects.length === 1 ? '' : 's'}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {capabilityChip('Registers', viewableInRole > 0, `${viewableInRole} viewable · ${creatableInRole} creatable`)}
              {capabilityChip('Gate operations', Boolean(context?.canUseGate), context?.canUseGate ? 'scan & record' : 'no access')}
              {capabilityChip('WhatsApp send', Boolean(context?.canSendWhatsApp), context?.canSendWhatsApp ? 'notify & reply' : 'read-only')}
              {capabilityChip('User management', Boolean(context?.canManageUsers), context?.canManageUsers ? 'create & edit' : 'admin only')}
              {capabilityChip('Departments', (context?.departments?.length ?? 0) > 0, context?.departments?.length ? context.departments.join(', ') : 'no register scope')}
            </div>
          </div>
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-xl border border-info/25 bg-info-soft px-3.5 py-3 text-[11.5px] leading-relaxed text-ink-2">
        <Info size={15} className="mt-0.5 shrink-0 text-info" />
        <span>
          <span className="font-bold text-info">How access is decided.</span> When <span className="font-mono text-[10.5px]">SENTRAVA_AUTH_REQUIRED=true</span>, every API request must carry a valid session (HttpOnly cookie or Bearer token). Passwords are stored as salted scrypt hashes, session tokens as SHA-256 hashes with automatic expiry, and each request is authorised against the user’s role, department and project list. When sign-in is not enforced, requests fall back to the configured local development actor. {context?.canManageUsers ? 'Create, edit or deactivate accounts under Users & Access.' : 'Your administrator manages accounts under Users & Access.'}
        </span>
      </div>

      {/* Role cards */}
      <section>
        <div className="eyebrow mb-2.5 flex items-center gap-1.5"><Users size={12} />Role directory <span className="font-mono text-[9.5px] font-semibold normal-case tracking-normal text-ink-3">· live from /api/roles</span></div>
        {rolesQuery.isError && <ErrorState message={(rolesQuery.error as Error).message} onRetry={() => { void rolesQuery.refetch() }} compact />}
        {rolesQuery.isLoading && (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => <div key={index} className="surface-flat space-y-2 p-3.5"><Skeleton className="size-9 rounded-xl" /><Skeleton className="h-3 w-2/3" /><Skeleton className="h-2.5 w-1/3" /><Skeleton className="h-2.5 w-full" /></div>)}
          </div>
        )}
        {roles.length > 0 && (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {[...roles].sort((a, b) => Number(b.primary) - Number(a.primary)).map((role) => {
              const selected = previewRole?.id === role.id
              const isCurrent = role.id === currentRole
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setPreviewId(role.id)}
                  aria-pressed={selected}
                  className={cn(
                    'surface-flat flex flex-col p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-gold-bright/40',
                    selected && 'border-gold-bright/50 bg-gold-soft/40 shadow-[0_0_0_1px_var(--gold-ring)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('grid size-9 place-items-center rounded-xl border', selected ? 'border-gold-bright/35 bg-gold-bright text-[#101827]' : 'border-line bg-surface-2 text-ink-2')}><UserCog size={16} /></span>
                    <div className="flex flex-wrap justify-end gap-1">
                      {isCurrent && <Badge tone="gold">You</Badge>}
                      {!role.primary && <Badge tone="neutral">Extended</Badge>}
                      {selected && !isCurrent && <Badge tone="info">Previewing</Badge>}
                    </div>
                  </div>
                  <div className="mt-2.5 text-[12.5px] font-bold text-ink">{role.label}</div>
                  <div className="mt-1 font-mono text-[9.5px] font-semibold text-ink-3">{role.id} · {departmentLabels.get(role.department) ?? role.department}</div>
                  <p className="mt-1.5 line-clamp-3 text-[10.5px] leading-relaxed text-ink-2">{role.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1 pt-1 text-[9.5px] font-bold text-ink-3">
                    <span className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5">{policyCount(role.allowedTypes)} view</span>
                    <span className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5">{policyCount(role.createTypes)} create</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Policy preview */}
      {previewRole && (
        <section className="surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl border border-gold-bright/25 bg-gold-soft text-gold"><Lock size={16} /></span>
              <div>
                <div className="eyebrow">Policy preview</div>
                <h2 className="mt-0.5 font-display text-[16px] font-semibold tracking-tight text-ink">{previewRole.label} <span className="font-mono text-[10.5px] font-medium text-ink-3">· {previewRole.id}</span></h2>
                <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-ink-2">{previewRole.summary}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {isPreviewingOther && <Badge tone="info">Preview only — not your current role</Badge>}
              <Badge tone="neutral">{viewCount} of {Object.keys(registerCatalog).length} registers viewable</Badge>
              <Badge tone="success">{createCount} creatable</Badge>
            </div>
          </div>

          <div className="muted-scroll max-h-[560px] overflow-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-line-soft bg-surface-2 text-[9.5px] uppercase tracking-[0.13em] text-ink-3">
                  <th className="px-4 py-2.5 font-extrabold sm:px-5">Register</th>
                  <th className="px-3 py-2.5 font-extrabold">Department</th>
                  <th className="px-3 py-2.5 font-extrabold">Module</th>
                  <th className="px-3 py-2.5 font-extrabold">View records</th>
                  <th className="px-3 py-2.5 font-extrabold">Create records</th>
                </tr>
              </thead>
              <tbody>
                {previewRegisterRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[12px] text-ink-2 sm:px-5">This role has no register access assigned.</td>
                  </tr>
                )}
                {previewRegisterRows.map((row) => (
                  <tr key={row.type} className="border-b border-line-soft last:border-0 hover:bg-surface-2/40">
                    <td className="px-4 py-2.5 text-[12.5px] font-semibold text-ink sm:px-5">{row.label}</td>
                    <td className="px-3 py-2.5 text-[11px] text-ink-2">{departmentLabels.get(row.department) ?? row.department}</td>
                    <td className="px-3 py-2.5 text-[11px] text-ink-3">{row.module}</td>
                    <td className="px-3 py-2.5"><PermissionMark allowed={row.canView} allowedLabel="Allowed" /></td>
                    <td className="px-3 py-2.5"><PermissionMark allowed={row.canCreate} allowedLabel="Allowed" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line-soft px-4 py-2.5 text-[10.5px] leading-relaxed text-ink-3 sm:px-5">
            Viewing and creating are enforced on the server from the same policies shown here. Records can only be edited while they are in an editable status (for example Draft, Scheduled, Planned, Pending) by roles permitted to create that register type; everything else moves through controlled workflow transitions with evidence and reasons.
          </div>
        </section>
      )}

      {departments.length > 0 && (
        <section>
          <div className="eyebrow mb-2 flex items-center gap-1.5"><Layers size={12} />Department register ownership</div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {departments.map((department) => (
              <div key={department.id} className={cn('surface-flat p-3', !department.accessible && 'opacity-60')}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-ink">{department.label}</span>
                  {department.accessible ? <Badge tone="success">Accessible</Badge> : <Badge tone="neutral">Restricted</Badge>}
                </div>
                <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-ink-2">{department.description}</p>
                <div className="mt-1.5 text-[10px] font-semibold text-ink-3">{department.registers.length} register{department.registers.length === 1 ? '' : 's'}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Safeguards */}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <section className="surface p-4">
          <span className="grid size-9 place-items-center rounded-xl border border-info/25 bg-info-soft text-info"><Layers size={16} /></span>
          <h3 className="mt-3 font-display text-[14.5px] font-semibold tracking-tight text-ink">Project scoping</h3>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-2">Each request carries the active project in the <span className="font-mono text-[10.5px]">x-project-id</span> header. The API only returns records for permitted projects, and the <span className="font-mono text-[10.5px]">all</span> portfolio scope is read-only for every mutation — gate movements, record creation, workflow transitions and settings updates all require a specific project.</p>
        </section>
        <section className="surface p-4">
          <span className="grid size-9 place-items-center rounded-xl border border-warning/25 bg-warning-soft text-warning"><ShieldAlert size={16} /></span>
          <h3 className="mt-3 font-display text-[14.5px] font-semibold tracking-tight text-ink">Approval &amp; self-approval separation</h3>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-2">Workflow transitions check the actor’s role against each action (for example, permit approval is limited to authorized roles) and require the evidence listed for that step. A record’s creator or submitter cannot also approve or verify the same record — a second actor must complete the step.</p>
        </section>
        <section className="surface p-4">
          <span className="grid size-9 place-items-center rounded-xl border border-success/25 bg-success-soft text-success"><MessageCircle size={16} /></span>
          <h3 className="mt-3 font-display text-[14.5px] font-semibold tracking-tight text-ink">Department isolation on WhatsApp &amp; AI</h3>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-2">AI answers and WhatsApp replies are generated only from records the sender’s role and active project may see — never another department’s confidential registers. Inbound WhatsApp webhooks must carry a valid Meta HMAC signature, come from an authorised number linked to a user account, and duplicate message IDs are ignored. Unconfigured credentials return an honest error; messages are never simulated.</p>
        </section>
        <section className="surface p-4">
          <span className="grid size-9 place-items-center rounded-xl border border-gold-bright/25 bg-gold-soft text-gold"><KeyRound size={16} /></span>
          <h3 className="mt-3 font-display text-[14.5px] font-semibold tracking-tight text-ink">Sessions &amp; local development</h3>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-2">Sessions live in an HttpOnly cookie and a hashed bearer token with automatic expiry. Without <span className="font-mono text-[10.5px]">SENTRAVA_AUTH_REQUIRED=true</span>, requests fall back to the local development actor configured with:</p>
          <div className="mt-2.5 space-y-1 rounded-xl border border-line-soft bg-surface-2/50 p-2.5 font-mono text-[10px] leading-relaxed text-ink-2">
            <div>SENTRAVA_DEV_ACTOR_ID=<span className="text-gold">priya.hse</span></div>
            <div>SENTRAVA_DEV_ROLE=<span className="text-gold">safety_manager</span></div>
            <div>SENTRAVA_DEV_PROJECTS=<span className="text-gold">PR-2026-001,PR-2026-014</span></div>
          </div>
        </section>
      </div>

      <p className="flex items-start gap-2 px-1 text-[10.5px] leading-relaxed text-ink-3">
        <DoorOpen size={13} className="mt-0.5 shrink-0" />
        <span>Gate operations, workflow role checks, register permissions, session verification and WhatsApp signatures are enforced by <span className="font-mono">server/access.mjs</span>, <span className="font-mono">server/identity.mjs</span>, <span className="font-mono">server/workflows.mjs</span>, <span className="font-mono">server/whatsapp.mjs</span> and the API route handlers — not only hidden in this interface. The policy shown here is loaded live from the API.</span>
      </p>
    </div>
  )
}

function PermissionMark({ allowed, allowedLabel }: { allowed: boolean; allowedLabel: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[11.5px] font-semibold', allowed ? 'text-success' : 'text-ink-3')}>
      {allowed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
      {allowed ? allowedLabel : 'Not permitted'}
    </span>
  )
}
