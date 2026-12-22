import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, CheckCircle2, FileText, Info, KeyRound, Loader2, MessageCircle, Phone, RefreshCw,
  Search, Send, Server, ShieldCheck, Sparkles, Users, XCircle,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useApp } from '../lib/app-context'
import { getRecords, getWhatsAppHealth, getWhatsAppStatus, sendWhatsApp } from '../lib/api'
import { useCopyToClipboard, useDebounced } from '../lib/hooks'
import { registerDefinition } from '../lib/registers'
import type { RecordRow, WhatsAppHealth, WhatsAppMessage, WhatsAppSendResponse } from '../lib/types'
import { cn, formatDate, formatRelative, statusTone } from '../lib/utils'
import { Badge, Button, PageHeader } from '../components/ui/primitives'
import { EmptyState, ErrorState, InlineAlert, Skeleton } from '../components/ui/states'
import { useToast } from '../components/ui/toast'

const ENV_SAMPLE = [
  'WHATSAPP_ACCESS_TOKEN=<Meta permanent access token>',
  'WHATSAPP_PHONE_NUMBER_ID=<WhatsApp Business phone number ID>',
  'WHATSAPP_VERIFY_TOKEN=<random verify token shared with Meta>',
  'WHATSAPP_APP_SECRET=<Meta app secret used to sign webhook events>',
  'WHATSAPP_GRAPH_VERSION=v21.0',
  'WHATSAPP_AUTHORIZED_USERS={"919876543210":{"role":"safety_officer","projects":["PR-2026-001"],"name":"Meera S."}}',
].join('\n')

const INBOUND_COMMANDS = [
  { title: 'Ask about a register', example: 'Show observation register', note: 'Answers come from live records the sender’s role may view in their active project. Short follow-ups such as “How many are closed?” keep the register context.' },
  { title: 'Submit a record', example: 'create observation: Edge protection gap | description=Guardrail missing on east edge | priority=High', note: 'Checks create permission, required register fields and project scope. The reply includes the generated reference (for example OBS-2026-067).' },
  { title: 'Switch project', example: 'project PR-2026-014', note: 'Only projects assigned to the sender’s account or WHATSAPP_AUTHORIZED_USERS entry are accepted.' },
]

/** Shown when an AI model answers WhatsApp: staff write normally, in English, Tamil or Tanglish. */
const AGENT_EXAMPLES = [
  { title: 'Just ask', example: 'Any permits expiring today?', note: 'Biggie looks up live records the sender’s role may view and answers in their language (English, Tamil or Tanglish). It remembers the conversation for 12 hours.' },
  { title: 'Report what happened', example: 'Guardrail missing near the Deck 4 stairs, looks high risk', note: 'Biggie drafts the record and shows it back. Nothing is saved until the sender replies YES; NO cancels.' },
  { title: 'Move work forward', example: 'Start work on NCR-2026-014', note: 'Status changes the sender’s role allows are drafted and applied only after YES. Steps that need checklist evidence stay in the app.' },
  { title: 'Change project or start over', example: 'switch to PR-2026-014 · reset', note: '“reset” clears the conversation memory and any draft waiting for YES. The exact “create <register>: …” command still works.' },
]

function phoneLabel(phone: string) {
  return phone ? `+${phone}` : 'Unknown'
}

