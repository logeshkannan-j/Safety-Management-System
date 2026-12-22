import { Maximize2, Minus, Plus, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { IconButton } from '../ui/primitives'
import { Tooltip } from '../ui/controls'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog'
import { AiChatPanel } from './AiChatPanel'
import { Biggie3D } from './Biggie3D'
import type { useAiChat } from './use-ai-chat'
import type { PendingPrompt } from '../../lib/app-context'
import { useApp } from '../../lib/app-context'

export function AiDrawer({ open, onOpenChange, chat, pendingPrompt, onConsumePrompt, onOpenWorkspace }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  chat: ReturnType<typeof useAiChat>
  pendingPrompt: PendingPrompt | null
  onConsumePrompt: () => void
  onOpenWorkspace: () => void
}) {
  const { aiFocus } = useApp()
  const sendRef = useRef(chat.send)
  sendRef.current = chat.send
  const consumedRef = useRef<number | null>(null)

  useEffect(() => {
    if (!open || !pendingPrompt) return
    if (consumedRef.current === pendingPrompt.id) return
    consumedRef.current = pendingPrompt.id
    onConsumePrompt()
    void sendRef.current(pendingPrompt.prompt)
  }, [open, pendingPrompt, onConsumePrompt])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="sheet" hideClose className="flex max-w-[560px] flex-col gap-0 p-0" aria-describedby="ai-drawer-desc">
        <DialogHeader className="flex shrink-0 flex-row items-center gap-3 border-b border-line bg-surface px-4 py-3.5 pr-2">
          <div className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_28%,#FFFFFF_0%,#E9E8F8_58%,#CFE0F7_100%)] ring-1 ring-gold-bright/45">
            <Biggie3D size={44} view="bust" className="pointer-events-none" />
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="flex items-center gap-2 text-[15px]">
              Biggie
              <span className="rounded-md bg-gold-soft px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.12em] text-gold">Safety companion</span>
            </DialogTitle>
            <DialogDescription id="ai-drawer-desc" className="truncate">
              {aiFocus ? `Focused on ${aiFocus.label} — answers from live records` : 'Grounded in live records — verify before acting'}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <Tooltip content="New conversation">
              <IconButton label="Start new conversation" onClick={() => chat.setConversationId(null)} className="border border-line"><Plus size={16} /></IconButton>
            </Tooltip>
            <Tooltip content="Maximize to Biggie workspace">
              <IconButton label="Maximize Biggie workspace" onClick={onOpenWorkspace} className="border border-line"><Maximize2 size={15} /></IconButton>
            </Tooltip>
            <Tooltip content="Minimize">
              <IconButton label="Minimize Biggie" onClick={() => onOpenChange(false)} className="border border-line"><Minus size={16} /></IconButton>
            </Tooltip>
            <Tooltip content="Close Biggie">
              <IconButton label="Close Biggie" onClick={() => onOpenChange(false)} className="border border-transparent"><X size={16} /></IconButton>
            </Tooltip>
          </div>
        </DialogHeader>
        <AiChatPanel chat={chat} compact autoFocus={open} />
      </DialogContent>
    </Dialog>
  )
}
