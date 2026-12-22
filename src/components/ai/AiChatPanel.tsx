import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowUpRight, Check, CheckCircle2, FileText, Layers, Loader2, Mic, MicOff, Paperclip, RefreshCw, Send, ShieldAlert, Sparkles, Square, Volume2, VolumeX, X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useApp } from '../../lib/app-context'
import { savedPrompts, type AiLanguage } from '../../lib/ai-presets'
import { createRecord } from '../../lib/api'
import type { AiMessage, AiProposal, PromptAction, SourceRef } from '../../lib/types'
import { cn, formatTime } from '../../lib/utils'
import { BiggieBadge } from './BiggieBadge'
import { Biggie3D } from './Biggie3D'
import { pulseBiggieMood, setBiggieMood } from './biggie-mood'
import { Button, IconButton } from '../ui/primitives'
import { Tooltip } from '../ui/controls'
import { useToast } from '../ui/toast'
import type { useAiChat } from './use-ai-chat'

type Chat = ReturnType<typeof useAiChat>

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null
  const scope = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

function RichText({ content }: { content: string }) {
  const lines = content.split('\n')
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flush = (key: string) => {
    if (!bullets.length) return
    blocks.push(
      <ul key={key} className="my-1.5 space-y-1">
        {bullets.map((item, index) => (
          <li key={index} className="flex gap-2 text-[12.5px] leading-relaxed text-ink">
            <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-gold-bright" aria-hidden="true" />
            <span className="min-w-0 break-words">{item}</span>
          </li>
        ))}
      </ul>,
    )
    bullets = []
  }
  lines.forEach((raw, index) => {
    const line = raw.trimEnd()
    const trimmed = line.trim()
    if (trimmed.startsWith('•') || trimmed.startsWith('- ')) {
      bullets.push(trimmed.replace(/^[•-]\s*/, ''))
      return
    }
    flush(`list-${index}`)
    if (!trimmed) return
    const boldMatch = trimmed.match(/^\*\*(.+?)\*\*$/)
    if (boldMatch) {
      blocks.push(<p key={index} className="mt-2 text-[12px] font-extrabold uppercase tracking-[0.08em] text-ink-3">{boldMatch[1]}</p>)
      return
    }
    blocks.push(<p key={index} className="my-1 text-[12.5px] leading-relaxed text-ink first:mt-0 break-words">{trimmed}</p>)
  })
  flush('list-final')
  return <div>{blocks}</div>
}

function normalizeSources(raw: unknown): Array<SourceRef & { raw?: string }> {
  if (!Array.isArray(raw)) return []
  return raw.map((item, index) => {
    if (typeof item === 'string') return { id: '', code: item, name: '', module: '', type: '', status: '', raw: item, key: `s-${index}` } as SourceRef & { raw?: string }
    if (item && typeof item === 'object') {
      const source = item as Partial<SourceRef>
      return { id: source.id ?? '', code: source.code ?? '', name: source.name ?? '', module: source.module ?? '', type: source.type ?? '', status: source.status ?? '', dueDate: source.dueDate }
    }
    return { id: '', code: '', name: '', module: '', type: '', status: '' }
  }).filter((source) => source.code || source.name)
}

