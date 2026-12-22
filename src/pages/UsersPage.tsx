import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Building2, Check, KeyRound, Pencil, Plus, RefreshCw, Search, ShieldCheck, UserCheck, UserRound, Users, UserX,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useApp } from '../lib/app-context'
import { createUser, getDepartments, getRoles, getUsers, updateUser } from '../lib/api'
import type { RoleCatalogEntry, UpdateUserInput, UserAccount } from '../lib/types'
import { cn, formatRelative, roleLabel } from '../lib/utils'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { KpiCard } from '../components/ui/kpi-card'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/ui/states'
import { useToast } from '../components/ui/toast'

const inputClass = 'field'
const labelClass = 'mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.13em] text-ink-3'

function projectSummary(projectIds: string[] | '*', projectNames: Map<string, string>): string {
  if (projectIds === '*') return 'All projects'
  if (!projectIds.length) return 'No projects'
  if (projectIds.length <= 2) return projectIds.map((id) => projectNames.get(id) ?? id).join(', ')
  return `${projectIds.length} projects`
}

function UserFormDialog({ open, onClose, user, roles, departmentOptions, projects, onSaved }: {
  open: boolean
  onClose: () => void
  user: UserAccount | null
  roles: RoleCatalogEntry[]
  departmentOptions: Array<{ id: string; label: string }>
  projects: Array<{ id: string; code: string; name: string }>
  onSaved: (user: UserAccount, created: boolean) => void
}) {
  const editing = Boolean(user)
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState('safety_officer')
  const [department, setDepartment] = useState('safety')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [allProjects, setAllProjects] = useState(true)
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [active, setActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setPassword('')
    setShowPassword(false)
    if (user) {
      setUsername(user.username)
      setDisplayName(user.name)
      setRole(user.role)
      setDepartment(user.department)
      setPhone(user.phone || '')
      setAllProjects(user.projectIds === '*')
      setSelectedProjects(Array.isArray(user.projectIds) ? user.projectIds : [])
      setActive(user.active)
    } else {
      setUsername('')
      setDisplayName('')
      setRole('safety_officer')
      setDepartment('safety')
      setPhone('')
      setAllProjects(false)
      setSelectedProjects(projects[0] ? [projects[0].id] : [])
      setActive(true)
    }
  }, [open, user, projects])

  const roleInfo = roles.find((entry) => entry.id === role)
  const changeRole = (nextRole: string) => {
    setRole(nextRole)
    const nextInfo = roles.find((entry) => entry.id === nextRole)
    if (nextInfo) setDepartment(nextInfo.department)
  }
  const toggleProject = (id: string) => {
    setSelectedProjects((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!displayName.trim()) { setError('Display name is required.'); return }
    if (!editing && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,40}$/.test(username.trim())) { setError('Username must be 3–41 characters using letters, numbers, dots, underscores or hyphens.'); return }
    if (!editing && password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (editing && password && password.length < 8) { setError('The new password must be at least 8 characters.'); return }
    if (!allProjects && selectedProjects.length === 0) { setError('Select at least one project, or choose all projects.'); return }
    setSaving(true)
    try {
      const projectIds: string[] | '*' = allProjects ? '*' : selectedProjects
      if (user) {
        const patch: UpdateUserInput = { displayName: displayName.trim(), role, department, phone: phone.trim(), projectIds, active }
        if (password) patch.password = password
        const result = await updateUser(user.id, patch)
        onSaved(result.user, false)
      } else {
        const result = await createUser({ username: username.trim().toLowerCase(), displayName: displayName.trim(), role, department, password, phone: phone.trim(), projectIds, active })
        onSaved(result.user, true)
      }
    } catch (caught) {
      setError((caught as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !saving) onClose() }}>
      <DialogContent variant="wide" className="max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${user?.name}` : 'Add department user'}</DialogTitle>
          <DialogDescription>{editing ? 'Update role, department, project scope, WhatsApp phone or password. Changes apply immediately to new requests.' : 'Create an account for a colleague. They can sign in immediately and only see registers and projects permitted for their role.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate>
          <DialogBody className="space-y-4">
            {error && <InlineAlert tone="critical" title="Could not save user">{error}</InlineAlert>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Username</span>
                <input value={username} onChange={(event) => setUsername(event.target.value)} disabled={editing} className={cn(inputClass, 'font-mono', editing && 'opacity-60')} placeholder="e.g. safety.officer2" autoComplete="off" spellCheck={false} />
              </label>
              <label className="block">
                <span className={labelClass}>Display name</span>
                <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} className={inputClass} placeholder="Full name" autoComplete="off" />
              </label>
              <label className="block">
                <span className={labelClass}>Role</span>
                <select value={role} onChange={(event) => changeRole(event.target.value)} className={inputClass}>
                  {roles.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.label}{entry.primary ? '' : ' (extended)'}</option>
                  ))}
                </select>
                {roleInfo && <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">{roleInfo.summary}</span>}
              </label>
              <label className="block">
                <span className={labelClass}>Department</span>
                <select value={department} onChange={(event) => setDepartment(event.target.value)} className={inputClass}>
                  {departmentOptions.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
                <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">Controls which department dashboards and registers the role owns.</span>
              </label>
              <label className="block sm:col-span-2">
                <span className={labelClass}>WhatsApp phone number <span className="font-semibold normal-case tracking-normal text-ink-3">(optional)</span></span>
                <input value={phone} onChange={(event) => setPhone(event.target.value)} className={cn(inputClass, 'font-mono')} placeholder="+91 98765 43210" inputMode="tel" autoComplete="off" />
                <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">Include country code. When set, messages from this number on the verified WhatsApp Business account are answered as this user, within their role permissions and projects.</span>
              </label>
            </div>

            <fieldset>
              <legend className={labelClass}>Project access</legend>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface-2/50 px-3 py-2.5 text-[12px] font-semibold text-ink">
                <input type="checkbox" checked={allProjects} onChange={(event) => setAllProjects(event.target.checked)} className="size-4 accent-[var(--gold-bright)]" />
                <span className="flex-1">All projects <span className="font-normal text-ink-3">— current and any added later</span></span>
                {allProjects && <Badge tone="gold">Full portfolio</Badge>}
              </label>
              {!allProjects && (
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {projects.map((project) => {
                    const checked = selectedProjects.includes(project.id)
                    return (
                      <label key={project.id} className={cn('flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-[12px] transition-colors', checked ? 'border-gold-bright/40 bg-gold-soft/60 text-ink' : 'border-line bg-surface-2/40 text-ink-2 hover:border-ink-3/40')}>
                        <input type="checkbox" checked={checked} onChange={() => toggleProject(project.id)} className="size-4 accent-[var(--gold-bright)]" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 font-semibold"><span className="font-mono text-[10px] text-ink-3">{project.code}</span><span className="truncate">{project.name}</span></span>
                        </span>
                        {checked && <Check size={13} className="shrink-0 text-gold" />}
                      </label>
                    )
                  })}
                </div>
              )}
              <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">Users only see records and gate data for their assigned projects. Leaving every project unchecked is rejected.</span>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>{editing ? 'Reset password' : 'Password'}</span>
                <span className="relative block">
                  <input value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? 'text' : 'password'} className={cn(inputClass, 'pr-16')} placeholder={editing ? 'Leave blank to keep current' : 'At least 8 characters'} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[10.5px] font-bold text-ink-2 hover:bg-surface-3 hover:text-ink">{showPassword ? 'Hide' : 'Show'}</button>
                </span>
                <span className="mt-1.5 flex items-center gap-1 text-[10.5px] text-ink-3"><KeyRound size={11} />Stored as a salted scrypt hash, never in plain text.</span>
              </label>
              {editing && (
                <div>
                  <span className={labelClass}>Account status</span>
                  <label className="flex h-[38px] cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface-2/50 px-3 text-[12px] font-semibold text-ink">
                    <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} className="size-4 accent-[var(--gold-bright)]" />
                    Active — can sign in and use assigned registers
                  </label>
                  <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">Deactivating an account immediately ends its sessions and blocks sign-in.</span>
                </div>
              )}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" loading={saving} icon={editing ? <Check size={13} /> : <Plus size={13} />}>{editing ? 'Save changes' : 'Create user'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function UsersPage() {
  const { context, projects, navigate } = useApp()
  const queryClient = useQueryClient()
  const toast = useToast()
  const canManage = Boolean(context?.canManageUsers)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [deptFilter, setDeptFilter] = useState('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null)

  const usersQuery = useQuery({ queryKey: ['users'], queryFn: ({ signal }) => getUsers(signal), enabled: canManage, staleTime: 15000 })
  const rolesQuery = useQuery({ queryKey: ['roles'], queryFn: ({ signal }) => getRoles(signal), enabled: canManage, staleTime: 300000 })
  const departmentsQuery = useQuery({ queryKey: ['departments'], queryFn: ({ signal }) => getDepartments(signal), enabled: canManage, staleTime: 300000 })

  const users = useMemo(() => usersQuery.data?.users ?? [], [usersQuery.data])
  const roles = useMemo(() => rolesQuery.data?.roles ?? [], [rolesQuery.data])
  const departmentCatalog = useMemo(() => departmentsQuery.data?.departments ?? [], [departmentsQuery.data])

  const departmentOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const dept of departmentCatalog) map.set(dept.id, dept.label)
    for (const role of roles) if (!map.has(role.department)) map.set(role.department, role.department.replace(/\b\w/g, (char) => char.toUpperCase()))
    for (const user of users) if (!map.has(user.department)) map.set(user.department, user.departmentLabel || user.department)
    return [...map.entries()].map(([id, label]) => ({ id, label }))
  }, [departmentCatalog, roles, users])

  const projectNames = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects])
  const roleName = (id: string) => roles.find((entry) => entry.id === id)?.label ?? roleLabel(id)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false
      if (deptFilter !== 'all' && user.department !== deptFilter) return false
      if (!q) return true
      return [user.name, user.username, user.roleLabel, user.departmentLabel, user.phone].some((value) => value?.toLowerCase().includes(q))
    })
  }, [users, search, roleFilter, deptFilter])

  const stats = useMemo(() => ({
    total: users.length,
    active: users.filter((user) => user.active).length,
    withPhone: users.filter((user) => Boolean(user.phone)).length,
    departments: new Set(users.map((user) => user.department)).size,
  }), [users])

  const openCreate = () => { setEditingUser(null); setDialogOpen(true) }
  const openEdit = (user: UserAccount) => { setEditingUser(user); setDialogOpen(true) }
  const onSaved = (user: UserAccount, created: boolean) => {
    setDialogOpen(false)
    setEditingUser(null)
    toast.success(created ? `${user.name} can now sign in` : `${user.name} updated`, created ? `${user.roleLabel} · ${user.departmentLabel}${user.phone ? ` · WhatsApp ${user.phone}` : ''}` : 'Role, project scope and status changes apply to new requests immediately.')
    void queryClient.invalidateQueries({ queryKey: ['users'] })
    void queryClient.invalidateQueries({ queryKey: ['department-summary'] })
    void queryClient.invalidateQueries({ queryKey: ['audit'] })
  }

  if (!canManage) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration · Users & Access" title="Users & Departments" description="Create and manage department accounts, roles, project assignments and WhatsApp phone links." />
        <div className="surface">
          <EmptyState icon={<ShieldCheck size={22} />} title="Administrator access required" description="Only Organization Admin and Project Admin roles can view or manage user accounts. Contact your administrator if you need a new account or a scope change. Your current role permissions are listed under User Permissions." action={<Button variant="secondary" size="sm" onClick={() => navigate('user-permissions')}>View role policy</Button>} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · Users & Access"
        title="Users & Departments"
        description="Department accounts with server-enforced roles, project scope and optional WhatsApp phone numbers. Sign-ins, scope changes and password resets are recorded in the audit trail."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<RefreshCw size={13} className={usersQuery.isFetching ? 'animate-spin' : ''} />} onClick={() => { void usersQuery.refetch() }}>Refresh</Button>
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openCreate}>Add user</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Total accounts" value={stats.total} icon={<Users size={16} />} tone="gold" hint={`${stats.departments} department${stats.departments === 1 ? '' : 's'}`} loading={usersQuery.isLoading} />
        <KpiCard label="Active accounts" value={stats.active} icon={<UserCheck size={16} />} tone="success" hint={`${stats.total - stats.active} deactivated`} loading={usersQuery.isLoading} />
        <KpiCard label="WhatsApp-linked phones" value={stats.withPhone} icon={<KeyRound size={16} />} tone="info" hint="Can message the webhook as themselves" loading={usersQuery.isLoading} />
        <KpiCard label="Roles available" value={roles.length || '—'} icon={<ShieldCheck size={16} />} tone="violet" hint="Defined on the API server" loading={rolesQuery.isLoading} />
      </div>

      <section className="surface overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, username, role, phone…" className="field h-9 w-full pl-8" aria-label="Search users" />
          </div>
          <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="field h-9 w-auto min-w-[150px]" aria-label="Filter by role">
            <option value="all">All roles</option>
            {roles.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
          </select>
          <select value={deptFilter} onChange={(event) => setDeptFilter(event.target.value)} className="field h-9 w-auto min-w-[150px]" aria-label="Filter by department">
            <option value="all">All departments</option>
            {departmentOptions.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
          </select>
        </div>

        {usersQuery.isError && <div className="p-4"><ErrorState message={(usersQuery.error as Error).message} onRetry={() => { void usersQuery.refetch() }} compact /></div>}

        {usersQuery.isLoading && (
          <div className="divide-y divide-line-soft">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 px-4 py-3.5 sm:px-5"><Skeleton className="size-9 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-40" /><Skeleton className="h-2.5 w-56" /></div><Skeleton className="h-6 w-24 rounded-full" /></div>
            ))}
          </div>
        )}

        {!usersQuery.isLoading && !usersQuery.isError && (
          <>
            <div className="hidden border-b border-line-soft bg-surface-2/40 px-4 py-2 text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3 md:grid md:grid-cols-[minmax(0,1.45fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto] md:items-center md:gap-3 sm:px-5">
              <span>User</span><span>Role &amp; department</span><span>WhatsApp phone</span><span>Project scope</span><span className="text-right">Actions</span>
            </div>
            {filtered.length === 0 ? (
              <EmptyState icon={<Users size={22} />} title={users.length === 0 ? 'No accounts yet' : 'No users match those filters'} description={users.length === 0 ? 'Add the first department user to get started.' : 'Try clearing the search or choosing another role or department.'} action={users.length > 0 ? <Button size="sm" variant="secondary" onClick={() => { setSearch(''); setRoleFilter('all'); setDeptFilter('all') }}>Clear filters</Button> : undefined} />
            ) : (
              <ul className="divide-y divide-line-soft">
                {filtered.map((user) => {
                  const isSelf = context?.user?.id === user.id
                  return (
                    <li key={user.id} className="grid gap-2 px-4 py-3 transition-colors hover:bg-surface-2/40 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto] md:items-center md:gap-3 sm:px-5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full border', user.active ? 'border-gold-bright/30 bg-gold-soft text-gold' : 'border-line bg-surface-3 text-ink-3')}>
                          {user.active ? <UserRound size={16} /> : <UserX size={16} />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[12.5px] font-bold text-ink">{user.name}</span>
                            {isSelf && <Badge tone="gold">You</Badge>}
                            {!user.active && <Badge tone="neutral">Deactivated</Badge>}
                          </div>
                          <div className="truncate font-mono text-[10.5px] text-ink-3">{user.username}{user.lastLoginAt ? ` · last signed in ${formatRelative(user.lastLoginAt)}` : ' · never signed in'}</div>
                        </div>
                      </div>
                      <div className="min-w-0 md:pr-2">
                        <div className="truncate text-[11.5px] font-semibold text-ink-2">{roleName(user.role)}</div>
                        <div className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] text-ink-3"><Building2 size={10} className="shrink-0" />{user.departmentLabel || user.department}</div>
                      </div>
                      <div className="min-w-0">
                        {user.phone ? <span className="font-mono text-[11px] text-ink-2">{user.phone}</span> : <span className="text-[10.5px] text-ink-3">Not linked</span>}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-ink-2">{projectSummary(user.projectIds, projectNames)}</span>
                      </div>
                      <div className="flex items-center justify-start gap-1.5 md:justify-end">
                        <Button size="xs" variant="secondary" icon={<Pencil size={11} />} onClick={() => openEdit(user)}>Edit</Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5 text-[10.5px] text-ink-3 sm:px-5">
              <span>Showing {filtered.length} of {users.length} accounts</span>
              <span>Passwords are hashed with scrypt and never returned by the API.</span>
            </div>
          </>
        )}
      </section>

      {roles.length > 0 && (
        <section className="surface overflow-hidden">
          <div className="border-b border-line-soft px-4 py-3 sm:px-5">
            <div className="eyebrow">Role reference</div>
            <h2 className="mt-0.5 font-display text-[15px] font-semibold tracking-tight text-ink">Standard department roles</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-2">Assigned on the API server. Each role unlocks a fixed set of registers and actions; adjust a user’s role here or inspect the full policy on User Permissions.</p>
          </div>
          <div className="grid gap-px bg-line-soft sm:grid-cols-2 xl:grid-cols-4">
            {roles.filter((entry) => entry.primary).map((entry) => (
              <div key={entry.id} className="bg-surface px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-bold text-ink">{entry.label}</span>
                  {entry.id === context?.role && <Badge tone="gold">Your role</Badge>}
                </div>
                <div className="mt-0.5 font-mono text-[9.5px] font-semibold text-ink-3">{entry.id}</div>
                <p className="mt-1.5 text-[10.5px] leading-relaxed text-ink-2">{entry.summary}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <UserFormDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditingUser(null) }}
        user={editingUser}
        roles={roles}
        departmentOptions={departmentOptions}
        projects={projects}
        onSaved={onSaved}
      />
    </div>
  )
}