function MessageRow({ message, onOpenRecord }: { message: WhatsAppMessage; onOpenRecord: (record: { id: string }) => void }) {
  const [expanded, setExpanded] = useState(false)
  const inbound = message.direction === 'inbound'
  const failed = message.status === 'failed'
  const tone = failed ? 'critical' : inbound ? 'info' : message.status === 'sent' ? 'success' : 'neutral'
  const long = message.detail.length > 180
  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cn('grid size-7 shrink-0 place-items-center rounded-lg border', failed ? 'border-critical/25 bg-critical-soft text-critical' : inbound ? 'border-info/25 bg-info-soft text-info' : 'border-success/25 bg-success-soft text-success')}>
          {inbound ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
        </span>
        <span className="text-[11.5px] font-bold text-ink">{inbound ? 'Inbound' : 'Outbound'}</span>
        <span className="font-mono text-[10.5px] text-ink-2">{phoneLabel(message.phone)}</span>
        <Badge tone={tone}>{message.status}</Badge>
        {message.actorId && <span className="truncate text-[10px] text-ink-3">by <span className="font-semibold text-ink-2">{message.actorId}</span></span>}
        {message.projectId && <span className="font-mono text-[9.5px] text-ink-3">{message.projectId}</span>}
        <span className="ml-auto shrink-0 text-[10px] text-ink-3" title={message.createdAt}>{formatRelative(message.createdAt)}</span>
      </div>
      <div className="mt-1.5 flex items-start gap-2 pl-9">
        <p className={cn('min-w-0 flex-1 whitespace-pre-wrap break-words rounded-lg border border-line-soft bg-surface-2/50 px-2.5 py-1.5 text-[11.5px] leading-relaxed', failed ? 'text-critical' : 'text-ink-2', !expanded && 'line-clamp-2')}>{message.detail || '—'}</p>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {long && <button type="button" onClick={() => setExpanded((current) => !current)} className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-ink-3 hover:bg-surface-3 hover:text-ink">{expanded ? 'Less' : 'More'}</button>}
          {message.recordId && <button type="button" onClick={() => onOpenRecord({ id: message.recordId as string })} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-gold hover:bg-gold-soft">Open record <ArrowUpRight size={10} /></button>}
        </div>
      </div>
    </li>
  )
}

/** Is WhatsApp still working at zero cost? Token accepted, Meta delivering here, free replies left this month. */
function WhatsAppHealthPanel({ health, loading, refreshing, onRefresh }: { health?: WhatsAppHealth; loading: boolean; refreshing: boolean; onRefresh: () => void }) {
  if (loading && !health) return <Skeleton className="h-28 rounded-xl" />
  if (!health) return null
  const { meta, freeTier, publicWebhookUrl } = health
  const tokenOk = meta.state === 'ok'
  const deliveringHere = Boolean(tokenOk && publicWebhookUrl && meta.deliveringTo === publicWebhookUrl)
  const percent = Math.min(100, Math.round((freeTier.used / Math.max(1, freeTier.limit)) * 100))
  const nearLimit = freeTier.used >= freeTier.limit * 0.9
  return (
    <div className={cn('rounded-xl border px-3 py-2.5', tokenOk ? 'border-line bg-surface-2/50' : 'border-critical/30 bg-critical-soft/40')}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Free &amp; always-on check</span>
        <button type="button" onClick={onRefresh} disabled={refreshing} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-gold hover:bg-gold-soft disabled:opacity-60">
          <RefreshCw size={11} className={refreshing ? 'animate-spin' : undefined} />Check now
        </button>
      </div>
      <ul className="mt-2 space-y-2 text-[11px] leading-snug text-ink-2">
        <li className="flex items-start gap-2">
          {tokenOk ? <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-success" /> : <XCircle size={13} className="mt-0.5 shrink-0 text-critical" />}
          <span className="min-w-0">
            {tokenOk && <>Meta accepts the access token{meta.number && <> · sending as <span className="font-mono font-semibold text-ink">{meta.number}</span></>}{meta.name && <> ({meta.name})</>}</>}
            {meta.state === 'token_invalid' && <>Meta rejected the access token. Create a never-expiring <b>System User</b> token (Meta Business Settings → Users → System users), put it in <span className="font-mono text-[10px]">.env</span> and restart. <span className="block text-[10px] text-ink-3">{meta.message}</span></>}
            {meta.state === 'unconfigured' && <>Meta credentials are not set in <span className="font-mono text-[10px]">.env</span> yet.</>}
            {(meta.state === 'error' || meta.state === 'unreachable') && <>Could not check Meta right now. <span className="block text-[10px] text-ink-3">{meta.message}</span></>}
          </span>
        </li>
        {tokenOk && meta.testNumber && (
          <li className="flex items-start gap-2">
            <Info size={13} className="mt-0.5 shrink-0 text-info" />
            <span>Meta’s free test number: it only talks to up to 5 phone numbers verified in Meta → WhatsApp → API Setup. Add your own number there for the whole team.</span>
          </li>
        )}
        {tokenOk && (
          <li className="flex items-start gap-2">
            {deliveringHere ? <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-success" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0 text-warning" />}
            <span className="min-w-0 break-words">
              {deliveringHere
                ? 'Meta delivers messages to this PC. The link is updated automatically on every start.'
                : meta.deliveringTo
                  ? <>Meta delivers to <span className="font-mono text-[10px]">{meta.deliveringTo}</span>{publicWebhookUrl ? ' — not this PC’s current link. Restart npm run dev:full to update it.' : '.'}</>
                  : 'Meta has no callback URL yet. Do the one-time webhook setup in the Meta app (WhatsApp → Configuration).'}
            </span>
          </li>
        )}
        <li>
          <div className="flex items-center justify-between gap-2">
            <span>Free replies this month</span>
            <span className={cn('font-mono text-[11px] font-semibold', nearLimit ? 'text-critical' : 'text-ink')}>{freeTier.used.toLocaleString('en-IN')} / {freeTier.limit.toLocaleString('en-IN')}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div className={cn('h-full rounded-full transition-all', nearLimit ? 'bg-critical' : 'bg-success')} style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-ink-3">Meta delivers 1,000 replies a month free per business number. With no payment card on the WhatsApp account, replies just pause after that until {formatDate(freeTier.resetsOn)} — you are never billed. Messages staff send you are always free.</p>
        </li>
      </ul>
    </div>
  )
}

export function WhatsAppCentrePage() {
  const { projectId, context, openRecord, navigate } = useApp()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [copied, copy] = useCopyToClipboard()

  const statusQuery = useQuery({
    queryKey: ['whatsapp-status', projectId],
    queryFn: ({ signal }) => getWhatsAppStatus(signal),
    staleTime: 10_000,
    refetchInterval: 30_000,
  })
  const status = statusQuery.data
  const messages = useMemo(() => status?.messages ?? [], [status])

  const healthQuery = useQuery({
    queryKey: ['whatsapp-health'],
    queryFn: ({ signal }) => getWhatsAppHealth(signal),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  })
  const [healthRefreshing, setHealthRefreshing] = useState(false)
  const refreshHealth = async () => {
    setHealthRefreshing(true)
    try {
      queryClient.setQueryData(['whatsapp-health'], await getWhatsAppHealth(undefined, true))
    } catch {
      toast.error('Could not check Meta right now')
    } finally {
      setHealthRefreshing(false)
    }
  }

  // Composer state
  const [mode, setMode] = useState<'record' | 'custom'>('record')
  const [to, setTo] = useState('')
  const [recordQuery, setRecordQuery] = useState('')
  const debouncedRecordQuery = useDebounced(recordQuery.trim(), 220)
  const [selectedRecord, setSelectedRecord] = useState<RecordRow | null>(null)
  const [intro, setIntro] = useState('SENTRAVA notification')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [lastSent, setLastSent] = useState<WhatsAppSendResponse | null>(null)

  // Log filter state
  const [logFilter, setLogFilter] = useState<'all' | 'inbound' | 'outbound' | 'failed'>('all')

  const recordsQuery = useQuery({
    queryKey: ['wa-share-records', projectId, debouncedRecordQuery],
    queryFn: ({ signal }) => getRecords({ q: debouncedRecordQuery, limit: 12 }, signal),
    enabled: mode === 'record' && !selectedRecord,
    staleTime: 10_000,
  })
  const shareRecords = recordsQuery.data?.records ?? []
  const selectedDefinition = selectedRecord ? registerDefinition(selectedRecord.type) : null

  const counts = useMemo(() => ({
    sent: messages.filter((item) => item.direction === 'outbound' && item.status === 'sent').length,
    failed: messages.filter((item) => item.direction === 'outbound' && item.status === 'failed').length,
    inbound: messages.filter((item) => item.direction === 'inbound').length,
  }), [messages])

  const filteredMessages = useMemo(() => messages.filter((item) => {
    if (logFilter === 'inbound') return item.direction === 'inbound'
    if (logFilter === 'outbound') return item.direction === 'outbound'
    if (logFilter === 'failed') return item.status === 'failed'
    return true
  }), [messages, logFilter])

  const refresh = () => {
    void statusQuery.refetch()
    void queryClient.invalidateQueries({ queryKey: ['wa-share-records'] })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSendError(null)
    setLastSent(null)
    const digits = to.replace(/\D/g, '')
    if (digits.length < 8 || digits.length > 15) { setSendError('Enter a valid WhatsApp number with country code (8–15 digits).'); return }
    if (mode === 'record' && !selectedRecord) { setSendError('Search and choose a record to share.'); return }
    if (mode === 'custom' && !message.trim()) { setSendError('Write a message to send.'); return }
    if (mode === 'custom' && message.length > 4096) { setSendError('WhatsApp text messages must be 4096 characters or fewer.'); return }
    setSending(true)
    try {
      const result = mode === 'record' && selectedRecord
        ? await sendWhatsApp({ to, recordId: selectedRecord.id, intro: intro.trim() || 'SENTRAVA notification' })
        : await sendWhatsApp({ to, message: message.trim() })
      setLastSent(result)
      toast.success('WhatsApp Cloud API accepted the message', `${phoneLabel(result.to)}${result.recordId ? ' · record-linked notification' : ' · custom message'}`)
      if (mode === 'custom') setMessage('')
    } catch (caught) {
      setSendError(caught instanceof Error ? caught.message : 'The message could not be sent.')
    } finally {
      setSending(false)
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-status'] })
      void queryClient.invalidateQueries({ queryKey: ['audit'] })
      void queryClient.invalidateQueries({ queryKey: ['department-summary'] })
    }
  }

  const configured = Boolean(status?.configured)
  const canSend = status?.canSend !== false
  const agent = status?.agent
  const agentOn = Boolean(agent?.enabled)
  const inboundExamples = agentOn ? AGENT_EXAMPLES : INBOUND_COMMANDS

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Communication · WhatsApp Centre"
        title="WhatsApp Centre"
        description="Two-way WhatsApp for authorised staff: record-linked notifications out, and an AI agent that answers questions and drafts records from live, permission-scoped data — through the official WhatsApp Business Cloud API."
        actions={
          <Button variant="secondary" size="sm" icon={<RefreshCw size={13} className={statusQuery.isFetching ? 'animate-spin' : ''} />} onClick={refresh}>Refresh</Button>
        }
      />

      {statusQuery.isError && <ErrorState message={(statusQuery.error as Error).message} onRetry={refresh} />}

      {statusQuery.isLoading && (
        <div className="surface space-y-3 p-5"><Skeleton className="h-5 w-56" /><Skeleton className="h-3 w-full max-w-xl" /><Skeleton className="h-3 w-2/3" /></div>
      )}

      {status && (
        <>
          {/* Connection status */}
          {configured ? (
            <section className="relative overflow-hidden rounded-[1.35rem] border border-success/30 bg-[linear-gradient(120deg,rgba(32,167,121,.12),transparent_55%)] p-4 sm:p-5">
              <div className="flex flex-wrap items-start gap-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-success/30 bg-success-soft text-success"><CheckCircle2 size={21} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">WhatsApp Business Cloud API connected</h2>
                    <Badge tone="success" dot>Live</Badge>
                  </div>
                  <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-ink-2">Outbound sends call Meta’s Cloud API directly. Inbound messages arrive on the signed webhook, are de-duplicated by message ID, shown as read with a typing indicator, and answered only when the sender is authorised.</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-bold text-ink-2">Graph {status.graphVersion}</span>
                    <span className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10.5px] font-bold text-ink-2">Phone ID {status.phoneNumberId}</span>
                    <span className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-bold text-ink-2">{status.authorizedSenders} env sender{status.authorizedSenders === 1 ? '' : 's'}</span>
                    <span className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-bold text-ink-2">{status.registeredPhoneUsers} user phone{status.registeredPhoneUsers === 1 ? '' : 's'}</span>
                    <span className={cn('rounded-lg border px-2.5 py-1 text-[10.5px] font-bold', status.webhookVerifyTokenSet ? 'border-success/25 bg-success-soft text-success' : 'border-warning/25 bg-warning-soft text-warning')}>Verify token {status.webhookVerifyTokenSet ? 'set' : 'missing'}</span>
                    <span className={cn('rounded-lg border px-2.5 py-1 text-[10.5px] font-bold', status.appSecretSet ? 'border-success/25 bg-success-soft text-success' : 'border-warning/25 bg-warning-soft text-warning')}>App secret {status.appSecretSet ? 'set' : 'missing'}</span>
                    {agent && (
                      <span className={cn('inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold', agentOn ? 'border-gold-bright/30 bg-gold-soft text-gold' : 'border-line bg-surface-2 text-ink-2')} title={agent.fallback.length ? `Fallback: ${agent.fallback.join(', ')}` : undefined}>
                        <Sparkles size={11} />{agentOn ? `AI agent · ${agent.label}` : agent.label}
                      </span>
                    )}
                    {Boolean(status.pendingReplies) && <span className="inline-flex items-center gap-1 rounded-lg border border-info/25 bg-info-soft px-2.5 py-1 text-[10.5px] font-bold text-info"><Loader2 size={11} className="animate-spin" />Replying to {status.pendingReplies}</span>}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="relative overflow-hidden rounded-[1.35rem] border border-warning/35 bg-[linear-gradient(120deg,rgba(217,145,42,.14),transparent_60%)] p-4 sm:p-5" role="status">
              <div className="flex flex-wrap items-start gap-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-warning/30 bg-warning-soft text-warning"><AlertTriangle size={21} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-[16px] font-semibold tracking-tight text-ink">WhatsApp Cloud API is not configured on this server</h2>
                    <Badge tone="warning" dot>Unconfigured</Badge>
                  </div>
                  <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-ink-2">
                    No messages are being sent or simulated. Sending returns HTTP 503 and is logged below as <span className="font-semibold text-ink">failed</span>; the webhook rejects requests until signing secrets are set. Add the missing environment variables to the API server process and restart it.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-line bg-surface-2/60 p-3">
                      <div className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-ink-3">Missing for outbound sending</div>
                      <ul className="mt-2 space-y-1.5">
                        {['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'].map((name) => {
                          const missing = status.missing.includes(name)
                          return (
                            <li key={name} className="flex items-center gap-2 font-mono text-[11px] font-semibold text-ink-2">
                              {missing ? <XCircle size={13} className="text-critical" /> : <CheckCircle2 size={13} className="text-success" />}
                              {name}
                              <span className="ml-auto font-sans text-[10px] font-bold text-ink-3">{missing ? 'missing' : 'set'}</span>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-line bg-surface-2/60 p-3">
                      <div className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-ink-3">Inbound webhook security</div>
                      <ul className="mt-2 space-y-1.5">
                        <li className="flex items-center gap-2 font-mono text-[11px] font-semibold text-ink-2">
                          {status.webhookVerifyTokenSet ? <CheckCircle2 size={13} className="text-success" /> : <XCircle size={13} className="text-warning" />}
                          WHATSAPP_VERIFY_TOKEN
                          <span className="ml-auto font-sans text-[10px] font-bold text-ink-3">{status.webhookVerifyTokenSet ? 'set' : 'recommended'}</span>
                        </li>
                        <li className="flex items-center gap-2 font-mono text-[11px] font-semibold text-ink-2">
                          {status.appSecretSet ? <CheckCircle2 size={13} className="text-success" /> : <XCircle size={13} className="text-warning" />}
                          WHATSAPP_APP_SECRET
                          <span className="ml-auto font-sans text-[10px] font-bold text-ink-3">{status.appSecretSet ? 'set' : 'recommended'}</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                  <div className="mt-3 overflow-hidden rounded-xl border border-line bg-[#0A111C]">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
                      <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#8795AA]">Server environment — example</span>
                      <button type="button" onClick={() => void copy(ENV_SAMPLE, 'env').then((ok) => { if (ok) toast.success('Example environment copied') })} className="rounded-md px-2 py-1 text-[10px] font-bold text-[#8DB9F0] hover:bg-white/10">{copied === 'env' ? 'Copied' : 'Copy'}</button>
                    </div>
                    <pre className="muted-scroll overflow-x-auto px-3 py-2.5 font-mono text-[10.5px] leading-relaxed text-[#B9C6D8]">{ENV_SAMPLE}</pre>
                  </div>
                  <p className="mt-2 text-[10.5px] leading-relaxed text-ink-3">Optional: set <code className="rounded bg-surface-3 px-1 py-0.5 font-mono text-[10px] text-ink-2">WHATSAPP_API_BASE_URL</code> to point at a mock or proxy, and <code className="rounded bg-surface-3 px-1 py-0.5 font-mono text-[10px] text-ink-2">WHATSAPP_GRAPH_VERSION</code> to override the default v21.0. Staff can also be authorised by adding a phone number to their account under Users &amp; Access.</p>
                </div>
              </div>
            </section>
          )}

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            {/* Composer */}
            <section className="surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-xl border border-gold-bright/25 bg-gold-soft text-gold"><Send size={16} /></span>
                  <div>
                    <div className="eyebrow">Outbound</div>
                    <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">Send a WhatsApp notification</h2>
                  </div>
                </div>
                <Badge tone={configured ? 'success' : 'warning'}>{configured ? 'Cloud API' : 'Will fail until configured'}</Badge>
              </div>

              {!canSend ? (
                <div className="p-4 sm:p-5">
                  <InlineAlert tone="warning" title="Sending is not permitted for your role">Your role can view the message log for messages you sent, but only non-worker roles can send WhatsApp notifications.</InlineAlert>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-4 p-4 sm:p-5" noValidate>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([['record', 'Share a record', <FileText key="r" size={13} />], ['custom', 'Custom message', <MessageCircle key="c" size={13} />]] as const).map(([value, label, icon]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => { setMode(value); setSendError(null) }}
                        aria-pressed={mode === value}
                        className={cn('inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11.5px] font-bold transition-colors', mode === value ? 'border-gold-bright/45 bg-gold-soft text-gold' : 'border-line bg-surface-2 text-ink-2 hover:border-ink-3/40 hover:text-ink')}
                      >
                        {icon}{label}
                      </button>
                    ))}
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Recipient WhatsApp number</span>
                    <span className="relative block">
                      <Phone size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                      <input value={to} onChange={(event) => setTo(event.target.value)} className="field pl-9 font-mono" placeholder="+91 98765 43210" inputMode="tel" autoComplete="off" aria-label="Recipient WhatsApp number" />
                    </span>
                    <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">Include the country code. 8–15 digits; spaces and “+” are ignored. The recipient must have WhatsApp and, for two-way Q&amp;A, be an authorised sender.</span>
                  </label>

                  {mode === 'record' ? (
                    <div className="space-y-3">
                      <div>
                        <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Record to share</span>
                        {selectedRecord ? (
                          <div className="rounded-xl border border-gold-bright/35 bg-gold-soft/40 p-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[10.5px] font-extrabold text-gold">{selectedRecord.code}</span>
                                  <Badge tone={statusTone(selectedRecord.status)}>{selectedRecord.status}</Badge>
                                  {selectedRecord.priority && <Badge tone="neutral">{selectedRecord.priority}</Badge>}
                                </div>
                                <div className="mt-1 text-[13px] font-bold text-ink">{selectedRecord.name}</div>
                                <div className="mt-0.5 text-[10.5px] text-ink-2">{selectedDefinition?.label ?? selectedRecord.type} · {selectedDefinition?.dateLabel ?? 'Due date'} {formatDate(selectedRecord.date)} · {selectedDefinition?.ownerLabel ?? 'Owner'}: {selectedRecord.owner}</div>
                              </div>
                              <Button size="xs" variant="secondary" onClick={() => { setSelectedRecord(null); setSendError(null) }}>Choose another</Button>
                            </div>
                            <p className="mt-2 text-[10.5px] leading-relaxed text-ink-3">The server composes the WhatsApp message from the live record (register label, reference, title, status, due date, owner and key fields) so it matches the database at send time.</p>
                          </div>
                        ) : (
                          <>
                            <div className="relative">
                              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
                              <input value={recordQuery} onChange={(event) => setRecordQuery(event.target.value)} className="field pl-9" placeholder="Search visible records by title, reference or owner…" aria-label="Search records to share" autoComplete="off" />
                              {recordsQuery.isFetching && <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-ink-3" />}
                            </div>
                            <div className="muted-scroll mt-2 max-h-[228px] space-y-1 overflow-y-auto pr-1">
                              {recordsQuery.isLoading && Array.from({ length: 4 }).map((_, index) => <div key={index} className="rounded-xl border border-line-soft p-2.5"><Skeleton className="h-3 w-2/3" /><Skeleton className="mt-1.5 h-2.5 w-1/3" /></div>)}
                              {recordsQuery.isError && <p className="rounded-xl border border-critical/25 bg-critical-soft px-3 py-2 text-[11.5px] text-critical">{(recordsQuery.error as Error).message}</p>}
                              {!recordsQuery.isLoading && !recordsQuery.isError && shareRecords.length === 0 && (
                                <p className="rounded-xl border border-line-soft bg-surface-2/40 px-3 py-4 text-center text-[11.5px] leading-relaxed text-ink-2">
                                  {projectId === 'all' ? 'Switch to a specific project in the top bar to search its records.' : 'No records your role can view match this search.'}
                                </p>
                              )}
                              {shareRecords.map((record) => (
                                <button
                                  key={record.id}
                                  type="button"
                                  onClick={() => { setSelectedRecord(record); setSendError(null) }}
                                  className="flex w-full items-center gap-2.5 rounded-xl border border-line-soft bg-surface-2/40 px-2.5 py-2 text-left transition-colors hover:border-gold-bright/40 hover:bg-surface-2"
                                >
                                  <span className="grid h-8 min-w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface px-1.5 font-mono text-[9px] font-extrabold text-ink-2">{record.code.split('-')[0]}</span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[12px] font-bold text-ink">{record.name}</span>
                                    <span className="mt-0.5 block truncate font-mono text-[10px] text-ink-3">{record.code} · {registerDefinition(record.type)?.label ?? record.type} · {formatDate(record.date)}</span>
                                  </span>
                                  <Badge tone={statusTone(record.status)}>{record.status}</Badge>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                      <label className="block">
                        <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Intro line</span>
                        <input value={intro} onChange={(event) => setIntro(event.target.value)} maxLength={80} className="field" placeholder="SENTRAVA notification" aria-label="Intro line" />
                        <span className="mt-1.5 block text-[10.5px] text-ink-3">Shown as the bold heading of the message, e.g. “Observation alert” or “Permit expiring today”.</span>
                      </label>
                    </div>
                  ) : (
                    <label className="block">
                      <span className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-[0.13em] text-ink-3"><span>Message</span><span className="font-mono font-semibold normal-case tracking-normal">{message.length} / 4096</span></span>
                      <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={5} maxLength={4096} className="field resize-y leading-relaxed" placeholder="Write the WhatsApp message to send to this number…" aria-label="WhatsApp message" />
                      <span className="mt-1.5 block text-[10.5px] leading-relaxed text-ink-3">Plain text only. Nothing is saved to project records — the send and its delivery result are recorded in the message log and audit trail.</span>
                    </label>
                  )}

                  {sendError && (
                    <InlineAlert tone="critical" title="Message not sent">
                      {sendError}
                      {sendError.toLowerCase().includes('not configured') && <> Configure the Cloud API credentials shown in the status panel above, then try again.</>}
                    </InlineAlert>
                  )}

                  {lastSent && (
                    <div className="rounded-xl border border-success/30 bg-success-soft/60 p-3">
                      <div className="flex flex-wrap items-center gap-2 text-[12px] font-bold text-success"><CheckCircle2 size={14} /> Accepted by WhatsApp Cloud API {lastSent.messageId ? <span className="font-mono text-[10px] font-medium text-ink-3">{lastSent.messageId}</span> : null}</div>
                      <div className="mt-1 text-[10.5px] text-ink-2">To {phoneLabel(lastSent.to)}{lastSent.recordId ? ' · linked to a live record' : ''}. Delivery status is reported by Meta after acceptance.</div>
                      <pre className="muted-scroll mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-surface px-2.5 py-2 text-[11px] leading-relaxed text-ink-2">{lastSent.preview}</pre>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3.5">
                    <span className="text-[10.5px] leading-relaxed text-ink-3">Sends are executed by the API server with the credentials stored there. {configured ? 'Messages are logged with their delivery result.' : 'With credentials missing, the API returns 503 and the attempt is logged as failed.'}</span>
                    <Button type="submit" variant="primary" size="sm" loading={sending} icon={<Send size={13} />}>{sending ? 'Sending…' : 'Send WhatsApp'}</Button>
                  </div>
                </form>
              )}
            </section>

            {/* Webhook & inbound */}
            <section className="surface overflow-hidden">
              <div className="flex items-center gap-2.5 border-b border-line-soft px-4 py-3 sm:px-5">
                <span className="grid size-9 place-items-center rounded-xl border border-info/25 bg-info-soft text-info"><Server size={16} /></span>
                <div>
                  <div className="eyebrow">Inbound</div>
                  <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">Webhook &amp; authorised senders</h2>
                </div>
              </div>
              <div className="space-y-4 p-4 sm:p-5">
                <div className="grid gap-2">
                  <div className="rounded-xl border border-line bg-surface-2/50 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Webhook path</span>
                      <button type="button" onClick={() => void copy(status.webhookPath, 'path').then((ok) => { if (ok) toast.success('Webhook path copied') })} className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-gold hover:bg-gold-soft">{copied === 'path' ? 'Copied' : 'Copy'}</button>
                    </div>
                    <div className="mt-1 break-all font-mono text-[11.5px] font-semibold text-ink">{status.webhookPath}</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-ink-3"><span className="font-mono text-[10px]">GET</span> verifies Meta’s subscribe challenge against WHATSAPP_VERIFY_TOKEN. <span className="font-mono text-[10px]">POST</span> verifies the <span className="font-mono text-[10px]">X-Hub-Signature-256</span> HMAC using WHATSAPP_APP_SECRET before processing. Expose the API over public HTTPS and register the full URL in the Meta app.</p>
                  </div>
                  <div className={cn('rounded-xl border px-3 py-2.5', status.publicWebhookUrl ? 'border-success/30 bg-success-soft/40' : 'border-line bg-surface-2/50')}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Public callback URL</span>
                      {status.publicWebhookUrl && <button type="button" onClick={() => void copy(status.publicWebhookUrl as string, 'public').then((ok) => { if (ok) toast.success('Callback URL copied') })} className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-gold hover:bg-gold-soft">{copied === 'public' ? 'Copied' : 'Copy'}</button>}
                    </div>
                    {status.publicWebhookUrl ? (
                      <>
                        <div className="mt-1 break-all font-mono text-[11.5px] font-semibold text-ink">{status.publicWebhookUrl}</div>
                        <p className="mt-1 text-[10.5px] leading-relaxed text-ink-3">Free Cloudflare quick tunnel to the webhook-only port {status.webhookPort} — no other API route is reachable through it. It changes each time <span className="font-mono text-[10px]">npm run dev:full</span> restarts, and SENTRAVA gives the new link to Meta automatically.</p>
                      </>
                    ) : (
                      <p className="mt-1 text-[10.5px] leading-relaxed text-ink-3">{status.webhookPort ? <>Webhook-only listener on port {status.webhookPort}. Set <span className="font-mono text-[10px]">WHATSAPP_TUNNEL=cloudflared</span> and start <span className="font-mono text-[10px]">npm run dev:full</span> for a free public HTTPS URL.</> : <>Set <span className="font-mono text-[10px]">WHATSAPP_WEBHOOK_PORT</span> and <span className="font-mono text-[10px]">WHATSAPP_TUNNEL=cloudflared</span>, then start <span className="font-mono text-[10px]">npm run dev:full</span> to get a free public HTTPS URL that exposes only the webhook.</>}</p>
                    )}
                  </div>
                  <WhatsAppHealthPanel health={healthQuery.data} loading={healthQuery.isLoading} refreshing={healthRefreshing} onRefresh={() => void refreshHealth()} />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-line bg-surface-2/50 px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3"><Users size={11} />Env senders</div>
                      <div className="mt-1 font-display text-[20px] font-semibold leading-none text-ink">{status.authorizedSenders}</div>
                      <div className="mt-1 text-[10px] leading-snug text-ink-3">Listed in WHATSAPP_AUTHORIZED_USERS</div>
                    </div>
                    <div className="rounded-xl border border-line bg-surface-2/50 px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-ink-3"><KeyRound size={11} />User phones</div>
                      <div className="mt-1 font-display text-[20px] font-semibold leading-none text-ink">{status.registeredPhoneUsers}</div>
                      <div className="mt-1 text-[10px] leading-snug text-ink-3">Active users with a phone in Users &amp; Access{context?.canManageUsers ? <> · <button type="button" onClick={() => navigate('users')} className="font-bold text-gold hover:underline">Manage</button></> : null}</div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-ink-3"><Sparkles size={11} className="text-gold" />{agentOn ? 'Staff can just talk to Biggie' : 'What staff can message'}</div>
                  <ul className="space-y-2">
                    {inboundExamples.map((command) => (
                      <li key={command.title} className="rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5">
                        <div className="text-[11.5px] font-bold text-ink">{command.title}</div>
                        <code className="mt-1 block whitespace-pre-wrap break-words rounded-lg border border-line bg-surface px-2 py-1.5 font-mono text-[10.5px] leading-relaxed text-gold">{command.example}</code>
                        <p className="mt-1.5 text-[10.5px] leading-relaxed text-ink-3">{command.note}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-2">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-success" />
                  <span><span className="font-bold text-ink">Authorisation &amp; isolation.</span> Unknown numbers are refused without exposing data. Each reply is generated from live records visible to the sender’s role and active project only — never another department’s registers. {agentOn ? 'The AI can only read through permission-checked tools and prepare drafts; saving or changing a record always needs the sender’s YES, and any record reference no tool returned is replaced by the rule-based answer. ' : ''}Meta retries with the same message ID are ignored.</span>
                </div>
              </div>
            </section>
          </div>

          {/* Message log */}
          <section className="surface overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-ink-2"><MessageCircle size={16} /></span>
                <div>
                  <div className="eyebrow">Audit-backed log</div>
                  <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">WhatsApp messages</h2>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="success">{counts.sent} sent</Badge>
                <Badge tone={counts.failed ? 'critical' : 'neutral'}>{counts.failed} failed</Badge>
                <Badge tone="info">{counts.inbound} inbound</Badge>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line-soft px-4 py-2.5 sm:px-5">
              {(['all', 'inbound', 'outbound', 'failed'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setLogFilter(filter)}
                  className={cn('rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition-colors', logFilter === filter ? 'bg-gold-soft text-gold' : 'text-ink-2 hover:bg-surface-3 hover:text-ink')}
                >
                  {filter === 'all' ? `All ${messages.length}` : filter === 'failed' ? `Failed ${counts.failed}` : filter === 'inbound' ? `Inbound ${counts.inbound}` : `Outbound ${counts.sent + counts.failed}`}
                </button>
              ))}
              {!context?.isAdmin && <span className="ml-auto flex items-center gap-1 text-[10px] text-ink-3"><Info size={11} />Showing messages you sent or received</span>}
            </div>

            {messages.length === 0 ? (
              <EmptyState
                icon={<MessageCircle size={22} />}
                title="No WhatsApp messages yet"
                description={configured ? 'Send a notification above, or message the business number from an authorised phone to ask about a register or submit a record.' : 'Once the Cloud API is configured, sent notifications and inbound questions will be logged here from the database.'}
              />
            ) : filteredMessages.length === 0 ? (
              <EmptyState icon={<MessageCircle size={20} />} title={`No ${logFilter} messages`} description="Try another filter to see the rest of the log." className="py-7" />
            ) : (
              <ul className="divide-y divide-line-soft">
                {filteredMessages.map((item) => <MessageRow key={item.waMessageId} message={item} onOpenRecord={openRecord} />)}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5 text-[10.5px] text-ink-3 sm:px-5">
              <span>Each row is stored in SQLite with its Meta message ID, direction, status and linked record. Refreshes every 30 seconds.</span>
              <span>Showing {filteredMessages.length} of {messages.length} most recent</span>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
