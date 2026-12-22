// FORJA · Edge Function: POST /functions/v1/gemini
//
// Proxy autenticado para a API do Google Gemini. O frontend envia o histórico
// da conversa e recebe o texto gerado; a GEMINI_API_KEY fica somente nos secrets
// da função e nunca no bundle do app.
//
// Deploy:
//   supabase secrets set GEMINI_API_KEY=sua-chave-do-google-ai-studio
//   supabase functions deploy gemini
//
// Opcional:
//   supabase secrets set GEMINI_MODEL=gemini-3.5-flash-lite
//
// O SUPABASE_URL e o SUPABASE_ANON_KEY são injetados automaticamente pelo
// runtime de Edge Functions do Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MAX_MESSAGES = 60
const MAX_MESSAGE_CHARS = 20_000
const MAX_SYSTEM_CHARS = 30_000

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

interface ChatMessage {
  role: 'user' | 'model'
  text: string
}

function normalizeMessages(value: unknown): ChatMessage[] | string {
  if (!Array.isArray(value) || value.length === 0) {
    return 'Envie ao menos uma mensagem em "messages".'
  }
  if (value.length > MAX_MESSAGES) {
    return `A conversa excedeu ${MAX_MESSAGES} mensagens. Inicie uma nova conversa.`
  }
  const messages: ChatMessage[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') return 'Mensagem inválida no histórico.'
    const role = (item as { role?: unknown }).role
    const text = (item as { text?: unknown }).text
    if (role !== 'user' && role !== 'model') return 'Cada mensagem precisa de role "user" ou "model".'
    if (typeof text !== 'string' || !text.trim()) return 'Cada mensagem precisa de um texto.'
    if (text.length > MAX_MESSAGE_CHARS) return 'Uma das mensagens é muito longa.'
    messages.push({ role, text: text.slice(0, MAX_MESSAGE_CHARS) })
  }
  return messages
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (request.method !== 'POST') {
    return json({ error: 'Método não permitido. Use POST.' }, 405)
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) {
    return json(
      {
        error:
          'GEMINI_API_KEY não configurada na Edge Function. Rode: supabase secrets set GEMINI_API_KEY=...',
      },
      500,
    )
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const authHeader = request.headers.get('Authorization') ?? ''
  if (!supabaseUrl || !anonKey || !authHeader.toLowerCase().startsWith('bearer ')) {
    return json({ error: 'Não autenticado.' }, 401)
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    return json({ error: 'Sessão inválida ou expirada. Entre novamente.' }, 401)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Corpo JSON inválido.' }, 400)
  }
  if (!body || typeof body !== 'object') {
    return json({ error: 'Corpo JSON inválido.' }, 400)
  }

  const payload = body as { messages?: unknown; system?: unknown; json?: unknown }
  const messages = normalizeMessages(payload.messages)
  if (typeof messages === 'string') {
    return json({ error: messages }, 400)
  }

  const system =
    typeof payload.system === 'string' && payload.system.trim()
      ? payload.system.slice(0, MAX_SYSTEM_CHARS)
      : undefined
  const jsonMode = payload.json === true
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite'

  const generationConfig: Record<string, unknown> = {
    temperature: 0.4,
    maxOutputTokens: 4096,
  }
  if (jsonMode) {
    generationConfig.responseMimeType = 'application/json'
  }

  const requestBody: Record<string, unknown> = {
    contents: messages.map((message) => ({
      role: message.role,
      parts: [{ text: message.text }],
    })),
    generationConfig,
  }
  if (system) {
    requestBody.systemInstruction = { parts: [{ text: system }] }
  }

  let geminiResponse: Response
  try {
    geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestBody),
      },
    )
  } catch {
    return json({ error: 'Não foi possível conectar à API do Gemini.' }, 502)
  }

  if (!geminiResponse.ok) {
    const detail = (await geminiResponse.text()).slice(0, 1200)
    return json(
      {
        error: `A API do Gemini retornou ${geminiResponse.status}.`,
        detail,
      },
      502,
    )
  }

  const result = (await geminiResponse.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> }
      finishReason?: string
    }>
    promptFeedback?: { blockReason?: string }
  }

  const text =
    result.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .filter(Boolean)
      .join('\n')
      .trim() ?? ''

  if (!text) {
    return json(
      {
        error: 'O Gemini não retornou texto.',
        detail: result.promptFeedback?.blockReason ?? result.candidates?.[0]?.finishReason ?? null,
      },
      502,
    )
  }

  return json({ text, model })
})
