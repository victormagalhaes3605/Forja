import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from '../components/Toast'
import type { CoachPayload } from '../lib/coachParser'
import { repo } from '../lib/repository'
import { normalizeTrainingPlan, type TrainingPlan } from '../lib/trainingPlan'
import { uid } from '../lib/utils'
import type {
  DataSnapshot,
  FoodEntry,
  FoodPatch,
  NewFoodInput,
  NewWorkoutInput,
  NutritionProfile,
} from '../types'

export function dbQueryKey(userId: string | null) {
  return ['forja-db', userId] as const
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function useDb() {
  const { user, authRequired } = useAuth()
  const userId = authRequired ? (user?.id ?? null) : 'local'
  return useQuery({
    queryKey: dbQueryKey(userId),
    queryFn: () => repo.load(),
    enabled: !authRequired || Boolean(user),
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    retry: 1,
  })
}

export function useDbActions() {
  const queryClient = useQueryClient()
  const { user, authRequired } = useAuth()
  const userId = authRequired ? (user?.id ?? null) : 'local'
  const key = dbQueryKey(userId)
  const { addToast } = useToast()

  const setSnapshot = (updater: (current: DataSnapshot) => DataSnapshot) => {
    queryClient.setQueryData<DataSnapshot>(key, (current) => (current ? updater(current) : current))
  }

  const invalidate = () => queryClient.invalidateQueries({ queryKey: key })

  const addFood = useMutation({
    mutationFn: (input: NewFoodInput) => repo.addFood(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<DataSnapshot>(key)
      const optimistic: FoodEntry = {
        ...input,
        id: `temp-${uid()}`,
        createdAt: new Date().toISOString(),
      }
      setSnapshot((current) => ({ ...current, foods: [...current.foods, optimistic] }))
      return { previous }
    },
    onError: (error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      addToast(errorMessage(error, 'Erro ao adicionar alimento.'), 'error')
    },
    onSuccess: () => addToast('Alimento adicionado.'),
    onSettled: () => invalidate(),
  })

  const updateFood = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: FoodPatch }) => repo.updateFood(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<DataSnapshot>(key)
      setSnapshot((current) => ({
        ...current,
        foods: current.foods.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }))
      return { previous }
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      addToast(errorMessage(error, 'Erro ao atualizar alimento.'), 'error')
    },
    onSuccess: () => addToast('Alimento atualizado.'),
    onSettled: () => invalidate(),
  })

  const deleteFood = useMutation({
    mutationFn: (id: string) => repo.deleteFood(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<DataSnapshot>(key)
      setSnapshot((current) => ({
        ...current,
        foods: current.foods.filter((item) => item.id !== id),
      }))
      return { previous }
    },
    onError: (error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      addToast(errorMessage(error, 'Erro ao remover alimento.'), 'error')
    },
    onSuccess: () => addToast('Alimento removido.'),
    onSettled: () => invalidate(),
  })

  const saveWorkout = useMutation({
    mutationFn: (input: NewWorkoutInput) => repo.addWorkout(input),
    onSuccess: (result) => {
      addToast(
        `Treino salvo: ${result.sets.length} exercício(s) em ${result.session.muscleGroup}.`,
      )
    },
    onError: (error) => addToast(errorMessage(error, 'Erro ao salvar treino.'), 'error'),
    onSettled: () => invalidate(),
  })

  const deleteSession = useMutation({
    mutationFn: (sessionId: string) => repo.deleteSession(sessionId),
    onSuccess: () => addToast('Sessão de treino removida.'),
    onError: (error) => addToast(errorMessage(error, 'Erro ao remover sessão.'), 'error'),
    onSettled: () => invalidate(),
  })

  const saveProfile = useMutation({
    mutationFn: (profile: NutritionProfile) => repo.saveProfile(profile),
    onMutate: async (profile) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<DataSnapshot>(key)
      setSnapshot((current) => ({ ...current, profile: { ...profile, updatedAt: new Date().toISOString() } }))
      return { previous }
    },
    onError: (error, _profile, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      addToast(errorMessage(error, 'Erro ao salvar perfil.'), 'error')
    },
    onSuccess: () => addToast('Perfil nutricional atualizado. Metas recalculadas.'),
    onSettled: () => invalidate(),
  })

  const savePlan = useMutation({
    mutationFn: (plan: TrainingPlan) => repo.savePlan(plan),
    onMutate: async (plan) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<DataSnapshot>(key)
      const normalized = normalizeTrainingPlan(plan)
      if (normalized) setSnapshot((current) => ({ ...current, plan: normalized }))
      return { previous }
    },
    onError: (error, _plan, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      addToast(errorMessage(error, 'Erro ao salvar plano de treino.'), 'error')
    },
    onSuccess: () => addToast('Plano de treino atualizado.'),
    onSettled: () => invalidate(),
  })

  const importCoach = useMutation({
    mutationFn: (payload: CoachPayload) => repo.applyCoachImport(payload),
    onSuccess: (result) => {
      const parts = [
        `${result.sessions} treino(s)`,
        `${result.exercises} exercício(s)`,
        `${result.foods} alimento(s)`,
      ]
      if (result.checkins) parts.push(`${result.checkins} check-in(s)`)
      addToast(`Importação concluída: ${parts.join(', ')}.`)
    },
    onError: (error) => addToast(errorMessage(error, 'Erro ao importar dados.'), 'error'),
    onSettled: () => invalidate(),
  })

  const restoreBackup = useMutation({
    mutationFn: (snapshot: DataSnapshot) => repo.restoreBackup(snapshot),
    onSuccess: (restored) => {
      queryClient.setQueryData(key, restored)
      addToast(
        `Backup restaurado: ${restored.sessions.length} treino(s), ${restored.sets.length} exercício(s), ${restored.foods.length} alimento(s) e ${restored.checkins.length} check-in(s).`,
      )
    },
    onError: (error) => addToast(errorMessage(error, 'Erro ao restaurar backup.'), 'error'),
    onSettled: () => invalidate(),
  })

  const seed = useMutation({
    mutationFn: () => repo.seed(),
    onSuccess: () => addToast('Dados de exemplo carregados (últimos 30 dias).'),
    onError: (error) => addToast(errorMessage(error, 'Erro ao carregar dados de exemplo.'), 'error'),
    onSettled: () => invalidate(),
  })

  const clear = useMutation({
    mutationFn: () => repo.clearAll(),
    onSuccess: () => addToast('Dados de teste removidos.'),
    onError: (error) => addToast(errorMessage(error, 'Erro ao limpar dados.'), 'error'),
    onSettled: () => invalidate(),
  })

  return {
    addFood,
    updateFood,
    deleteFood,
    saveWorkout,
    deleteSession,
    saveProfile,
    savePlan,
    importCoach,
    restoreBackup,
    seed,
    clear,
  }
}
