import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight, Bookmark, Check, Clock3, Cpu, FileBarChart, History, Layers, MessageSquarePlus, Plus, ShieldCheck, Sparkles, Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useApp } from '../lib/app-context'
import { getAiStatus, getDashboard } from '../lib/api'
import { aiCapabilities, savedPrompts } from '../lib/ai-presets'
import { cn, formatRelative, roleLabel } from '../lib/utils'
import { AiChatPanel } from '../components/ai/AiChatPanel'
import { Biggie3D, type Biggie3DModelStatus } from '../components/ai/Biggie3D'
import { BIGGIE_TOPICS } from '../components/ai/biggie-tips'
import type { useAiChat } from '../components/ai/use-ai-chat'
import { Badge, Button } from '../components/ui/primitives'
import { useToast } from '../components/ui/toast'

type Chat = ReturnType<typeof useAiChat>

export function BiggiePage({ chat }: { chat: Chat }) {
  const { projectId, projects, context, navigate, openAI, aiFocus } = useApp()
  const toast = useToast()
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [modelStatus, setModelStatus] = useState<Biggie3DModelStatus>('procedural')
  const biggieModelUrl = (import.meta.env.VITE_BIGGIE_MODEL_URL as string | undefined)?.trim() || null
  const activeProject = projects.find((project) => project.id === projectId)
  const scopeName = projectId === 'all' ? 'All authorised projects' : activeProject?.name ?? 'Active project'
  const role = context?.role ?? 'worker'
  const actorId = context?.actorId ?? 'local-actor'

  const dashboardQuery = useQuery({ queryKey: ['dashboard', projectId], queryFn: ({ signal }) => getDashboard(signal) })
  const aiStatusQuery = useQuery({ queryKey: ['ai-status'], queryFn: ({ signal }) => getAiStatus(signal), staleTime: 60_000 })
  const stats = dashboardQuery.data?.stats
  const aiStatus = aiStatusQuery.data
  const providerConfigured = Boolean(aiStatus?.configured)

  const conversations = chat.conversations
  const activeConversationId = chat.conversationId
  const activeConversation = useMemo(() => conversations.find((item) => item.id === activeConversationId), [conversations, activeConversationId])

  const handleDelete = async (id: string, title: string) => {
    setDeletingId(id)
    try {
      await chat.removeConversation(id)
      toast.success('Conversation deleted', `“${title}” was removed from your history.`)
    } catch (caught) {
      toast.error('Could not delete the conversation', (caught as Error).message)
    } finally {
      setDeletingId(null)
    }
  }

  const startNew = () => {
    chat.setConversationId(null)
    chat.setMessages([])
  }

  const contextMetrics = [
    { label: 'Workforce inside', value: stats ? `${stats.workforceInside}/${stats.totalWorkforce}` : '—' },
    { label: 'Active permits', value: stats ? String(stats.activePermits) : '—' },
    { label: 'Open observations', value: stats ? String(stats.openObservations) : '—' },
    { label: 'Pending approvals', value: stats ? String(stats.pendingApprovals) : '—' },
  ]

  const providerBadge = !aiStatus
    ? 'Checking assistant provider…'
    : providerConfigured
      ? `DeepSeek · ${aiStatus.model} via server proxy`
      : 'Local deterministic engine'

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="eyebrow mb-1.5 flex items-center gap-2 text-gold"><span className="h-px w-5 bg-gold-bright/70" />Intelligence · Biggie</div>
          <h1 className="font-display text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">Biggie Workspace</h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-2">SENTRAVA’s safety companion. Ask questions grounded in live project records, analyse documents, draft new records with confirmation, and listen to replies — in English, தமிழ் or Tanglish.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={providerConfigured ? 'gold' : 'info'} icon={<Sparkles size={11} />}>{providerBadge}</Badge>
          {aiFocus && <Badge tone="info" icon={<Layers size={11} />}>Focused on {aiFocus.label}</Badge>}
          <Button variant="secondary" size="sm" icon={<Plus size={13} />} onClick={startNew}>New conversation</Button>
        </div>
      </div>

      {/* Mobile conversations strip */}
      <details className="surface overflow-hidden lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[12.5px] font-bold text-ink">
          <History size={14} className="text-gold" />
          Previous conversations &amp; saved prompts
          <span className="ml-auto font-mono text-[10.5px] font-semibold text-ink-3">{conversations.length} threads</span>
        </summary>
        <div className="border-t border-line-soft p-3">
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {conversations.length === 0 ? (
              <span className="text-[11.5px] text-ink-2">No previous conversations yet — ask your first question below.</span>
            ) : conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => chat.setConversationId(conversation.id)}
                className={cn('shrink-0 rounded-xl border px-3 py-2 text-left transition-colors', conversation.id === activeConversationId ? 'border-gold-bright/45 bg-gold-soft text-ink' : 'border-line bg-surface-2 text-ink-2')}
              >
                <span className="block max-w-[180px] truncate text-[11.5px] font-bold">{conversation.title}</span>
                <span className="mt-0.5 block text-[9.5px] text-ink-3">{formatRelative(conversation.updatedAt)}</span>
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {savedPrompts.slice(0, 5).map((item) => (
              <button key={item.label} type="button" disabled={chat.sending} onClick={() => void chat.send(item.prompt)} className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-semibold text-ink-2 disabled:opacity-50">{item.label}</button>
            ))}
          </div>
        </div>
      </details>

      <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_300px]">
        {/* Left panel */}
        <aside className="surface hidden min-h-0 flex-col overflow-hidden lg:flex lg:h-[calc(100dvh-205px)] lg:min-h-[540px]">
          <div className="flex items-center justify-between gap-2 border-b border-line-soft px-3.5 py-3">
            <div className="flex items-center gap-2">
              <History size={14} className="text-gold" />
              <span className="text-[12px] font-bold text-ink">Previous conversations</span>
            </div>
            <button type="button" onClick={startNew} className="grid size-7 place-items-center rounded-lg border border-line bg-surface-2 text-ink-2 transition-colors hover:border-gold-bright/40 hover:text-gold" aria-label="New conversation" title="New conversation"><MessageSquarePlus size={14} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto muted-scroll p-2">
            {chat.conversationsLoading ? (
              <div className="space-y-1.5 p-1">{[...Array(4)].map((_, index) => <div key={index} className="skeleton h-12 rounded-xl" />)}</div>
            ) : conversations.length === 0 ? (
              <div className="px-2 py-6 text-center text-[11.5px] leading-relaxed text-ink-2">No conversations yet. Your threads are saved automatically when you ask Biggie a question.</div>
            ) : (
              <ul className="space-y-0.5">
                {conversations.map((conversation) => {
                  const active = conversation.id === activeConversationId
                  return (
                    <li key={conversation.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => chat.setConversationId(conversation.id)}
                        aria-current={active ? 'true' : undefined}
                        className={cn('flex w-full items-start gap-2 rounded-xl px-2.5 py-2 pr-8 text-left transition-colors', active ? 'bg-gold-soft ring-1 ring-gold-bright/30' : 'hover:bg-surface-2')}
                      >
                        <span className="min-w-0 flex-1">
                          <span className={cn('block truncate text-[11.5px] font-bold', active ? 'text-ink' : 'text-ink-2')}>{conversation.title}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-ink-3">
                            <Clock3 size={10} />{formatRelative(conversation.updatedAt)}
                            <span className="rounded bg-surface-3 px-1 py-px font-mono text-[8.5px] font-bold uppercase">{conversation.projectId}</span>
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(conversation.id, conversation.title)}
                        disabled={deletingId === conversation.id}
                        className="absolute right-1.5 top-2 grid size-6 place-items-center rounded-md text-ink-3 opacity-0 transition-all hover:bg-critical-soft hover:text-critical focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-50"
                        aria-label={`Delete conversation ${conversation.title}`}
                        title="Delete conversation"
                      >
                        <Trash2 size={12} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <div className="border-t border-line-soft p-3">
            <div className="mb-2 flex items-center gap-1.5 px-0.5">
              <Bookmark size={12} className="text-gold" />
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-ink-3">Saved prompts</span>
            </div>
            <div className="max-h-[174px] space-y-1 overflow-y-auto muted-scroll pr-0.5">
              {savedPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={chat.sending}
                  onClick={() => void chat.send(item.prompt)}
                  className="flex w-full items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left transition-colors hover:border-line hover:bg-surface-2 disabled:opacity-50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold text-ink-2">{item.label}</span>
                    <span className="block text-[9px] font-bold uppercase tracking-[0.1em] text-ink-3">{item.category}</span>
                  </span>
                  <ArrowRight size={11} className="shrink-0 text-ink-3" />
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Chat workspace */}
        <section className="surface flex h-[calc(100dvh-240px)] min-h-[540px] flex-col overflow-hidden lg:h-[calc(100dvh-205px)]" aria-label="Biggie chat workspace">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-line-soft bg-surface-2/40 px-4 py-3">
            <div className="pointer-events-none relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_28%,#FFFFFF_0%,#E9E8F8_58%,#CFE0F7_100%)] ring-1 ring-gold-bright/45">
              <Biggie3D size={44} view="bust" modelUrl={biggieModelUrl} className="pointer-events-none" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-[14px] font-semibold tracking-tight text-ink">{activeConversation?.title ?? 'New conversation'}</h2>
                {chat.sending && <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-gold">Thinking…</span>}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] text-ink-3">
                <Layers size={11} className="shrink-0" />
                <span className="truncate">Context: {scopeName}</span>
              </div>
            </div>
            <Badge tone="neutral">{activeProject?.code ?? 'ALL'}</Badge>
          </div>
          <AiChatPanel
            chat={chat}
            autoFocus
            emptyHint={
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-ink-2">English</span>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-ink-2">தமிழ் · Tamil</span>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-ink-2">Tanglish</span>
              </div>
            }
          />
        </section>

        {/* Right panel */}
        <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto muted-scroll xl:flex xl:h-[calc(100dvh-205px)] xl:min-h-[540px]">
          <section className="surface shrink-0 overflow-hidden p-4">
            <div className="flex items-center gap-2">
              <Cpu size={13} className="text-gold" />
              <div className="eyebrow">Biggie companion · live 3D</div>
            </div>
            <div className="relative mx-auto mt-3 w-full max-w-[236px]">
              <div className="pointer-events-none absolute inset-x-4 bottom-5 top-4 rounded-[2rem] bg-[radial-gradient(circle_at_50%_30%,var(--gold-soft)_0%,transparent_68%)]" aria-hidden="true" />
              <Biggie3D
                size="full"
                modelUrl={biggieModelUrl}
                onModelStatus={setModelStatus}
                className="relative pointer-events-none"
              />
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <h3 className="font-display text-[15px] font-semibold tracking-tight text-ink">
                {modelStatus === 'glb' ? 'GLB companion active' : modelStatus === 'fallback' ? 'Procedural 3D active' : 'Procedural 3D active'}
              </h3>
              <span className="rounded-full border border-success/25 bg-success-soft px-2 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-success">Three.js · live</span>
            </div>
            <div className="mt-3 space-y-1.5" role="group" aria-label="Ask Biggie about">
              {BIGGIE_TOPICS.map((topic) => {
                const Icon = topic.icon
                return (
                  <button
                    key={topic.label}
                    type="button"
                    disabled={chat.sending}
                    onClick={() => void chat.send(topic.prompt)}
                    className="group flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface-2/60 px-2.5 py-2 text-left transition-colors hover:border-gold-bright/45 hover:bg-gold-soft disabled:opacity-50"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold" aria-hidden="true"><Icon size={14} /></span>
                    <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-ink-2 group-hover:text-ink">{topic.label}</span>
                    <ArrowRight size={12} className="shrink-0 text-ink-3" aria-hidden="true" />
                  </button>
                )
              })}
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-2">
              {modelStatus === 'glb'
                ? 'The configured GLB/GLTF companion is playing its mapped clips: idle, blink, wave, walk, talk, listen, think and celebrate.'
                : modelStatus === 'fallback'
                  ? 'The configured GLB could not be loaded, so Biggie is rendering the live procedural 3D model with smooth state transitions instead.'
                  : 'Biggie is built live in WebGL with Three.js to match the SENTRAVA artwork: a glossy yellow hard hat with the black SENTRAVA mark, a rounded white head with a wrap-around black visor, blue neon eyes and a pink smile that blink, glance and talk, glowing headphones, a hi-vis vest with reflective bands, a yellow cape, white gloves, a SENTRAVA tablet and white safety boots trimmed with yellow light. Around the app he stays in his corner, follows your cursor, turns to look wherever you tap, and asks about the page or section you are working on, with one-tap questions that open the chat. Drag him to move him; “Quiet today” pauses his suggestions.'}
            </p>
            <div className="mt-2.5 rounded-xl border border-line-soft bg-surface-2/50 px-3 py-2 text-[10px] leading-relaxed text-ink-3">
              <span className="font-bold text-ink-2">Asset note:</span> this is an original procedural Three.js build matching the supplied Biggie reference image — no official GLB/GLTF was supplied, so it is not passed off as an official vendor asset. To load a supplied model with named clips, set <code className="rounded bg-surface-3 px-1 py-0.5 font-mono text-[9.5px] text-ink-2">VITE_BIGGIE_MODEL_URL</code> to its GLB/GLTF path.
            </div>
          </section>

          <section className="surface shrink-0 p-4">
            <div className="eyebrow flex items-center gap-1.5"><Layers size={12} className="text-gold" />Project context</div>
            <h3 className="mt-1.5 truncate font-display text-[15px] font-semibold tracking-tight text-ink">{scopeName}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-ink-3">
              <span className="font-mono font-bold text-gold">{activeProject?.code ?? 'PORTFOLIO'}</span>
              <span aria-hidden="true">·</span>
              <span>{roleLabel(role)}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-mono">{actorId}</span>
            </div>
            {projectId === 'all' && (
              <div className="mt-2.5 rounded-lg border border-warning/25 bg-warning-soft/60 px-2.5 py-2 text-[10.5px] leading-snug text-ink-2">Portfolio scope: Biggie answers across all authorised projects and will not propose records until you select one project.</div>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {contextMetrics.map((item) => (
                <div key={item.label} className="rounded-xl border border-line-soft bg-surface-2/40 px-2.5 py-2">
                  <div className="text-[8.5px] font-extrabold uppercase tracking-[0.11em] text-ink-3">{item.label}</div>
                  <div className="mt-0.5 font-display text-[17px] font-semibold leading-none text-ink">{item.value}</div>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[10px] leading-relaxed text-ink-3">Answers cite live records from this project scope. Always verify before acting on safety-critical decisions.</p>
          </section>

          <section className="surface shrink-0 p-4">
            <div className="eyebrow flex items-center gap-1.5"><ShieldCheck size={12} className="text-success" />Provider &amp; memory</div>
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2">
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Answer engine</span>
              <span className="truncate font-mono text-[10.5px] font-bold text-gold" title={aiStatus?.label ?? providerBadge}>{aiStatus?.model ?? '…'}</span>
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-2">
              {providerConfigured
                ? 'Verified live project context is sent from the server to DeepSeek Flash through a secure backend proxy. The API key stays on the server and is never exposed to the browser.'
                : 'No external AI call is made. Answers come from the local deterministic engine grounded in your live project records. Set DEEPSEEK_API_KEY on the server to enable DeepSeek Flash via the secure proxy.'}
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-ink-3">Conversation memory is stored in this workspace’s SQLite database, scoped to your account and project. Never share passwords, keys or personal data in chat.</p>
          </section>

          <section className="surface shrink-0 p-4">
            <div className="eyebrow flex items-center gap-1.5"><ShieldCheck size={12} className="text-success" />Capabilities</div>
            <ul className="mt-2.5 space-y-2">
              {aiCapabilities.map((capability) => (
                <li key={capability} className="flex items-start gap-2 text-[11.5px] leading-snug text-ink-2">
                  <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-success-soft text-success"><Check size={10} strokeWidth={3} /></span>
                  {capability}
                </li>
              ))}
            </ul>
            <div className="mt-3 rounded-xl border border-line-soft bg-surface-2/40 px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-3">
              <span className="font-bold text-ink-2">Approval before action.</span> When you ask Biggie to create a record, it shows a confirmation card. Nothing is saved until you approve it.
            </div>
          </section>

          <section className="surface shrink-0 p-4">
            <div className="eyebrow flex items-center gap-1.5"><FileBarChart size={12} className="text-violet" />Report previews</div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-ink-2">Turn this project’s live data into branded, print-ready reports with PDF and Excel export.</p>
            <ul className="mt-2.5 space-y-1.5 text-[11px]">
              {['Executive Safety & Operations Brief', 'Safety Performance Report', 'Workforce & Induction Report', 'Gate & Access Control Report'].map((title) => (
                <li key={title} className="flex items-center gap-2 rounded-lg border border-line-soft bg-surface-2/40 px-2.5 py-1.5 text-ink-2">
                  <span className="size-1.5 shrink-0 rounded-full bg-gold-bright" aria-hidden="true" />
                  <span className="truncate">{title}</span>
                </li>
              ))}
            </ul>
            <Button variant="secondary" size="sm" className="mt-3 w-full" icon={<ArrowRight size={13} />} onClick={() => navigate('reports')}>Open reports</Button>
            <Button variant="ghost" size="xs" className="mt-1.5 w-full" icon={<Sparkles size={12} className="text-gold" />} onClick={() => openAI('Give me today’s safety briefing')}>Quick brief in the chat drawer</Button>
          </section>
        </aside>
      </div>
    </div>
  )
}
