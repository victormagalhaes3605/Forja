import type {
  DailyCheckin,
  DataSnapshot,
  ExerciseSet,
  FoodEntry,
  FoodPatch,
  ImportResult,
  NewCheckinInput,
  NewFoodInput,
  NewWorkoutInput,
  NutritionProfile,
  WorkoutSession,
} from '../types'
import { DEFAULT_PROFILE } from './constants'
import type { CoachPayload } from './coachParser'
import { createSeedSnapshot } from './seed'
import { isSupabaseConfigured, supabase } from './supabase'
import {
  cloneTrainingPlan,
  normalizeTrainingPlan,
  TRAINING_PLAN,
  type TrainingPlan,
} from './trainingPlan'
import { uid } from './utils'

const STORAGE_KEY = 'forja-dashboard-v1'
const EMPTY_UUID = '00000000-0000-0000-0000-000000000000'

export const backendLabel = isSupabaseConfigured ? 'Supabase' : 'localStorage'

function emptySnapshot(): DataSnapshot {
  return {
    sessions: [],
    sets: [],
    foods: [],
    checkins: [],
    profile: { ...DEFAULT_PROFILE, updatedAt: new Date().toISOString() },
    plan: cloneTrainingPlan(TRAINING_PLAN),
  }
}

function readLocal(): DataSnapshot | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DataSnapshot>
    if (!parsed || typeof parsed !== 'object') return null
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      sets: Array.isArray(parsed.sets) ? parsed.sets : [],
      foods: Array.isArray(parsed.foods) ? parsed.foods : [],
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      profile: parsed.profile
        ? { ...DEFAULT_PROFILE, ...parsed.profile }
        : { ...DEFAULT_PROFILE, updatedAt: new Date().toISOString() },
      plan: normalizeTrainingPlan(parsed.plan) ?? cloneTrainingPlan(TRAINING_PLAN),
    }
  } catch {
    return null
  }
}

function writeLocal(snapshot: DataSnapshot): void {
  if (typeof localStorage === 'undefined') {
    throw new Error('localStorage não está disponível neste ambiente.')
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...snapshot }))
  } catch {
    throw new Error('Não foi possível salvar os dados no localStorage (armazenamento cheio?).')
  }
}

function ensureLocal(): DataSnapshot {
  return readLocal() ?? emptySnapshot()
}

interface SessionRow {
  id: string
  date: string
  muscle_group: string | null
  notes: string | null
  created_at: string | null
}

interface SetRow {
  id: string
  session_id: string
  exercise: string
  weight: number | string
  reps: number | string
  sets: number | string
  rpe: number | string | null
  created_at: string | null
}

interface ProfileRow {
  user_id: string
  sex: string | null
  age: number | string | null
  height_cm: number | string | null
  weight_kg: number | string | null
  activity_level: string | null
  goal: string | null
  custom_min_calories: number | string | null
  protein_per_kg: number | string | null
  updated_at: string | null
}

interface FoodRow {
  id: string
  date: string
  name: string
  meal: string | null
  time: string | null
  quantity: string | null
  calories: number | string | null
  protein: number | string | null
  carbs: number | string | null
  fat: number | string | null
  created_at: string | null
}

interface CheckinRow {
  id: string
  date: string
  weight_kg: number | string | null
  sleep_hours: number | string | null
  steps: number | string | null
  notes: string | null
}

function mapSession(row: SessionRow): WorkoutSession {
  return {
    id: row.id,
    date: String(row.date).slice(0, 10),
    muscleGroup: row.muscle_group ?? 'Full Body',
    notes: row.notes ?? '',
    createdAt: row.created_at ?? new Date().toISOString(),
  }
}

function mapSet(row: SetRow): ExerciseSet {
  return {
    id: row.id,
    sessionId: row.session_id,
    exercise: row.exercise,
    weight: Number(row.weight),
    reps: Number(row.reps),
    sets: Number(row.sets),
    rpe: row.rpe === null || row.rpe === undefined ? null : Number(row.rpe),
    createdAt: row.created_at ?? new Date().toISOString(),
  }
}

