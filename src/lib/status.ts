import { calorieBalance } from './calculations'
import { formatNumber } from './utils'

export type CalorieStatusTone = 'zinc' | 'amber' | 'lime' | 'sky' | 'rose'

export interface CalorieStatus {
  tone: CalorieStatusTone
  label: string
  message: string
}

export function getCalorieStatus(consumed: number, minimum: number, ideal: number): CalorieStatus {
  const balance = calorieBalance(consumed, minimum, ideal)

  if (consumed <= 0) {
    return {
      tone: 'zinc',
      label: 'Sem registros',
      message: 'Registre suas refeições para acompanhar o dia.',
    }
  }
  if (balance.belowMinimum) {
    return {
      tone: 'amber',
      label: 'Abaixo do mínimo',
      message: `Faltam ${formatNumber(balance.remainingToMinimum)} kcal para atingir o mínimo seguro (${formatNumber(minimum)} kcal).`,
    }
  }
  if (balance.surplus > 0) {
    return {
      tone: 'sky',
      label: 'Superávit',
      message: `Você passou ${formatNumber(balance.surplus)} kcal do ideal de ${formatNumber(ideal)} kcal.`,
    }
  }
  if (balance.remainingToIdeal <= 0) {
    return {
      tone: 'lime',
      label: 'Meta atingida',
      message: 'Você atingiu exatamente o ideal do dia. Excelente.',
    }
  }
  return {
    tone: 'lime',
    label: 'Faixa segura',
    message: `Dentro da faixa segura. Faltam ${formatNumber(balance.remainingToIdeal)} kcal para o ideal.`,
  }
}

export const STATUS_BADGE: Record<CalorieStatusTone, string> = {
  zinc: 'border-white/10 bg-white/[0.04] text-zinc-300',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  lime: 'border-lime-400/25 bg-lime-400/10 text-lime-300',
  sky: 'border-sky-400/25 bg-sky-400/10 text-sky-300',
  rose: 'border-rose-400/25 bg-rose-400/10 text-rose-300',
}
