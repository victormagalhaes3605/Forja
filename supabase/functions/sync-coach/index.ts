// FORJA · Edge Function: POST /functions/v1/sync-coach
//
// Recebe o mesmo JSON do importador do dashboard e grava no Supabase.
// Autenticação: header "Authorization: Bearer <COACH_SYNC_TOKEN>".
// Os dados são gravados na conta indicada pelo secret SYNC_USER_ID (UUID do
// usuário em Authentication → Users), pois a função usa a service role key e
// ignora RLS.
//
// Deploy:
//   supabase secrets set COACH_SYNC_TOKEN=um-token-longo-e-aleatorio SYNC_USER_ID=<uuid-do-usuario>
//   supabase functions deploy sync-coach --no-verify-jwt
//
// O SUPABASE_URL e o SUPABASE_SERVICE_ROLE_KEY são injetados automaticamente
// pelo runtime de Edge Functions do Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function safeEqual(a: string, b: string): boolean {
  const left = new TextEncoder().encode(a)
  const right = new TextEncoder().encode(b)
  if (left.length !== right.length) return false
  let diff = 0
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index] ^ right[index]
  }
  return diff === 0
}

interface SyncExercise {
  exercise: string
  weight: number
  reps: number
  sets: number
  rpe: number | null
}

interface SyncMeal {
  name: string
  meal: string
  time: string
  quantity: string
  calories: number
  protein: number
  carbs: number
  fat: number
}

interface SyncCheckin {
  weightKg: number | null
  sleepHours: number | null
  steps: number | null
  notes: string
}

interface SyncDay {
  date: string
  muscleGroup: string
  notes: string
  exercises: SyncExercise[]
  meals: SyncMeal[]
  checkin: SyncCheckin | null
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function pick(source: unknown, aliases: string[]): unknown {
  if (!isRecord(source)) return undefined
  const map = new Map<string, unknown>()
  for (const [key, value] of Object.entries(source)) map.set(normalizeKey(key), value)
  for (const alias of aliases) {
    const value = map.get(normalizeKey(alias))
    if (value !== undefined && value !== null) return value
  }
  return undefined
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    let text = value.trim().replace(/[^\d,.-]/g, '')
    if (!text) return null
    if (text.includes(',') && text.includes('.')) {
      text = text.replace(/\./g, '').replace(',', '.')
    } else if (text.includes(',')) {
      text = text.replace(',', '.')
    } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      text = text.replace(/\./g, '')
    }
    const parsed = Number(text)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function toText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  return ''
}

function normalizeDate(value: unknown): string {
  const text = toText(value)
  if (!text) throw new Error('Todo dia precisa de "date" no formato YYYY-MM-DD.')
  if (['hoje', 'today', 'agora', 'now'].includes(text.toLowerCase())) {
    return new Date().toISOString().slice(0, 10)
  }
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) {
    const date = new Date(`${iso[1]}-${iso[2]}-${iso[3]}T00:00:00Z`)
    if (!Number.isNaN(date.getTime())) return `${iso[1]}-${iso[2]}-${iso[3]}`
  }
  const br = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (br) {
    const year = br[3].length === 2 ? `20${br[3]}` : br[3]
    const month = br[2].padStart(2, '0')
    const day = br[1].padStart(2, '0')
    const date = new Date(`${year}-${month}-${day}T00:00:00Z`)
    if (!Number.isNaN(date.getTime())) return `${year}-${month}-${day}`
  }
  const parsed = new Date(text)
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  throw new Error(`Data inválida: "${text}". Use YYYY-MM-DD.`)
}

function parseExercises(raw: unknown, date: string): SyncExercise[] {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) throw new Error(`"exercises" do dia ${date} deve ser uma lista.`)
  return raw.map((item, index) => {
    const record = isRecord(item) ? item : {}
    const exercise = toText(pick(record, ['exercise', 'exercicio', 'name', 'nome']))
    const weight = toNumber(pick(record, ['weight', 'peso', 'carga', 'kg']))
    const reps = toNumber(pick(record, ['reps', 'repeticoes', 'rep']))
    const sets = toNumber(pick(record, ['sets', 'series', 'set']))
    if (!exercise || weight === null || weight < 0 || reps === null || reps < 1 || sets === null || sets < 1) {
      throw new Error(`Exercício inválido no dia ${date} (item ${index + 1}). Confira exercise, weight, reps e sets.`)
    }
    const rpeRaw = toNumber(pick(record, ['rpe', 'esforco']))
    return {
      exercise,
      weight: round(weight, 2),
      reps: Math.round(reps),
      sets: Math.round(sets),
      rpe: rpeRaw !== null && rpeRaw >= 0 && rpeRaw <= 10 ? round(rpeRaw, 1) : null,
    }
  })
}

