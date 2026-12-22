import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BellRing, Building2, CheckCircle2, Globe2, Info, Lock, RotateCcw, Save, ShieldCheck, Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../lib/app-context'
import { getSettings, updateSettings } from '../lib/api'
import type { OrgSettings } from '../lib/types'
import { roleLabel } from '../lib/utils'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { Switch } from '../components/ui/controls'
import { InlineAlert, ErrorState, Skeleton } from '../components/ui/states'
import { useToast } from '../components/ui/toast'

const ADMIN_ROLES = ['org_admin', 'project_admin']

function TextField({ id, label, value, onChange, disabled, hint, placeholder, type = 'text', min, max, maxLength, mono = false }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  hint?: string
  placeholder?: string
  type?: string
  min?: number
  max?: number
  maxLength?: number
  mono?: boolean
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        min={min}
        max={max}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`field ${mono ? 'font-mono text-[12px]' : ''}`}
      />
      {hint && <p className="mt-1 text-[10.5px] leading-snug text-ink-3">{hint}</p>}
    </div>
  )
}

function SelectField({ id, label, value, onChange, disabled, options, hint }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  options: Array<{ value: string; label: string }>
  hint?: string
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className="field">
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {hint && <p className="mt-1 text-[10.5px] leading-snug text-ink-3">{hint}</p>}
    </div>
  )
}

function ToggleRow({ id, label, description, checked, onChange, disabled }: { id: string; label: string; description: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-line-soft bg-surface-2/40 px-3.5 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-[12.5px] font-bold text-ink">{label}</label>
        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
    </div>
  )
}

