import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { aiChat, getConversation, getConversations } from '../../lib/api'
import type { AiLanguage } from '../../lib/ai-presets'
import type { AiMessage, Conversation } from '../../lib/types'

function makeTempUserMessage(content: string): AiMessage {
  return { id: `local-${Date.now()}`, role: 'user', content, meta: {}, createdAt: new Date().toISOString() }
}

export function useAiChat(options: { conversationId?: string | null; onConversationChange?: (id: string | null) => void; focusType?: string | null; enabled?: boolean } = {}) {
  const { conversationId: externalId, onConversationChange, focusType, enabled = true } = options
  const queryClient = useQueryClient()
  const [internalId, setInternalId] = useState<string | null>(externalId ?? null)
  const conversationId = externalId !== undefined ? externalId : internalId
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [language, setLanguage] = useState<AiLanguage>('auto')
  const loadedId = useRef<string | null>(null)

  const setConversationId = useCallback((id: string | null) => {
    loadedId.current = null
    setMessages([])
    setError(null)
    if (externalId !== undefined) onConversationChange?.(id)
    else setInternalId(id)
  }, [externalId, onConversationChange])

  const conversationsQuery = useQuery({ queryKey: ['ai-conversations'], queryFn: ({ signal }) => getConversations(signal), enabled })
  const conversations = conversationsQuery.data?.conversations ?? []

  const conversationQuery = useQuery({
    queryKey: ['ai-conversation', conversationId],
    queryFn: ({ signal }) => getConversation(conversationId as string, signal),
    enabled: enabled && Boolean(conversationId),
    staleTime: 0,
  })

  useEffect(() => {
    if (!conversationId) return
    const data = conversationQuery.data?.conversation
    if (!data || data.id !== conversationId) return
    if (loadedId.current === conversationId && messages.length > 0) return
    if (loadedId.current === conversationId) return
    loadedId.current = conversationId
    setMessages(data.messages)
    if (data.language && ['en', 'ta', 'tanglish'].includes(data.language)) setLanguage(data.language as AiLanguage)
  }, [conversationId, conversationQuery.data, messages.length])

  const send = useCallback(async (text: string, override?: { language?: AiLanguage }) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return
    const lang = override?.language ?? language
    setError(null)
    setSending(true)
    const temp = makeTempUserMessage(trimmed)
    setMessages((current) => [...current, temp])
    try {
      const response = await aiChat({ message: trimmed, conversationId: conversationId ?? undefined, language: lang === 'auto' ? 'auto' : lang, ...(focusType ? { focusType } : {}) })
      const conversation: Conversation = response.conversation
      loadedId.current = conversation.id
      setMessages(conversation.messages)
      if (externalId !== undefined) onConversationChange?.(conversation.id)
      else setInternalId(conversation.id)
      queryClient.setQueryData(['ai-conversation', conversation.id], { conversation })
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
    } catch (caught) {
      setMessages((current) => current.filter((message) => message.id !== temp.id))
      setError((caught as Error).message)
    } finally {
      setSending(false)
    }
  }, [conversationId, externalId, focusType, language, onConversationChange, queryClient, sending])

  const removeConversation = useCallback(async (id: string) => {
    const { deleteConversation } = await import('../../lib/api')
    await deleteConversation(id)
    if (id === conversationId) setConversationId(null)
    queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
    queryClient.removeQueries({ queryKey: ['ai-conversation', id] })
  }, [conversationId, queryClient, setConversationId])

  return {
    conversationId, setConversationId, messages, setMessages, sending, error, language, setLanguage, send,
    conversations, conversationsLoading: conversationsQuery.isLoading, removeConversation,
    refreshConversations: () => queryClient.invalidateQueries({ queryKey: ['ai-conversations'] }),
  }
}