function parseMeals(raw: unknown, date: string): SyncMeal[] {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) throw new Error(`"meals" do dia ${date} deve ser uma lista.`)
  return raw.map((item, index) => {
    const record = isRecord(item) ? item : {}
    const name = toText(pick(record, ['name', 'nome', 'alimento', 'food']))
    if (!name) throw new Error(`Refeição inválida no dia ${date} (item ${index + 1}): informe "name".`)
    const protein = Math.max(0, toNumber(pick(record, ['protein', 'proteina'])) ?? 0)
    const carbs = Math.max(0, toNumber(pick(record, ['carbs', 'carboidratos', 'carbo'])) ?? 0)
    const fat = Math.max(0, toNumber(pick(record, ['fat', 'gordura', 'gorduras'])) ?? 0)
    const caloriesRaw = toNumber(pick(record, ['calories', 'calorias', 'kcal']))
    const calories = caloriesRaw ?? protein * 4 + carbs * 4 + fat * 9
    if (calories < 0) throw new Error(`Refeição inválida no dia ${date} (item ${index + 1}): calorias negativas.`)
    return {
      name,
      meal: toText(pick(record, ['meal', 'refeicao'])) || 'Refeição',
      time: toText(pick(record, ['time', 'horario', 'hora'])),
      quantity: toText(pick(record, ['quantity', 'quantidade', 'porcao'])),
      calories: round(calories, 1),
      protein: round(protein, 1),
      carbs: round(carbs, 1),
      fat: round(fat, 1),
    }
  })
}

function parseCheckin(raw: unknown): SyncCheckin | null {
  if (!isRecord(raw)) return null
  const weightKg = toNumber(pick(raw, ['weightKg', 'weight_kg', 'pesoKg', 'peso']))
  const sleepHours = toNumber(pick(raw, ['sleepHours', 'sleep_hours', 'sono']))
  const stepsRaw = toNumber(pick(raw, ['steps', 'passos']))
  const notes = toText(pick(raw, ['notes', 'notas', 'observacoes']))
  if (weightKg === null && sleepHours === null && stepsRaw === null && !notes) return null
  return {
    weightKg: weightKg !== null && weightKg > 0 ? round(weightKg, 1) : null,
    sleepHours: sleepHours !== null && sleepHours >= 0 && sleepHours <= 24 ? round(sleepHours, 1) : null,
    steps: stepsRaw !== null ? Math.max(0, Math.round(stepsRaw)) : null,
    notes,
  }
}

