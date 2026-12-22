import { createHmac, timingSafeEqual } from 'node:crypto'

// WhatsApp Business Cloud API adapter. Nothing is sent unless real Meta credentials are configured in the server environment.

export function whatsappConfig() {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? ''
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? ''
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim() ?? ''
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim() ?? ''
  const graphVersion = process.env.WHATSAPP_GRAPH_VERSION?.trim() || 'v21.0'
  const apiBaseUrl = (process.env.WHATSAPP_API_BASE_URL?.trim() || 'https://graph.facebook.com').replace(/\/+$/, '')
  const authorized = parseAuthorizedSenders(process.env.WHATSAPP_AUTHORIZED_USERS)
  const missing = []
  if (!token) missing.push('WHATSAPP_ACCESS_TOKEN')
  if (!phoneNumberId) missing.push('WHATSAPP_PHONE_NUMBER_ID')
  return { token, phoneNumberId, verifyToken, appSecret, graphVersion, apiBaseUrl, authorized, missing, configured: missing.length === 0 }
}

export function parseAuthorizedSenders(raw) {
  if (!raw || !raw.trim()) return {}
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const result = {}
    for (const [phone, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue
      const normalized = normalizePhone(phone)
      if (!normalized) continue
      result[normalized] = {
        role: typeof entry.role === 'string' && entry.role.trim() ? entry.role.trim() : 'safety_officer',
        projects: Array.isArray(entry.projects) && entry.projects.length
          ? entry.projects.map(String)
          : typeof entry.projects === 'string' && entry.projects.trim()
            ? entry.projects.split(',').map((item) => item.trim()).filter(Boolean)
            : ['*'],
        projectId: typeof entry.projectId === 'string' && entry.projectId.trim() ? entry.projectId.trim() : '',
        actorId: typeof entry.actorId === 'string' && entry.actorId.trim() ? entry.actorId.trim() : `whatsapp:${normalized.slice(-4)}`,
        name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : `WhatsApp user ${normalized.slice(-4)}`,
      }
      if (result[normalized].projectId === '' && entry.projectId) result[normalized].projectId = String(entry.projectId).trim()
    }
    return result
  } catch {
    return {}
  }
}

export function normalizePhone(value) {
  if (typeof value !== 'string') return ''
  const digits = value.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15 ? digits : ''
}

export function whatsappStatus() {
  const config = whatsappConfig()
  return {
    configured: config.configured,
    mode: config.configured ? 'cloud-api' : 'unconfigured',
    graphVersion: config.graphVersion,
    phoneNumberId: config.phoneNumberId ? `${config.phoneNumberId.slice(0, 4)}•••${config.phoneNumberId.slice(-3)}` : null,
    missing: config.missing,
    webhookVerifyTokenSet: Boolean(config.verifyToken),
    appSecretSet: Boolean(config.appSecret),
    authorizedSenders: Object.keys(config.authorized).length,
  }
}

export async function sendWhatsAppText({ to, body }) {
  const config = whatsappConfig()
  if (!config.configured) {
    throw Object.assign(new Error(`WhatsApp Cloud API is not configured. Set ${config.missing.join(' and ')} on the API server.`), { status: 503, code: 'WHATSAPP_NOT_CONFIGURED', missing: config.missing })
  }
  const phone = normalizePhone(to)
  if (!phone) throw Object.assign(new Error('Enter a valid WhatsApp number with country code (8–15 digits).'), { status: 400 })
  if (typeof body !== 'string' || !body.trim()) throw Object.assign(new Error('Message text is required.'), { status: 400 })
  if (body.length > 4096) throw Object.assign(new Error('WhatsApp text messages must be 4096 characters or fewer.'), { status: 400 })

  let response
  try {
    response = await fetch(`${config.apiBaseUrl}/${config.graphVersion}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: phone, type: 'text', text: { preview_url: false, body: body.trim() } }),
      signal: AbortSignal.timeout(15000),
    })
  } catch (error) {
    throw Object.assign(new Error(`Could not reach the WhatsApp Cloud API: ${error instanceof Error ? error.message : 'network error'}.`), { status: 502, code: 'WHATSAPP_NETWORK_ERROR' })
  }
  const text = await response.text()
  let payload = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = null }
  if (!response.ok) {
    const detail = payload?.error?.message ?? `WhatsApp Cloud API returned HTTP ${response.status}.`
    throw Object.assign(new Error(detail), { status: 502, code: 'WHATSAPP_API_ERROR', providerStatus: response.status })
  }
  return { messageId: payload?.messages?.[0]?.id ?? null, to: phone, payload }
}

/**
 * Mark an inbound message as read (blue ticks) and show "typing…" to the sender while a reply is prepared.
 * Meta hides the indicator after ~25 seconds or when the reply arrives. Best effort: failures are ignored.
 */
export async function sendWhatsAppTyping(messageId) {
  const config = whatsappConfig()
  if (!config.configured || !messageId) return false
  try {
    const response = await fetch(`${config.apiBaseUrl}/${config.graphVersion}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: messageId, typing_indicator: { type: 'text' } }),
      signal: AbortSignal.timeout(8000),
    })
    return response.ok
  } catch {
    return false
  }
}

export function verifyWhatsAppSignature(rawBody, signatureHeader) {
  const config = whatsappConfig()
  if (!config.appSecret) return { ok: false, reason: 'WHATSAPP_APP_SECRET is not configured on the server.' }
  if (typeof signatureHeader !== 'string' || !signatureHeader.startsWith('sha256=')) return { ok: false, reason: 'Missing X-Hub-Signature-256 header.' }
  const expected = `sha256=${createHmac('sha256', config.appSecret).update(rawBody).digest('hex')}`
  const a = Buffer.from(expected)
  const b = Buffer.from(signatureHeader)
  if (a.length !== b.length) return { ok: false, reason: 'Signature does not match.' }
  return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'Signature does not match.' }
}

/** Extract text messages from a Meta WhatsApp webhook payload. */
export function parseInboundPayload(payload) {
  const messages = []
  const entries = Array.isArray(payload?.entry) ? payload.entry : []
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : []
    for (const change of changes) {
      const value = change?.value
      const incoming = Array.isArray(value?.messages) ? value.messages : []
      for (const message of incoming) {
        if (!message?.id || !message?.from) continue
        const text = message.type === 'text' ? message.text?.body : message.type === 'button' ? message.button?.text : message.type === 'interactive' ? (message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title) : ''
        if (typeof text !== 'string' || !text.trim()) continue
        messages.push({ id: String(message.id), from: normalizePhone(String(message.from)), text: text.trim(), timestamp: message.timestamp ? String(message.timestamp) : '' })
      }
    }
  }
  return messages
}