function ProposalCard({ proposal }: { proposal: AiProposal }) {
  const { projectId, openRecord } = useApp()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [status, setStatus] = useState<'idle' | 'creating' | 'created' | 'error'>('idle')
  const [created, setCreated] = useState<{ id: string; code: string; type: string; module: string; name: string } | null>(null)
  const [error, setError] = useState('')
  const payload = proposal.payload
  const readOnlyScope = projectId === 'all'

  const confirm = async () => {
    if (readOnlyScope) { toast.toast({ title: 'Select a specific project first', description: 'Portfolio scope is read-only. Choose a project, then ask Biggie again or create manually.', variant: 'warning' }); return }
    setStatus('creating'); setError('')
    try {
      const response = await createRecord(payload)
      setCreated({ id: response.record.id, code: response.record.code, type: response.record.type, module: response.record.module, name: response.record.name })
      setStatus('created')
      pulseBiggieMood('salute', 2200)
      toast.success(`${response.record.code} created`, `${response.record.name} saved as a draft record. Workflow checks still apply.`)
      queryClient.invalidateQueries({ queryKey: ['records'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard', projectId] })
      queryClient.invalidateQueries({ queryKey: ['overview', projectId] })
      queryClient.invalidateQueries({ queryKey: ['audit', projectId] })
    } catch (caught) {
      setStatus('error'); setError((caught as Error).message)
    }
  }

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-gold-bright/30 bg-gradient-to-br from-gold-soft to-transparent">
      <div className="flex items-start gap-2.5 border-b border-gold-bright/20 px-3.5 py-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gold-bright text-[#101827]"><ShieldAlert size={14} /></span>
        <div className="min-w-0">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-gold">Approval required · nothing saved yet</div>
          <div className="mt-0.5 text-[12px] font-semibold text-ink">{proposal.label} · {proposal.projectName}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 px-3.5 py-3">
        {[['Type', payload.type.replace(/_/g, ' ')], ['Reference', payload.code], ['Owner', payload.owner], ['Priority', payload.priority ?? 'Medium'], ['Due date', payload.date], ['Status on save', payload.status]].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <div className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-ink-3">{label}</div>
            <div className="truncate text-[12px] font-semibold capitalize text-ink">{value}</div>
          </div>
        ))}
        <div className="col-span-2 min-w-0">
          <div className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-ink-3">Title</div>
          <div className="text-[12.5px] font-semibold text-ink">{payload.name}</div>
        </div>
      </div>
      {status === 'error' && <div className="mx-3.5 mb-2.5 rounded-lg border border-critical/25 bg-critical-soft px-3 py-2 text-[11.5px] text-critical" role="alert">{error}</div>}
      <div className="flex flex-wrap items-center gap-2 border-t border-gold-bright/20 bg-surface/40 px-3.5 py-2.5">
        {status === 'created' && created ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-success"><CheckCircle2 size={14} /> {created.code} saved</span>
            <Button size="sm" variant="secondary" className="ml-auto" icon={<ArrowUpRight size={13} />} onClick={() => openRecord({ id: created.id, type: created.type, module: created.module })}>Open record</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="primary" loading={status === 'creating'} disabled={readOnlyScope} onClick={confirm} icon={<Check size={13} strokeWidth={2.6} />}>Confirm &amp; create draft</Button>
            <span className="text-[10.5px] text-ink-3">{readOnlyScope ? 'Select a project to enable' : 'You can edit details after creation'}</span>
          </>
        )}
      </div>
    </div>
  )
}