export function OrgSettingsPage() {
  const { context, projectId } = useApp()
  const toast = useToast()
  const queryClient = useQueryClient()
  const role = context?.role ?? 'worker'
  const canEdit = ADMIN_ROLES.includes(role)

  const settingsQuery = useQuery({ queryKey: ['settings', projectId], queryFn: ({ signal }) => getSettings(signal) })
  const serverSettings = settingsQuery.data?.settings
  const [form, setForm] = useState<OrgSettings | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (serverSettings && !dirty) setForm(serverSettings)
  }, [serverSettings, dirty])

  const saveMutation = useMutation({
    mutationFn: (next: OrgSettings) => updateSettings(next),
    onSuccess: (response) => {
      queryClient.setQueryData(['settings', projectId], response)
      void queryClient.invalidateQueries({ queryKey: ['settings'] })
      setForm(response.settings)
      setDirty(false)
      setSaveError(null)
      toast.success('Organization settings saved', 'Changes are stored in the local SQLite workspace and applied across the app.')
    },
    onError: (error) => {
      const message = (error as Error).message
      setSaveError(message)
      toast.error('Settings could not be saved', message)
    },
  })

  const initial = useMemo(() => serverSettings ?? null, [serverSettings])
  const changedKeys = useMemo(() => {
    if (!form || !initial) return [] as string[]
    return (Object.keys(initial) as Array<keyof OrgSettings>).filter((key) => form[key] !== initial[key])
  }, [form, initial])

  const update = <K extends keyof OrgSettings>(key: K, value: OrgSettings[K]) => {
    setForm((current) => (current ? { ...current, [key]: value } : current))
    setDirty(true)
    setSaveError(null)
  }

  const reset = () => {
    if (initial) setForm(initial)
    setDirty(false)
    setSaveError(null)
  }

  const save = () => {
    if (!form || !canEdit) return
    const next: OrgSettings = {
      ...form,
      orgName: form.orgName.trim(),
      orgShort: form.orgShort.trim().slice(0, 6).toUpperCase(),
      orgTagline: form.orgTagline.trim(),
      ssoProvider: form.ssoProvider.trim(),
      retentionYears: Math.max(1, Math.min(20, Math.round(Number(form.retentionYears) || 7))),
      sessionTimeout: Math.max(5, Math.min(240, Math.round(Number(form.sessionTimeout) || 30))),
    }
    if (next.orgName.length < 2) { setSaveError('Organization name must be at least 2 characters.'); return }
    if (next.orgShort.length < 1) { setSaveError('Organization short code is required.'); return }
    saveMutation.mutate(next)
  }

  if (settingsQuery.isLoading || (!form && !settingsQuery.isError)) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration · Organization Settings" title="Organization Settings" description="Organization profile, regional formats, security and notification preferences." />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="surface p-5">
              <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-xl" /><div className="space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-56" /></div></div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">{[...Array(4)].map((__, i) => <div key={i} className="space-y-2"><Skeleton className="h-2.5 w-24" /><Skeleton className="h-10 w-full rounded-xl" /></div>)}</div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (settingsQuery.isError || !form) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Administration · Organization Settings" title="Organization Settings" description="Organization profile, regional formats, security and notification preferences." />
        <ErrorState message={(settingsQuery.error as Error)?.message ?? 'Settings could not be loaded.'} onRetry={() => { void settingsQuery.refetch() }} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration · Organization Settings"
        title="Organization Settings"
        description="Organization profile, regional formats, security and notification preferences stored in the local SQLite workspace."
        actions={
          <>
            {dirty ? <Badge tone="warning" dot>{changedKeys.length} unsaved change{changedKeys.length === 1 ? '' : 's'}</Badge> : <Badge tone="success" icon={<CheckCircle2 size={11} />}>Saved</Badge>}
            <Button variant="secondary" size="sm" icon={<RotateCcw size={13} />} onClick={reset} disabled={!dirty || saveMutation.isPending}>Reset</Button>
            <Button variant="primary" size="sm" icon={<Save size={14} />} loading={saveMutation.isPending} disabled={!dirty || !canEdit} onClick={save}>Save changes</Button>
          </>
        }
      />

      {!canEdit && (
        <InlineAlert tone="info" title={`Read-only for your role (${roleLabel(role)})`}>
          Only Organization Admins and Project Admins can change organization settings. You can review the stored values here. The API enforces this rule and will reject updates from other roles.
        </InlineAlert>
      )}
      {saveError && <InlineAlert tone="critical" title="Could not save settings">{saveError}</InlineAlert>}

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Organization profile */}
        <section className="surface p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-gold-bright/25 bg-gold-soft text-gold"><Building2 size={18} /></span>
            <div>
              <div className="eyebrow">Organization profile</div>
              <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">Identity &amp; branding</h2>
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <TextField id="orgName" label="Organization name" value={form.orgName} disabled={!canEdit} onChange={(value) => update('orgName', value)} placeholder="e.g. SENTRAVA Infra Projects" />
            </div>
            <TextField id="orgShort" label="Short code" value={form.orgShort} disabled={!canEdit} onChange={(value) => update('orgShort', value.toUpperCase())} maxLength={6} hint="2–6 characters used on branded headers." mono />
            <TextField id="orgTagline" label="Brand tagline" value={form.orgTagline} disabled={!canEdit} onChange={(value) => update('orgTagline', value)} placeholder="YOUR SITE. YOUR TEAM. YOUR INTELLIGENCE." />
            <SelectField id="region" label="Region" value={form.region} disabled={!canEdit} onChange={(value) => update('region', value)} options={[{ value: 'India', label: 'India' }, { value: 'GCC', label: 'GCC / Middle East' }, { value: 'SEA', label: 'Southeast Asia' }, { value: 'UK', label: 'United Kingdom' }, { value: 'EU', label: 'European Union' }]} />
            <SelectField id="timezone" label="Timezone" value={form.timezone} disabled={!canEdit} onChange={(value) => update('timezone', value)} options={[{ value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST · UTC+5:30)' }, { value: 'Asia/Dubai', label: 'Asia/Dubai (GST · UTC+4)' }, { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT · UTC+8)' }, { value: 'Europe/London', label: 'Europe/London (GMT/BST)' }]} />
            <div className="sm:col-span-2 flex items-start gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 px-3.5 py-3">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-gold" />
              <p className="text-[11px] leading-relaxed text-ink-2"><span className="font-bold text-ink">Brand lock:</span> SENTRAVA wordmark, hard-hat “S” logo mark and "Founded &amp; envisioned by Logesh Kannan" attribution are fixed product identity. Organization name and tagline are printed on report covers and headers.</p>
            </div>
          </div>
        </section>

        {/* Regional formats */}
        <section className="surface p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-info/25 bg-info-soft text-info"><Globe2 size={18} /></span>
            <div>
              <div className="eyebrow">Regional formats</div>
              <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">Locale, dates &amp; data retention</h2>
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <SelectField id="language" label="Workspace language" value={form.language} disabled={!canEdit} onChange={(value) => update('language', value)} options={[{ value: 'en', label: 'English' }, { value: 'ta', label: 'தமிழ் · Tamil' }, { value: 'hi', label: 'हिन्दी · Hindi' }]} hint="Assistant replies can still be requested in Tamil or Tanglish." />
            <SelectField id="dateFormat" label="Date format" value={form.dateFormat} disabled={!canEdit} onChange={(value) => update('dateFormat', value)} options={[{ value: 'DD MMM YYYY', label: 'DD MMM YYYY (16 Dec 2026)' }, { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY (16/12/2026)' }, { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (2026-12-16)' }]} />
            <SelectField id="currency" label="Currency" value={form.currency} disabled={!canEdit} onChange={(value) => update('currency', value)} options={[{ value: 'INR', label: 'INR · Indian Rupee (₹)' }, { value: 'AED', label: 'AED · UAE Dirham' }, { value: 'USD', label: 'USD · US Dollar' }, { value: 'GBP', label: 'GBP · Pound Sterling' }]} />
            <TextField id="retentionYears" label="Record retention (years)" type="number" min={1} max={20} value={String(form.retentionYears)} disabled={!canEdit} onChange={(value) => update('retentionYears', Number(value) || 0)} hint="Retention policy target for audits and incident records." />
          </div>
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 px-3.5 py-3">
            <Info size={15} className="mt-0.5 shrink-0 text-info" />
            <p className="text-[11px] leading-relaxed text-ink-2">Regional formats are stored as organization preferences. Some screens use the browser locale for number and time formatting; reports use this organization profile on the cover.</p>
          </div>
        </section>

        {/* Security */}
        <section className="surface p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-success/25 bg-success-soft text-success"><Lock size={18} /></span>
            <div>
              <div className="eyebrow">Security policy</div>
              <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">Access &amp; session controls</h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5">
            <ToggleRow id="mfaRequired" label="Require multi-factor authentication" description="Policy flag for enterprise identity providers. This local workspace does not enforce sign-in." checked={form.mfaRequired} onChange={(value) => update('mfaRequired', value)} disabled={!canEdit} />
            <ToggleRow id="ssoEnabled" label="Single sign-on (SSO)" description="Marks the organization as intending to use SAML / OIDC federation." checked={form.ssoEnabled} onChange={(value) => update('ssoEnabled', value)} disabled={!canEdit} />
            {form.ssoEnabled && (
              <div className="animate-fade-in">
                <TextField id="ssoProvider" label="SSO identity provider" value={form.ssoProvider} disabled={!canEdit} onChange={(value) => update('ssoProvider', value)} placeholder="e.g. Microsoft Entra ID" hint="Recorded as policy metadata only — no federation is configured in this local build." />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="sessionTimeout" label="Session timeout (minutes)" type="number" min={5} max={240} value={String(form.sessionTimeout)} disabled={!canEdit} onChange={(value) => update('sessionTimeout', Number(value) || 0)} hint="Used as the auto-lock guidance for the workspace lock screen." />
            </div>
          </div>
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft/60 px-3.5 py-3">
            <Lock size={15} className="mt-0.5 shrink-0 text-warning" />
            <p className="text-[11px] leading-relaxed text-ink-2"><span className="font-bold text-ink">Local build notice:</span> SENTRAVA runs on 127.0.0.1 with a single configured local actor. MFA, SSO and session policies are saved preferences and do not provide authentication in this workspace. Use “Lock workspace” in the profile menu to lock the screen on this device.</p>
          </div>
        </section>

        {/* AI & notifications */}
        <section className="surface p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-violet/25 bg-violet-soft text-violet"><BellRing size={18} /></span>
            <div>
              <div className="eyebrow">Intelligence &amp; notifications</div>
              <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">Biggie and alert preferences</h2>
            </div>
          </div>
          <div className="mt-4 space-y-2.5">
            <SelectField id="aiLanguage" label="Default Biggie language" value={form.aiLanguage} disabled={!canEdit} onChange={(value) => update('aiLanguage', value)} options={[{ value: 'auto', label: 'Auto detect from message' }, { value: 'en', label: 'English' }, { value: 'ta', label: 'தமிழ் · Tamil' }, { value: 'tanglish', label: 'Tanglish' }]} hint="The assistant follows each message’s language when set to auto." />
            <ToggleRow id="weeklyDigest" label="Weekly leadership digest" description="Preference flag for a weekly safety and operations summary. Digests are generated on demand from Reports in this local build." checked={form.weeklyDigest} onChange={(value) => update('weeklyDigest', value)} disabled={!canEdit} />
            <ToggleRow id="criticalAlerts" label="Critical alert escalation" description="Highlight critical alerts prominently in the notification centre and command centre." checked={form.criticalAlerts} onChange={(value) => update('criticalAlerts', value)} disabled={!canEdit} />
          </div>
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 px-3.5 py-3">
            <Sparkles size={15} className="mt-0.5 shrink-0 text-gold" />
            <p className="text-[11px] leading-relaxed text-ink-2"><span className="font-bold text-ink">How Biggie answers:</span> by default answers come from the local deterministic engine grounded in live project records; no project data leaves this server. If <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[10px] text-gold">DEEPSEEK_API_KEY</code> is set on the server, Biggie uses a secure server-side DeepSeek proxy to phrase the same verified context. The key is never sent to the browser.</p>
          </div>
        </section>
      </div>

      <div className="surface flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold text-ink">{dirty ? 'You have unsaved changes' : 'All settings are saved'}</div>
          <div className="mt-0.5 text-[10.5px] text-ink-3">Stored in the local SQLite workspace · Last loaded {serverSettings ? 'from the live API' : '—'}{changedKeys.length > 0 ? ` · Pending: ${changedKeys.join(', ')}` : ''}</div>
        </div>
        <Button variant="secondary" size="sm" icon={<RotateCcw size={13} />} onClick={reset} disabled={!dirty || saveMutation.isPending}>Reset</Button>
        <Button variant="primary" size="sm" icon={<Save size={14} />} loading={saveMutation.isPending} disabled={!dirty || !canEdit} onClick={save}>Save changes</Button>
      </div>
    </div>
  )
}
