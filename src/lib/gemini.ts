import { supabase } from './supabase'

export interface GeminiAudioInput {
  mimeType: string
  data: string
  durationMs?: number
}

export interface GeminiChatMessage {
  role: 'user' | 'model'
  text: string
  audio?: GeminiAudioInput
}

export interface GeminiReply {
  text: string
  model: string
}

export async function askGemini(
  messages: GeminiChatMessage[],
  options: { system?: string; json?: boolean } = {},
): Promise<GeminiReply> {
  if (!supabase) {
    throw new Error('Supabase não configurado. O assistente Gemini precisa da Edge Function gemini.')
  }

  const { data, error } = await supabase.functions.invoke<GeminiReply>('gemini', {
    body: {
      messages,
      system: options.system,
      json: options.json === true,
    },
  })

  if (error) {
    let message = error.message
    const context = (error as unknown as { context?: Response }).context
    if (context && typeof context.json === 'function') {
      try {
        const payload = (await context.json()) as { error?: string; detail?: string }
        if (payload?.error) {
          message = payload.detail ? `${payload.error} ${payload.detail}` : payload.error
        }
      } catch {
        // mantém a mensagem original do supabase-js
      }
    }
    const lower = message.toLowerCase()
    if (
      lower.includes('high demand') ||
      lower.includes('unavailable') ||
      lower.includes('retornou 503') ||
      lower.includes('alta demanda')
    ) {
      message = 'O Gemini está com alta demanda no momento. Aguarde alguns segundos e tente novamente.'
    } else if (
      lower.includes('resource_exhausted') ||
      lower.includes('retornou 429') ||
      lower.includes('quota')
    ) {
      message = 'Muitas solicitações ao Gemini em pouco tempo. Aguarde alguns segundos e tente novamente.'
    }
    throw new Error(message || 'Não foi possível falar com o Gemini.')
  }

  if (!data || typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('O Gemini retornou uma resposta vazia.')
  }

  return data
}