function MessageRow({ message, onPrompt, onNavigate, onSourceClick }: { message: AiMessage; onPrompt: (prompt: string) => void; onNavigate: (key: string) => void; onSourceClick: (source: SourceRef) => void }) {
  const meta = message.meta ?? {}
  const sources = normalizeSources(meta.sources)
  const actions: PromptAction[] = Array.isArray(meta.suggestedActions) ? meta.suggestedActions : []
  const proposal = meta.proposal as AiProposal | undefined
  const provider = String(meta.provider ?? '')
  const providerLabel = provider === 'deepseek' ? 'DeepSeek · record-grounded' : provider === 'local' ? 'Local engine · record-grounded' : 'Live project data'

  const isUser = message.role === 'user'

  if (isUser) {
    return (
      <div className="flex justify-end animate-fade-up">
        <div className="max-w-[88%] sm:max-w-[78%]">
          <div className="rounded-2xl rounded-br-md bg-[linear-gradient(135deg,#2F659D,#4C86C5)] px-4 py-2.5 text-[12.5px] leading-relaxed text-white shadow-[0_10px_24px_-16px_rgba(47,101,157,.65)]">
            <div className="whitespace-pre-wrap break-words">{message.content}</div>
          </div>
          <div className="mt-1 pr-1 text-right text-[9.5px] font-medium text-ink-3">{formatTime(message.createdAt)}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-2.5 animate-fade-up sm:gap-3">
      <BiggieBadge size={31} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="font-display text-[12px] font-bold tracking-tight text-ink">Biggie</span>
          <span className="rounded-md bg-surface-3 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-ink-3">{providerLabel}</span>
          <span className="text-[9.5px] text-ink-3">{formatTime(message.createdAt)}</span>
        </div>
        <div className="rounded-2xl rounded-tl-md border border-line bg-surface-2/70 px-3.5 py-3 sm:px-4">
          <RichText content={message.content} />
          {sources.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-2.5">
              <span className="mr-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-3">Sources</span>
              {sources.map((source, index) => source.id ? (
                <button key={`${source.code}-${index}`} type="button" onClick={() => onSourceClick(source)} className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 font-mono text-[10px] font-semibold text-ink-2 transition-colors hover:border-gold-bright/40 hover:text-gold" title={`Open ${source.name || source.code}${source.status ? ` · ${source.status}` : ''}`}>
                  {source.code}<ArrowUpRight size={10} />
                </button>
              ) : (
                <span key={`${source.code}-${index}`} className="inline-flex items-center rounded-lg border border-line bg-surface px-2 py-1 font-mono text-[10px] font-semibold text-ink-2">{source.code}</span>
              ))}
            </div>
          )}
          {proposal && <ProposalCard proposal={proposal} />}
          {actions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {actions.map((action, index) => (
                <button
                  key={`${action.label}-${index}`}
                  type="button"
                  onClick={() => action.action === 'navigate' && action.target ? onNavigate(action.target) : onPrompt(action.prompt ?? action.label)}
                  className="inline-flex items-center gap-1 rounded-full border border-gold-bright/25 bg-gold-soft px-2.5 py-1 text-[11px] font-bold text-gold transition-colors hover:border-gold-bright/50 hover:bg-gold-soft/80"
                >
                  {action.label}<ArrowUpRight size={11} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

interface Attachment { id: string; name: string; kind: 'image' | 'text'; preview?: string; content?: string; size: number }

function Composer({ chat, onSent, autoFocus, compact }: { chat: Chat; onSent?: () => void; autoFocus?: boolean; compact?: boolean }) {
  const { projectId, projects, aiFocus } = useApp()
  const toast = useToast()
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [listening, setListening] = useState(false)
  const [speakOn, setSpeakOn] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const spokenId = useRef<string | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const activeProject = projects.find((project) => project.id === projectId)

  useEffect(() => {
    if (autoFocus) textarea.current?.focus()
  }, [autoFocus])

  useEffect(() => {
    const node = textarea.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(160, node.scrollHeight)}px`
  }, [text])

  useEffect(() => () => {
    recognition.current?.stop()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    setBiggieMood('idle')
  }, [])

  useEffect(() => {
    if (listening) setBiggieMood('listen')
    else if (speaking) setBiggieMood('talk')
    else if (chat.sending) setBiggieMood('think')
    else setBiggieMood('idle')
  }, [listening, speaking, chat.sending])

  const toggleVoiceInput = () => {
    if (listening) { recognition.current?.stop(); setListening(false); return }
    const Ctor = getRecognitionCtor()
    if (!Ctor) { toast.toast({ title: 'Voice input is not available in this browser', description: 'Chrome or Edge supports on-device speech recognition. You can keep typing instead.', variant: 'info' }); return }
    try {
      const instance = new Ctor()
      instance.lang = chat.language === 'ta' ? 'ta-IN' : 'en-IN'
      instance.interimResults = false
      instance.continuous = false
      instance.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? ''
        if (transcript) setText((current) => (current ? `${current} ${transcript}` : transcript))
      }
      instance.onerror = (event) => {
        setListening(false)
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') toast.toast({ title: 'Microphone permission blocked', description: 'Allow microphone access in the browser, or type your question.', variant: 'warning' })
        else if (event.error !== 'aborted' && event.error !== 'no-speech') toast.toast({ title: 'Voice input stopped', description: 'We could not capture speech. Please try again or type your message.', variant: 'info' })
      }
      instance.onend = () => setListening(false)
      recognition.current = instance
      instance.start()
      setListening(true)
    } catch {
      setListening(false)
      toast.toast({ title: 'Voice input could not start', description: 'Check microphone permissions and try again.', variant: 'warning' })
    }
  }

  const speak = useCallback((message: AiMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (window.speechSynthesis.speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const utterance = new SpeechSynthesisUtterance(message.content.replace(/[•*#]/g, ' '))
    const lang = (message.meta?.language as string) || chat.language
    utterance.lang = lang === 'ta' ? 'ta-IN' : 'en-IN'
    utterance.rate = 1
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }, [chat.language])

  const toggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) { toast.toast({ title: 'Voice output is not supported here', description: 'Your browser does not expose speech synthesis. Replies stay readable as text.', variant: 'info' }); return }
    setSpeakOn((current) => {
      if (current) { window.speechSynthesis.cancel(); setSpeaking(false); spokenId.current = null; return false }
      const last = [...chat.messages].reverse().find((message) => message.role === 'assistant')
      spokenId.current = last?.id ?? null
      return true
    })
  }

  useEffect(() => {
    if (!speakOn || chat.sending) return
    const last = chat.messages[chat.messages.length - 1]
    if (last?.role === 'assistant' && spokenId.current !== last.id) {
      spokenId.current = last.id
      speak(last)
    }
  }, [chat.messages, chat.sending, speakOn, speak])

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const next: Attachment[] = []
    for (const file of Array.from(files).slice(0, 4)) {
      if (file.size > 4 * 1024 * 1024) { toast.toast({ title: `${file.name} is larger than 4 MB`, description: 'Choose a smaller file for local analysis.', variant: 'warning' }); continue }
      const isImage = file.type.startsWith('image/')
      const isText = /^(text\/|application\/json)/.test(file.type) || /\.(txt|md|csv|json|log)$/i.test(file.name)
      if (isImage) {
        const preview = await new Promise<string>((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsDataURL(file) })
        next.push({ id: `${file.name}-${Date.now()}`, name: file.name, kind: 'image', preview, size: file.size })
      } else if (isText) {
        const content = await file.text()
        next.push({ id: `${file.name}-${Date.now()}`, name: file.name, kind: 'text', content: content.slice(0, 8000), size: file.size })
      } else {
        toast.toast({ title: `Unsupported file type: ${file.name}`, description: 'Attach images or text documents (.txt, .md, .csv, .json).', variant: 'warning' })
      }
    }
    if (next.length) setAttachments((current) => [...current, ...next].slice(0, 4))
    if (fileInput.current) fileInput.current.value = ''
  }

  const submit = async (value?: string) => {
    const base = (value ?? text).trim()
    if (!base && attachments.length === 0) return
    if (chat.sending) return
    let composed = base
    if (attachments.length) {
      const blocks = attachments.map((item) => item.kind === 'text'
        ? `\n\n[Attached document: ${item.name}]\n${item.content ?? ''}`
        : `\n\n[Image attached: ${item.name} — preview only; describe it in text for analysis]`)
      composed = `${base || 'Please review the attached file in the context of this project.'}${blocks.join('')}`
    }
    setText('')
    setAttachments([])
    onSent?.()
    await chat.send(composed)
  }

  const lastAssistant = [...chat.messages].reverse().find((message) => message.role === 'assistant')

  return (
    <div className={cn('border-t border-line bg-surface/95 backdrop-blur', compact ? 'p-3' : 'p-3 sm:p-4')}>
      {aiFocus ? (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-info/25 bg-info-soft px-2.5 py-1 text-[10.5px] font-bold text-info">
            <Layers size={11} /> Focused on {aiFocus.label}
          </span>
          <span className="truncate text-[10px] font-medium text-ink-3">Answers read live {aiFocus.label} records within your permissions and active project.</span>
        </div>
      ) : null}
      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {attachments.map((item) => (
            <span key={item.id} className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-surface-2 py-1 pl-2 pr-1 text-[11px] font-semibold text-ink-2">
              {item.kind === 'image' && item.preview ? <img src={item.preview} alt="" className="size-7 rounded-md object-cover" /> : <FileText size={14} className="text-gold" />}
              <span className="max-w-[150px] truncate">{item.name}</span>
              <button type="button" onClick={() => setAttachments((current) => current.filter((entry) => entry.id !== item.id))} className="grid size-5 place-items-center rounded-md text-ink-3 hover:bg-surface-3 hover:text-ink" aria-label={`Remove ${item.name}`}><X size={11} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="rounded-2xl border border-line bg-input p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] transition-colors focus-within:border-gold-bright/60 focus-within:shadow-[0_0_0_3px_var(--gold-ring)]">
        <textarea
          ref={textarea}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submit() }
          }}
          rows={1}
          placeholder={listening ? 'Listening… speak your question' : aiFocus ? `Ask about ${aiFocus.label} or any register you can access…` : 'Ask about permits, workforce, observations, NCRs…'}
          className="block max-h-[160px] w-full resize-none bg-transparent px-2.5 pb-1 pt-1.5 text-[13px] leading-relaxed text-ink outline-none placeholder:text-ink-3"
          aria-label="Message Biggie"
        />
        <div className="flex items-center gap-0.5 px-0.5 pt-0.5">
          <input ref={fileInput} type="file" multiple accept="image/*,.txt,.md,.csv,.json,.log" className="hidden" onChange={(event) => void onFiles(event.target.files)} aria-label="Attach file or image" />
          <Tooltip content="Attach document or image">
            <IconButton label="Attach document or image" onClick={() => fileInput.current?.click()} className="size-8 rounded-lg"><Paperclip size={15} /></IconButton>
          </Tooltip>
          <Tooltip content={listening ? 'Stop listening' : 'Ask by voice'}>
            <IconButton label={listening ? 'Stop voice input' : 'Voice input'} onClick={toggleVoiceInput} className={cn('size-8 rounded-lg', listening && 'bg-critical-soft text-critical animate-pulse-soft')} aria-pressed={listening}>
              {listening ? <MicOff size={15} /> : <Mic size={15} />}
            </IconButton>
          </Tooltip>
          <Tooltip content={speakOn ? 'Spoken replies on (click to disable)' : 'Speak replies aloud'}>
            <IconButton label="Toggle spoken replies" onClick={toggleSpeak} className={cn('size-8 rounded-lg', speakOn && 'bg-gold-soft text-gold')} aria-pressed={speakOn}>
              {speakOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </IconButton>
          </Tooltip>
          {speakOn && lastAssistant && (
            <Tooltip content={speaking ? 'Stop reading reply' : 'Read latest reply'}>
              <IconButton label={speaking ? 'Stop reading reply' : 'Read latest reply'} onClick={() => speak(lastAssistant)} className={cn('size-8 rounded-lg', speaking && 'bg-gold-soft text-gold')}>
                {speaking ? <Square size={13} /> : <Volume2 size={15} />}
              </IconButton>
            </Tooltip>
          )}
          <div className="mx-1 h-5 w-px bg-line" />
          <select
            value={chat.language}
            onChange={(event) => chat.setLanguage(event.target.value as AiLanguage)}
            aria-label="Reply language"
            className="h-8 rounded-lg border-0 bg-transparent px-1.5 text-[11px] font-bold text-ink-2 outline-none hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-gold"
          >
            <option value="auto">Auto · EN/தமிழ்</option>
            <option value="en">English</option>
            <option value="ta">தமிழ் Tamil</option>
            <option value="tanglish">Tanglish</option>
          </select>
          <span className="ml-auto hidden truncate px-1 text-[10px] text-ink-3 lg:block">{activeProject ? `Context: ${activeProject.name}` : 'Portfolio context'}</span>
          <Button variant="primary" size="sm" className="ml-1 h-8 shrink-0 rounded-xl px-3" onClick={() => void submit()} disabled={chat.sending || (!text.trim() && attachments.length === 0)} aria-label="Send message">
            {chat.sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[10px] text-ink-3">
        <span aria-live="polite">
          {listening ? <span className="font-semibold text-critical">Listening… speak your question.</span> : chat.sending ? <span className="font-semibold text-gold">Biggie is thinking through live project records…</span> : 'Biggie reads live project records. Verify before acting.'}
        </span>
        <span className="hidden shrink-0 sm:inline">Enter to send · Shift+Enter for a new line</span>
      </div>
    </div>
  )
}

export function AiChatPanel({ chat, compact = false, autoFocus = false, emptyHint, onSuggestionNavigate, onSent }: {
  chat: Chat
  compact?: boolean
  autoFocus?: boolean
  emptyHint?: ReactNode
  onSuggestionNavigate?: (key: string) => void
  onSent?: () => void
}) {
  const { navigate, openRecord, aiFocus } = useApp()
  const scrollRef = useRef<HTMLDivElement>(null)
  const languageRef = useRef(chat.language)
  languageRef.current = chat.language
  const lastAssistantId = useRef<string | null>(null)
  const wasSending = useRef(false)

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [chat.messages.length, chat.sending])

  useEffect(() => {
    const last = chat.messages[chat.messages.length - 1]
    const assistantId = last?.role === 'assistant' ? last.id : null
    if (!chat.sending && wasSending.current && assistantId && assistantId !== lastAssistantId.current) {
      pulseBiggieMood('talk', 2400)
      lastAssistantId.current = assistantId
    } else if (!chat.sending && assistantId && lastAssistantId.current === null) {
      lastAssistantId.current = assistantId
    }
    wasSending.current = chat.sending
  }, [chat.messages, chat.sending])

  const handlePrompt = (prompt: string) => { void chat.send(prompt) }
  const handleNavigate = (key: string) => {
    if (onSuggestionNavigate) onSuggestionNavigate(key)
    else navigate(key)
  }
  const handleSourceClick = (source: SourceRef) => {
    if (source.id) openRecord({ id: source.id, type: source.type, module: source.module })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="muted-scroll min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5" aria-live="polite">
        {chat.messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center py-4 text-center">
            <Biggie3D size={compact ? 104 : 128} className="mb-1" />
            <h3 className="font-display text-lg font-semibold tracking-tight text-ink">Ask Biggie</h3>
            <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-ink-2">SENTRAVA’s safety companion — grounded in live records for the active project scope. English, தமிழ் or Tanglish; type or use voice.</p>
            {aiFocus && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-info/25 bg-info-soft px-2.5 py-1 text-[10.5px] font-bold text-info">
                <Layers size={11} /> Currently showing {aiFocus.label} — ask about this register
              </div>
            )}
            {emptyHint}
            <div className="mt-5 grid w-full gap-1.5 sm:grid-cols-2">
              {savedPrompts.slice(0, compact ? 4 : 6).map((item) => (
                <button key={item.label} type="button" onClick={() => handlePrompt(item.prompt)} className="group flex items-start gap-2 rounded-xl border border-line bg-surface-2/70 px-3 py-2.5 text-left transition-all hover:-translate-y-px hover:border-gold-bright/40 hover:bg-surface-2">
                  <Sparkles size={13} className="mt-0.5 shrink-0 text-ink-3 transition-colors group-hover:text-gold" />
                  <span className="min-w-0">
                    <span className="block text-[12px] font-bold leading-snug text-ink">{item.label}</span>
                    <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">{item.category}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {chat.messages.map((message) => (
              <MessageRow key={message.id} message={message} onPrompt={handlePrompt} onNavigate={handleNavigate} onSourceClick={handleSourceClick} />
            ))}
            {chat.sending && (
              <div className="flex gap-2.5 sm:gap-3">
                <BiggieBadge size={31} className="mt-0.5 animate-pulse-soft" />
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-line bg-surface-2/70 px-3.5 py-3">
                  <span className="flex items-end gap-1" aria-hidden="true">
                    {[0, 1, 2].map((index) => <span key={index} className="size-1.5 rounded-full bg-gold" style={{ animation: 'dot-bounce 1.1s ease-in-out infinite', animationDelay: `${index * 0.14}s` }} />)}
                  </span>
                  <span className="text-[11.5px] font-medium text-ink-2">Reading live project records…</span>
                </div>
              </div>
            )}
            {chat.error && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-critical/25 bg-critical-soft px-3.5 py-2.5 text-[12px] text-critical" role="alert">
                <span className="min-w-0 flex-1">{chat.error}</span>
                <Button size="xs" variant="secondary" icon={<RefreshCw size={11} />} onClick={() => chat.refreshConversations()}>Dismiss</Button>
              </div>
            )}
          </div>
        )}
      </div>

      {chat.messages.length > 0 && !chat.sending && (
        <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-line-soft px-3 py-2 sm:px-4">
          {savedPrompts.slice(0, compact ? 4 : 6).map((item) => (
            <button key={item.label} type="button" onClick={() => handlePrompt(item.prompt)} disabled={chat.sending} className="shrink-0 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-semibold text-ink-2 transition-colors hover:border-gold-bright/40 hover:text-ink disabled:opacity-50">
              {item.label}
            </button>
          ))}
        </div>
      )}

      <Composer chat={chat} onSent={onSent} autoFocus={autoFocus} compact={compact} />
    </div>
  )
}
