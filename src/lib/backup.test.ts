import { describe, expect, it } from 'vitest'
import type { DataSnapshot } from '../types'
import {
  BACKUP_VERSION,
  createBackup,
  parseBackup,
  serializeBackup,
  type BackupFile,
} from './backup'
import { DEFAULT_PROFILE } from './constants'
import { createSeedSnapshot } from './seed'
import { cloneTrainingPlan, TRAINING_PLAN } from './trainingPlan'

function fixture(): DataSnapshot {
  return {
    sessions: [
      {
        id: 'session-1',
        date: '2026-12-20',
        muscleGroup: 'Peito & Tríceps',
        notes: 'Boa sessão',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      {
        id: 'session-2',
        date: '2026-12-21',
        muscleGroup: 'Costas & Bíceps',
        notes: '',
        createdAt: '2026-12-21T10:00:00.000Z',
      },
    ],
    sets: [
      {
        id: 'set-1',
        sessionId: 'session-1',
        exercise: 'Supino Reto',
        weight: 80,
        reps: 8,
        sets: 4,
        rpe: 8.5,
        createdAt: '2026-12-20T10:05:00.000Z',
      },
      {
        id: 'set-2',
        sessionId: 'session-2',
        exercise: 'Puxada Frontal',
        weight: 62.5,
        reps: 10,
        sets: 3,
        rpe: null,
        createdAt: '2026-12-21T10:05:00.000Z',
      },
    ],
    foods: [
      {
        id: 'food-1',
        date: '2026-12-20',
        name: 'Frango grelhado',
        meal: 'Almoço',
        time: '12:30',
        quantity: '180 g',
        calories: 300,
        protein: 55,
        carbs: 0,
        fat: 7,
        createdAt: '2026-12-20T12:31:00.000Z',
      },
    ],
    checkins: [
      {
        id: 'checkin-1',
        date: '2026-12-20',
        weightKg: 78.6,
        sleepHours: 7.5,
        steps: 9200,
        notes: '',
      },
    ],
    profile: { ...DEFAULT_PROFILE, updatedAt: '2026-12-20T08:00:00.000Z' },
    plan: cloneTrainingPlan(TRAINING_PLAN),
  }
}

function backupRecord(): Record<string, unknown> {
  return JSON.parse(serializeBackup(createBackup(fixture()))) as Record<string, unknown>
}

function parseRecord(record: Record<string, unknown>) {
  return parseBackup(JSON.stringify(record))
}

describe('backup JSON', () => {
  it('exporta e restaura o snapshot completo com resumo', () => {
    const backup = createBackup(fixture(), new Date('2026-12-24T12:00:00.000Z'))
    expect(backup.version).toBe(BACKUP_VERSION)
    expect(backup.exportedAt).toBe('2026-12-24T12:00:00.000Z')

    const parsed = parseBackup(serializeBackup(backup))
    expect(parsed.exportedAt).toBe('2026-12-24T12:00:00.000Z')
    expect(parsed.snapshot.sessions).toEqual(fixture().sessions)
    expect(parsed.snapshot.sets).toEqual(fixture().sets)
    expect(parsed.snapshot.foods).toEqual(fixture().foods)
    expect(parsed.snapshot.checkins).toEqual(fixture().checkins)
    expect(parsed.snapshot.profile).toEqual(fixture().profile)
    expect(parsed.snapshot.plan).toEqual(cloneTrainingPlan(TRAINING_PLAN))
    expect(parsed.summary).toEqual({
      sessions: 2,
      exercises: 2,
      foods: 1,
      checkins: 1,
      planWorkouts: TRAINING_PLAN.workouts.length,
    })
  })

  it('aceita backup sem exportedAt', () => {
    const record = backupRecord()
    delete record.exportedAt
    const parsed = parseRecord(record)
    expect(parsed.exportedAt).toBeNull()
    expect(parsed.summary.sessions).toBe(2)
  })

  it('aceita o seed completo exportado', () => {
    const seed = createSeedSnapshot()
    const parsed = parseBackup(serializeBackup(createBackup(seed)))
    expect(parsed.summary.sessions).toBe(seed.sessions.length)
    expect(parsed.summary.exercises).toBe(seed.sets.length)
    expect(parsed.summary.foods).toBe(seed.foods.length)
    expect(parsed.summary.checkins).toBe(seed.checkins.length)
  })

  it('rejeita arquivo vazio e JSON inválido', () => {
    expect(() => parseBackup('  ')).toThrow(/Arquivo vazio/)
    expect(() => parseBackup('{ isso não é json')).toThrow(/não foi possível ler o JSON/)
    expect(() => parseBackup('[]')).toThrow(/Backup inválido/)
  })

  it('rejeita versão não suportada', () => {
    const record = backupRecord()
    record.version = 2
    expect(() => parseRecord(record)).toThrow(/Versão de backup não suportada/)
  })

  it('rejeita campos numéricos inválidos com descrição', () => {
    const record = backupRecord()
    const sets = record.sets as Array<Record<string, unknown>>
    sets[0].weight = -10
    expect(() => parseRecord(record)).toThrow(/sets\.0\.weight: Carga não pode ser negativa/)
  })

  it('rejeita data inexistente no calendário', () => {
    const record = backupRecord()
    const sessions = record.sessions as Array<Record<string, unknown>>
    sessions[0].date = '2026-02-30'
    expect(() => parseRecord(record)).toThrow(/sessions\.0\.date: Data inválida/)
  })

  it('rejeita exercício ligado a sessão inexistente', () => {
    const record = backupRecord()
    const sets = record.sets as Array<Record<string, unknown>>
    sets[0].sessionId = 'sessão-que-não-existe'
    expect(() => parseRecord(record)).toThrow(/sets\.0\.sessionId: sessão inexistente/)
  })

  it('rejeita sessões duplicadas na mesma data e grupo', () => {
    const record = backupRecord()
    const sessions = record.sessions as Array<Record<string, unknown>>
    sessions[1].date = sessions[0].date
    sessions[1].muscleGroup = sessions[0].muscleGroup
    expect(() => parseRecord(record)).toThrow(/já existe sessão nessa data e grupo muscular/)
  })

  it('rejeita check-ins duplicados na mesma data', () => {
    const record = backupRecord()
    record.checkins = [
      ...(record.checkins as unknown[]),
      { id: 'checkin-2', date: '2026-12-20', weightKg: null, sleepHours: null, steps: null, notes: '' },
    ]
    expect(() => parseRecord(record)).toThrow(/já existe check-in nessa data/)
  })

  it('rejeita plano ausente ou sem treinos válidos', () => {
    const missing = backupRecord()
    delete missing.plan
    expect(() => parseRecord(missing)).toThrow(/plano de treino ausente/)

    const invalid = backupRecord()
    invalid.plan = { name: 'Vazio', split: 'ABC', workouts: [] }
    expect(() => parseRecord(invalid)).toThrow(/plano de treino ausente ou sem treinos válidos/)
  })

  it('exige as listas principais e o perfil', () => {
    const record = backupRecord()
    delete record.foods
    expect(() => parseRecord(record)).toThrow(/Lista de refeições ausente/)
  })

  it('não altera o contrato do tipo BackupFile', () => {
    const backup: BackupFile = createBackup(fixture())
    expect(Object.keys(backup)).toEqual(
      expect.arrayContaining(['version', 'exportedAt', 'sessions', 'sets', 'foods', 'checkins', 'profile', 'plan']),
    )
  })
})
