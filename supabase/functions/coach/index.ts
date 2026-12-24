// FORJA · Edge Function: POST /functions/v1/coach
//
// Proxy autenticado para a API do Google AI Studio (Generative Language API).
// O frontend envia o histórico da conversa e recebe o texto gerado; a
// COACH_API_KEY fica somente nos secrets da função e nunca no bundle do app.
//
// Deploy:
//   supabase secrets set COACH_API_KEY=sua-chave-do-google-ai-studio
//   supabase functions deploy coach
//
// Opcional:
//   supabase secrets set COACH_MODEL=gemini-3.5-flash-lite
//   supabase secrets set COACH_FALLBACK_MODEL=gemini-flash-latest
//
// Migração: enquanto COACH_API_KEY não existir, a função usa o secret legado
// GEMINI_API_KEY. Defina COACH_API_KEY e remova o secret antigo depois.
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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface ChatAudio {
  mimeType: string
  data: string
}

interface ChatMessage {
  role: 'user' | 'model'
  text: string
  audio?: ChatAudio
}

const MAX_AUDIO_CHARS = 3_500_000
const MAX_TOTAL_AUDIO_CHARS = 8_000_000
const ALLOWED_AUDIO_MIME = /^audio\/(wav|x-wav|wave|mpeg|mp3|ogg|aac|mp4|flac|aiff|x-aiff|webm)(?:;[a-z0-9=.+-]+)*$/i

function normalizeMessages(value: unknown): ChatMessage[] | string {
  if (!Array.isArray(value) || value.length === 0) {
    return 'Envie ao menos uma mensagem em "messages".'
  }
  if (value.length > MAX_MESSAGES) {
    return `A conversa excedeu ${MAX_MESSAGES} mensagens. Inicie uma nova conversa.`
  }
  const messages: ChatMessage[] = []
  let totalAudioChars = 0
  for (const item of value) {
    if (!item || typeof item !== 'object') return 'Mensagem inválida no histórico.'
    const role = (item as { role?: unknown }).role
    if (role !== 'user' && role !== 'model') return 'Cada mensagem precisa de role "user" ou "model".'
    const textRaw = (item as { text?: unknown }).text
    const text = typeof textRaw === 'string' ? textRaw.trim() : ''
    const audioRaw = (item as { audio?: unknown }).audio
    let audio: ChatAudio | undefined
    if (audioRaw !== undefined) {
      if (role !== 'user') return 'Mensagens de áudio só são aceitas do usuário.'
      if (!audioRaw || typeof audioRaw !== 'object') return 'Áudio inválido no histórico.'
      const mimeType = (audioRaw as { mimeType?: unknown }).mimeType
      const data = (audioRaw as { data?: unknown }).data
      if (typeof mimeType !== 'string' || !ALLOWED_AUDIO_MIME.test(mimeType)) {
        return 'Formato de áudio não suportado. Use WAV, MP3, OGG, AAC ou MP4.'
      }
      if (typeof data !== 'string' || !data || data.length > MAX_AUDIO_CHARS) {
        return 'O áudio enviado é inválido ou muito longo.'
      }
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length % 4 !== 0) {
        return 'Os dados do áudio estão corrompidos.'
      }
      totalAudioChars += data.length
      if (totalAudioChars > MAX_TOTAL_AUDIO_CHARS) {
        return 'Limite de áudio atingido nesta conversa. Inicie uma nova conversa.'
      }
      audio = { mimeType, data }
    }
    if (!text && !audio) return 'Cada mensagem precisa de um texto ou áudio.'
    if (text.length > MAX_MESSAGE_CHARS) return 'Uma das mensagens é muito longa.'
    messages.push({
      role,
      text: text.slice(0, MAX_MESSAGE_CHARS) || (audio ? 'Mensagem de voz' : ''),
      ...(audio ? { audio } : {}),
    })
  }
  return messages
}

interface CoachResult {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> }
    finishReason?: string
  }>
  promptFeedback?: { blockReason?: string }
}

function extractText(result: CoachResult): string {
  return (
    result.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .filter(Boolean)
      .join('\n')
      .trim() ?? ''
  )
}

async function requestModel(
  model: string,
  apiKey: string,
  requestBody: Record<string, unknown>,
): Promise<{ ok: true; text: string; model: string } | { ok: false; status: number; detail: string; retryable: boolean }> {
  let response: Response
  try {
    response = await fetch(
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
    return { ok: false, status: 502, detail: 'Falha de conexão com a API do Coach.', retryable: true }
  }

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 1200)
    return {
      ok: false,
      status: response.status,
      detail,
      retryable: [404, 429, 500, 502, 503, 504].includes(response.status),
    }
  }

  let result: CoachResult
  try {
    result = (await response.json()) as CoachResult
  } catch {
    return { ok: false, status: 502, detail: 'Resposta inválida da API do Coach.', retryable: true }
  }

  const text = extractText(result)
  if (!text) {
    const reason =
      result.promptFeedback?.blockReason ?? result.candidates?.[0]?.finishReason ?? 'resposta vazia'
    return { ok: false, status: 502, detail: `O Coach não retornou texto (${reason}).`, retryable: true }
  }

  return { ok: true, text, model }
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (request.method !== 'POST') {
    return json({ error: 'Método não permitido. Use POST.' }, 405)
  }

  const apiKey = Deno.env.get('COACH_API_KEY') ?? Deno.env.get('GEMINI_API_KEY')
  if (!apiKey) {
    return json(
      {
        error:
          'COACH_API_KEY não configurada na Edge Function. Rode: supabase secrets set COACH_API_KEY=...',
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
  const primaryModel = Deno.env.get('COACH_MODEL') || 'gemini-3.5-flash-lite'
  const fallbackModel = Deno.env.get('COACH_FALLBACK_MODEL') || 'gemini-flash-latest'
  const models = [primaryModel, fallbackModel].filter(
    (model, index, list) => model && list.indexOf(model) === index,
  )

  const generationConfig: Record<string, unknown> = {
    temperature: 0.4,
    maxOutputTokens: 4096,
  }
  if (jsonMode) {
    generationConfig.responseMimeType = 'application/json'
  }

  const requestBody: Record<string, unknown> = {
    contents: messages.map((message) => {
      const parts: Array<Record<string, unknown>> = []
      if (message.audio) {
        parts.push({
          inlineData: {
            mimeType: message.audio.mimeType,
            data: message.audio.data,
          },
        })
      }
      if (message.text && !(message.audio && message.text === 'Mensagem de voz')) {
        parts.push({ text: message.text })
      }
      return { role: message.role, parts }
    }),
    generationConfig,
  }
  if (system) {
    requestBody.systemInstruction = { parts: [{ text: system }] }
  }

  let lastStatus = 502
  let lastDetail = ''
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const result = await requestModel(model, apiKey, requestBody)
      if (result.ok) {
        return json({ text: result.text, model: result.model })
      }
      lastStatus = result.status
      lastDetail = result.detail
      if (!result.retryable) break
      if (result.status !== 404 && attempt === 0) {
        await wait(900)
        continue
      }
      break
    }
    if (![404, 429, 500, 502, 503, 504].includes(lastStatus)) break
  }

  if (lastStatus === 429 || lastStatus === 503) {
    return json(
      {
        error:
          'O Coach está com alta demanda no momento. Aguarde alguns segundos e tente novamente.',
      },
      503,
    )
  }

  return json(
    {
      error: `A API do Google retornou ${lastStatus}.`,
      detail: lastDetail || null,
    },
    502,
  )
})
