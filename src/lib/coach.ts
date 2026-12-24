import { supabase } from './supabase'

export interface CoachAudioInput {
  mimeType: string
  data: string
  durationMs?: number
}

export interface CoachChatMessage {
  role: 'user' | 'model'
  text: string
  audio?: CoachAudioInput
}

export interface CoachReply {
  text: string
  model: string
}

export async function askCoach(
  messages: CoachChatMessage[],
  options: { system?: string; json?: boolean } = {},
): Promise<CoachReply> {
  if (!supabase) {
    throw new Error('Supabase não configurado. O assistente Coach precisa da Edge Function coach.')
  }

  const { data, error } = await supabase.functions.invoke<CoachReply>('coach', {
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
      message = 'O Coach está com alta demanda no momento. Aguarde alguns segundos e tente novamente.'
    } else if (
      lower.includes('resource_exhausted') ||
      lower.includes('retornou 429') ||
      lower.includes('quota')
    ) {
      message = 'Muitas solicitações ao Coach em pouco tempo. Aguarde alguns segundos e tente novamente.'
    }
    throw new Error(message || 'Não foi possível falar com o Coach.')
  }

  if (!data || typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('O Coach retornou uma resposta vazia.')
  }

  return data
}