function mapProfile(row: ProfileRow): NutritionProfile {
  return {
    id: row.user_id ?? 'default',
    sex: row.sex === 'female' ? 'female' : 'male',
    age: Number(row.age ?? DEFAULT_PROFILE.age),
    heightCm: Number(row.height_cm ?? DEFAULT_PROFILE.heightCm),
    weightKg: Number(row.weight_kg ?? DEFAULT_PROFILE.weightKg),
    activityLevel: (row.activity_level ?? DEFAULT_PROFILE.activityLevel) as NutritionProfile['activityLevel'],
    goal: (row.goal ?? DEFAULT_PROFILE.goal) as NutritionProfile['goal'],
    customMinCalories:
      row.custom_min_calories === null || row.custom_min_calories === undefined
        ? null
        : Number(row.custom_min_calories),
    proteinPerKg:
      row.protein_per_kg === null || row.protein_per_kg === undefined
        ? null
        : Number(row.protein_per_kg),
    updatedAt: row.updated_at ?? new Date().toISOString(),
  }
}

function mapFood(row: FoodRow): FoodEntry {
  return {
    id: row.id,
    date: String(row.date).slice(0, 10),
    name: row.name,
    meal: row.meal ?? 'Refeição',
    time: row.time ?? '',
    quantity: row.quantity ?? '',
    calories: Number(row.calories ?? 0),
    protein: Number(row.protein ?? 0),
    carbs: Number(row.carbs ?? 0),
    fat: Number(row.fat ?? 0),
    createdAt: row.created_at ?? new Date().toISOString(),
  }
}

function mapCheckin(row: CheckinRow): DailyCheckin {
  return {
    id: row.id,
    date: String(row.date).slice(0, 10),
    weightKg: row.weight_kg === null || row.weight_kg === undefined ? null : Number(row.weight_kg),
    sleepHours:
      row.sleep_hours === null || row.sleep_hours === undefined ? null : Number(row.sleep_hours),
    steps: row.steps === null || row.steps === undefined ? null : Number(row.steps),
    notes: row.notes ?? '',
  }
}

function profileToRow(profile: NutritionProfile, userId: string): Record<string, unknown> {
  return {
    user_id: userId,
    sex: profile.sex,
    age: Math.round(profile.age),
    height_cm: profile.heightCm,
    weight_kg: profile.weightKg,
    activity_level: profile.activityLevel,
    goal: profile.goal,
    custom_min_calories: profile.customMinCalories,
    protein_per_kg: profile.proteinPerKg,
    updated_at: new Date().toISOString(),
  }
}