function parsePayload(raw: unknown): SyncDay[] {
  let daysRaw: unknown[]
  if (Array.isArray(raw)) {
    daysRaw = raw
  } else if (isRecord(raw)) {
    const nested = pick(raw, ['days', 'dias'])
    daysRaw = Array.isArray(nested) ? nested : [raw]
  } else {
    throw new Error('O corpo da requisição deve ser um objeto JSON ou uma lista de dias.')
  }
  if (!daysRaw.length) throw new Error('Nenhum dia encontrado no payload.')

  const days: SyncDay[] = []
  for (const item of daysRaw) {
    if (!isRecord(item)) throw new Error('Cada item de "days" deve ser um objeto.')
    const workout = isRecord(item.workout) ? item.workout : null
    const date = normalizeDate(pick(item, ['date', 'data', 'dia', 'day']))
    const muscleGroup =
      toText(pick(item, ['muscleGroup', 'muscle_group', 'grupoMuscular', 'grupo', 'ficha'])) ||
      toText(pick(workout, ['muscleGroup', 'muscle_group', 'grupoMuscular', 'grupo'])) ||
      'Full Body'
    const notes =
      toText(pick(item, ['notes', 'notas', 'observacoes'])) ||
      toText(pick(workout, ['notes', 'notas', 'observacoes']))
    const exercisesRaw =
      pick(item, ['exercises', 'exercicios']) ?? pick(workout, ['exercises', 'exercicios'])
    const mealsRaw = pick(item, ['meals', 'refeicoes', 'alimentos', 'foods'])
    const checkinRaw = pick(item, ['checkin', 'check_in', 'checkinDiario'])
    const day: SyncDay = {
      date,
      muscleGroup,
      notes,
      exercises: parseExercises(exercisesRaw, date),
      meals: parseMeals(mealsRaw, date),
      checkin: parseCheckin(checkinRaw),
    }
    if (day.exercises.length || day.meals.length || day.checkin) days.push(day)
  }
  if (!days.length) throw new Error('Nenhum registro válido (treino, refeição ou check-in) no payload.')
  return days
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  const expectedToken =
    Deno.env.get('COACH_SYNC_TOKEN') ?? Deno.env.get('GEMINI_SYNC_TOKEN')
  if (!expectedToken) {
    return json({ error: 'COACH_SYNC_TOKEN não configurado nos secrets da função.' }, 500)
  }
  const authHeader = request.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '').trim()
  if (!token || !safeEqual(token, expectedToken)) {
    return json({ error: 'Não autorizado. Envie Authorization: Bearer <COACH_SYNC_TOKEN>.' }, 401)
  }

  const syncUserId = Deno.env.get('SYNC_USER_ID')
  if (!syncUserId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(syncUserId)) {
    return json(
      { error: 'SYNC_USER_ID não configurado (UUID do usuário em Authentication → Users).' },
      500,
    )
  }

  let days: SyncDay[]
  try {
    const body = await request.json()
    days = parsePayload(body)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'JSON inválido.'
    return json({ error: message }, 400)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ error: 'SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausentes no runtime.' }, 500)
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const result = { days: days.length, sessions: 0, exercises: 0, foods: 0, checkins: 0 }

  try {
    for (const day of days) {
      if (day.exercises.length) {
        const { data: existing, error: findError } = await supabase
          .from('workout_sessions')
          .select('id')
          .eq('user_id', syncUserId)
          .eq('date', day.date)
          .eq('muscle_group', day.muscleGroup)
          .limit(1)
          .maybeSingle()
        if (findError) throw findError

        let sessionId: string
        if (existing?.id) {
          sessionId = existing.id
          if (day.notes) {
            const { error } = await supabase
              .from('workout_sessions')
              .update({ notes: day.notes })
              .eq('id', sessionId)
            if (error) throw error
          }
        } else {
          const { data: created, error } = await supabase
            .from('workout_sessions')
            .insert({
              user_id: syncUserId,
              date: day.date,
              muscle_group: day.muscleGroup,
              notes: day.notes,
            })
            .select('id')
            .single()
          if (error) throw error
          sessionId = created.id
        }

        const { error: setsError } = await supabase.from('exercise_sets').insert(
          day.exercises.map((item) => ({
            user_id: syncUserId,
            session_id: sessionId,
            exercise: item.exercise,
            weight: item.weight,
            reps: item.reps,
            sets: item.sets,
            rpe: item.rpe,
          })),
        )
        if (setsError) throw setsError
        result.sessions += 1
        result.exercises += day.exercises.length
      }

      if (day.meals.length) {
        const { error } = await supabase.from('food_entries').insert(
          day.meals.map((item) => ({
            user_id: syncUserId,
            date: day.date,
            name: item.name,
            meal: item.meal,
            time: item.time,
            quantity: item.quantity,
            calories: item.calories,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
          })),
        )
        if (error) throw error
        result.foods += day.meals.length
      }

      if (day.checkin) {
        const { error } = await supabase.from('daily_checkins').upsert(
          {
            user_id: syncUserId,
            date: day.date,
            weight_kg: day.checkin.weightKg,
            sleep_hours: day.checkin.sleepHours,
            steps: day.checkin.steps,
            notes: day.checkin.notes,
          },
          { onConflict: 'user_id,date' },
        )
        if (error) throw error
        result.checkins += 1
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao gravar no Supabase.'
    return json({ error: message, partial: result }, 500)
  }

  return json({ ok: true, result }, 200)
})