function foodToRow(input: NewFoodInput | FoodPatch): Record<string, unknown> {
  const row: Record<string, unknown> = {}
  if (input.date !== undefined) row.date = input.date
  if (input.name !== undefined) row.name = input.name
  if (input.meal !== undefined) row.meal = input.meal
  if (input.time !== undefined) row.time = input.time
  if (input.quantity !== undefined) row.quantity = input.quantity
  if (input.calories !== undefined) row.calories = input.calories
  if (input.protein !== undefined) row.protein = input.protein
  if (input.carbs !== undefined) row.carbs = input.carbs
  if (input.fat !== undefined) row.fat = input.fat
  return row
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`)
}

function client() {
  if (!supabase) throw new Error('Supabase não está configurado.')
  return supabase
}

async function currentUserId(): Promise<string> {
  const db = client()
  const { data, error } = await db.auth.getSession()
  if (error) throw new Error(`Erro ao verificar a sessão: ${error.message}`)
  const userId = data.session?.user.id
  if (!userId) throw new Error('Sessão expirada. Entre novamente para continuar.')
  return userId
}

async function writeSupabaseSnapshot(
  snapshot: DataSnapshot,
  options: { preserveIds: boolean; savePlan: boolean },
): Promise<void> {
  const db = client()
  const userId = await currentUserId()
  await repo.clearAll()

  const { error: profileError } = await db
    .from('nutrition_profiles')
    .upsert(profileToRow(snapshot.profile, userId), { onConflict: 'user_id' })
  assertNoError(profileError, 'Erro ao salvar perfil')

  const idFor = (id: string) => (options.preserveIds ? id : uid())
  const sessionIdMap = new Map(
    snapshot.sessions.map((item) => [item.id, idFor(item.id)] as const),
  )

  if (snapshot.sessions.length) {
    const { error } = await db.from('workout_sessions').insert(
      snapshot.sessions.map((item) => ({
        id: sessionIdMap.get(item.id),
        user_id: userId,
        date: item.date,
        muscle_group: item.muscleGroup,
        notes: item.notes,
        created_at: item.createdAt,
      })),
    )
    assertNoError(error, 'Erro ao inserir treinos')
  }

  if (snapshot.sets.length) {
    const rows = snapshot.sets.map((item) => {
      const sessionId = sessionIdMap.get(item.sessionId)
      if (!sessionId) throw new Error(`Sessão inexistente para o exercício ${item.exercise}.`)
      return {
        id: idFor(item.id),
        user_id: userId,
        session_id: sessionId,
        exercise: item.exercise,
        weight: item.weight,
        reps: item.reps,
        sets: item.sets,
        rpe: item.rpe,
        created_at: item.createdAt,
      }
    })
    const { error } = await db.from('exercise_sets').insert(rows)
    assertNoError(error, 'Erro ao inserir séries')
  }

  if (snapshot.foods.length) {
    const { error } = await db.from('food_entries').insert(
      snapshot.foods.map((item) => ({
        id: idFor(item.id),
        user_id: userId,
        date: item.date,
        name: item.name,
        meal: item.meal,
        time: item.time,
        quantity: item.quantity,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        created_at: item.createdAt,
      })),
    )
    assertNoError(error, 'Erro ao inserir refeições')
  }

  if (snapshot.checkins.length) {
    const { error } = await db.from('daily_checkins').insert(
      snapshot.checkins.map((item) => ({
        id: idFor(item.id),
        user_id: userId,
        date: item.date,
        weight_kg: item.weightKg,
        sleep_hours: item.sleepHours,
        steps: item.steps,
        notes: item.notes,
      })),
    )
    assertNoError(error, 'Erro ao inserir check-ins')
  }

  if (options.savePlan) {
    const { error } = await db.auth.updateUser({
      data: { training_plan: snapshot.plan, training_split: snapshot.plan.split },
    })
    assertNoError(error, 'Erro ao salvar plano de treino')
  }
}

export const repo = {
  async load(): Promise<DataSnapshot> {
    if (!supabase) {
      const local = readLocal()
      if (local) return local
      const seeded = createSeedSnapshot()
      writeLocal(seeded)
      return seeded
    }

    const db = client()
    const [sessionsRes, setsRes, profileRes, foodsRes, checkinsRes] = await Promise.all([
      db.from('workout_sessions').select('*').order('date', { ascending: true }),
      db.from('exercise_sets').select('*').order('created_at', { ascending: true }),
      db.from('nutrition_profiles').select('*').limit(1),
      db.from('food_entries').select('*').order('date', { ascending: true }),
      db.from('daily_checkins').select('*').order('date', { ascending: true }),
    ])

    assertNoError(sessionsRes.error, 'Erro ao carregar treinos')
    assertNoError(setsRes.error, 'Erro ao carregar séries')
    assertNoError(profileRes.error, 'Erro ao carregar perfil')
    assertNoError(foodsRes.error, 'Erro ao carregar refeições')
    assertNoError(checkinsRes.error, 'Erro ao carregar check-ins')

    let profile: NutritionProfile
    const profileRow = (profileRes.data as ProfileRow[] | null)?.[0]
    if (profileRow) {
      profile = mapProfile(profileRow)
    } else {
      const userId = await currentUserId()
      const row = profileToRow({ ...DEFAULT_PROFILE, updatedAt: new Date().toISOString() }, userId)
      const { error } = await db
        .from('nutrition_profiles')
        .upsert(row, { onConflict: 'user_id' })
      assertNoError(error, 'Erro ao criar perfil padrão')
      profile = mapProfile(row as unknown as ProfileRow)
    }

    const { data: sessionData } = await db.auth.getSession()
    const plan =
      normalizeTrainingPlan(sessionData.session?.user.user_metadata?.training_plan) ??
      cloneTrainingPlan(TRAINING_PLAN)

    return {
      sessions: ((sessionsRes.data ?? []) as SessionRow[]).map(mapSession),
      sets: ((setsRes.data ?? []) as SetRow[]).map(mapSet),
      foods: ((foodsRes.data ?? []) as FoodRow[]).map(mapFood),
      checkins: ((checkinsRes.data ?? []) as CheckinRow[]).map(mapCheckin),
      profile,
      plan,
    }
  },

  async savePlan(input: TrainingPlan): Promise<TrainingPlan> {
    const plan = normalizeTrainingPlan(input)
    if (!plan) throw new Error('O plano precisa ter pelo menos um treino válido.')
    if (!supabase) {
      const snapshot = ensureLocal()
      snapshot.plan = plan
      writeLocal(snapshot)
      return plan
    }
    const db = client()
    const { error } = await db.auth.updateUser({
      data: { training_plan: plan, training_split: plan.split },
    })
    assertNoError(error, 'Erro ao salvar plano de treino')
    return plan
  },

  async addWorkout(input: NewWorkoutInput): Promise<{ session: WorkoutSession; sets: ExerciseSet[] }> {
    if (!supabase) {
      const snapshot = ensureLocal()
      let session = snapshot.sessions.find(
        (item) => item.date === input.date && item.muscleGroup === input.muscleGroup,
      )
      if (!session) {
        session = {
          id: uid(),
          date: input.date,
          muscleGroup: input.muscleGroup,
          notes: input.notes ?? '',
          createdAt: new Date().toISOString(),
        }
        snapshot.sessions.push(session)
      } else if (input.notes) {
        session.notes = input.notes
      }
      const now = new Date().toISOString()
      const newSets: ExerciseSet[] = input.sets.map((item) => ({
        id: uid(),
        sessionId: session.id,
        exercise: item.exercise,
        weight: item.weight,
        reps: item.reps,
        sets: item.sets,
        rpe: item.rpe ?? null,
        createdAt: now,
      }))
      snapshot.sets.push(...newSets)
      writeLocal(snapshot)
      return { session, sets: newSets }
    }

    const db = client()
    const userId = await currentUserId()
    const { data: existing, error: findError } = await db
      .from('workout_sessions')
      .select('*')
      .eq('user_id', userId)
      .eq('date', input.date)
      .eq('muscle_group', input.muscleGroup)
      .limit(1)
    assertNoError(findError, 'Erro ao buscar sessão')

    let sessionRow = (existing as SessionRow[] | null)?.[0]
    if (!sessionRow) {
      const { data, error } = await db
        .from('workout_sessions')
        .insert({
          user_id: userId,
          date: input.date,
          muscle_group: input.muscleGroup,
          notes: input.notes ?? '',
        })
        .select('*')
        .single()
      assertNoError(error, 'Erro ao criar sessão')
      sessionRow = data as SessionRow
    } else if (input.notes) {
      const { data, error } = await db
        .from('workout_sessions')
        .update({ notes: input.notes })
        .eq('id', sessionRow.id)
        .select('*')
        .single()
      assertNoError(error, 'Erro ao atualizar sessão')
      sessionRow = data as SessionRow
    }

    if (!input.sets.length) {
      return { session: mapSession(sessionRow), sets: [] }
    }

    const rows = input.sets.map((item) => ({
      user_id: userId,
      session_id: sessionRow.id,
      exercise: item.exercise,
      weight: item.weight,
      reps: item.reps,
      sets: item.sets,
      rpe: item.rpe ?? null,
    }))
    const { data: setData, error: setError } = await db.from('exercise_sets').insert(rows).select('*')
    assertNoError(setError, 'Erro ao salvar exercícios')

    return {
      session: mapSession(sessionRow),
      sets: ((setData ?? []) as SetRow[]).map(mapSet),
    }
  },

  async deleteSession(sessionId: string): Promise<void> {
    if (!supabase) {
      const snapshot = ensureLocal()
      snapshot.sessions = snapshot.sessions.filter((item) => item.id !== sessionId)
      snapshot.sets = snapshot.sets.filter((item) => item.sessionId !== sessionId)
      writeLocal(snapshot)
      return
    }
    const db = client()
    const { error: setsError } = await db.from('exercise_sets').delete().eq('session_id', sessionId)
    assertNoError(setsError, 'Erro ao remover exercícios')
    const { error } = await db.from('workout_sessions').delete().eq('id', sessionId)
    assertNoError(error, 'Erro ao remover sessão')
  },

  async addFood(input: NewFoodInput): Promise<FoodEntry> {
    if (!supabase) {
      const snapshot = ensureLocal()
      const food: FoodEntry = {
        ...input,
        id: uid(),
        createdAt: new Date().toISOString(),
      }
      snapshot.foods.push(food)
      writeLocal(snapshot)
      return food
    }
    const db = client()
    const userId = await currentUserId()
    const { data, error } = await db
      .from('food_entries')
      .insert({ ...foodToRow(input), user_id: userId })
      .select('*')
      .single()
    assertNoError(error, 'Erro ao adicionar alimento')
    return mapFood(data as FoodRow)
  },

  async updateFood(id: string, patch: FoodPatch): Promise<FoodEntry> {
    if (!supabase) {
      const snapshot = ensureLocal()
      const index = snapshot.foods.findIndex((item) => item.id === id)
      if (index === -1) throw new Error('Alimento não encontrado.')
      snapshot.foods[index] = { ...snapshot.foods[index], ...patch }
      writeLocal(snapshot)
      return snapshot.foods[index]
    }
    const db = client()
    const { data, error } = await db
      .from('food_entries')
      .update(foodToRow(patch))
      .eq('id', id)
      .select('*')
      .single()
    assertNoError(error, 'Erro ao atualizar alimento')
    return mapFood(data as FoodRow)
  },

  async deleteFood(id: string): Promise<void> {
    if (!supabase) {
      const snapshot = ensureLocal()
      snapshot.foods = snapshot.foods.filter((item) => item.id !== id)
      writeLocal(snapshot)
      return
    }
    const { error } = await client().from('food_entries').delete().eq('id', id)
    assertNoError(error, 'Erro ao remover alimento')
  },

  async saveProfile(profile: NutritionProfile): Promise<NutritionProfile> {
    const next: NutritionProfile = {
      ...profile,
      id: 'default',
      updatedAt: new Date().toISOString(),
    }
    if (!supabase) {
      const snapshot = ensureLocal()
      snapshot.profile = next
      writeLocal(snapshot)
      return next
    }
    const userId = await currentUserId()
    const { error } = await client()
      .from('nutrition_profiles')
      .upsert(profileToRow(next, userId), { onConflict: 'user_id' })
    assertNoError(error, 'Erro ao salvar perfil')
    return next
  },

  async upsertCheckin(input: NewCheckinInput): Promise<DailyCheckin> {
    const payload = {
      weightKg: input.weightKg ?? null,
      sleepHours: input.sleepHours ?? null,
      steps: input.steps ?? null,
      notes: input.notes ?? '',
    }
    if (!supabase) {
      const snapshot = ensureLocal()
      const existing = snapshot.checkins.find((item) => item.date === input.date)
      if (existing) {
        existing.weightKg = payload.weightKg
        existing.sleepHours = payload.sleepHours
        existing.steps = payload.steps
        existing.notes = payload.notes
        writeLocal(snapshot)
        return existing
      }
      const checkin: DailyCheckin = { id: uid(), date: input.date, ...payload }
      snapshot.checkins.push(checkin)
      writeLocal(snapshot)
      return checkin
    }
    const db = client()
    const userId = await currentUserId()
    const { data, error } = await db
      .from('daily_checkins')
      .upsert(
        {
          user_id: userId,
          date: input.date,
          weight_kg: payload.weightKg,
          sleep_hours: payload.sleepHours,
          steps: payload.steps,
          notes: payload.notes,
        },
        { onConflict: 'user_id,date' },
      )
      .select('*')
      .single()
    assertNoError(error, 'Erro ao salvar check-in')
    return mapCheckin(data as CheckinRow)
  },

  async applyCoachImport(payload: CoachPayload): Promise<ImportResult> {
    const result: ImportResult = { sessions: 0, exercises: 0, foods: 0, checkins: 0 }
    for (const day of payload.days) {
      if (day.exercises.length) {
        await repo.addWorkout({
          date: day.date,
          muscleGroup: day.muscleGroup,
          notes: day.notes,
          sets: day.exercises.map((item) => ({
            exercise: item.exercise,
            weight: item.weight,
            reps: item.reps,
            sets: item.sets,
            rpe: item.rpe,
          })),
        })
        result.sessions += 1
        result.exercises += day.exercises.length
      }
      for (const meal of day.meals) {
        await repo.addFood({
          date: day.date,
          name: meal.name,
          meal: meal.meal,
          time: meal.time,
          quantity: meal.quantity,
          calories: meal.calories,
          protein: meal.protein,
          carbs: meal.carbs,
          fat: meal.fat,
        })
        result.foods += 1
      }
      if (day.checkin) {
        await repo.upsertCheckin({
          date: day.date,
          weightKg: day.checkin.weightKg,
          sleepHours: day.checkin.sleepHours,
          steps: day.checkin.steps,
          notes: day.checkin.notes,
        })
        result.checkins += 1
      }
    }
    return result
  },

  async clearAll(): Promise<void> {
    if (!supabase) {
      const current = readLocal()
      writeLocal({
        ...emptySnapshot(),
        profile: current?.profile ?? emptySnapshot().profile,
        plan: current?.plan ?? cloneTrainingPlan(TRAINING_PLAN),
      })
      return
    }
    const db = client()
    const setsResult = await db.from('exercise_sets').delete().neq('id', EMPTY_UUID)
    assertNoError(setsResult.error, 'Erro ao limpar séries')
    const sessionsResult = await db.from('workout_sessions').delete().neq('id', EMPTY_UUID)
    assertNoError(sessionsResult.error, 'Erro ao limpar treinos')
    const foodsResult = await db.from('food_entries').delete().neq('id', EMPTY_UUID)
    assertNoError(foodsResult.error, 'Erro ao limpar refeições')
    const checkinsResult = await db.from('daily_checkins').delete().neq('id', EMPTY_UUID)
    assertNoError(checkinsResult.error, 'Erro ao limpar check-ins')
  },

  async restoreBackup(snapshot: DataSnapshot): Promise<DataSnapshot> {
    if (!supabase) {
      writeLocal(snapshot)
      return snapshot
    }
    await writeSupabaseSnapshot(snapshot, { preserveIds: false, savePlan: true })
    return repo.load()
  },

  async seed(): Promise<void> {
    const snapshot = createSeedSnapshot()
    if (!supabase) {
      writeLocal(snapshot)
      return
    }
    await writeSupabaseSnapshot(snapshot, { preserveIds: true, savePlan: false })
  },
}
