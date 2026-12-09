import { splitClauses } from './clauseSplitter'
import { generateCounterClauses, type CounterClauseDraft } from './counterGenerator'
import { attachDeadlines } from './deadlineExtractor'
import { translateClauses } from './plainTranslator'
import { scoreContract, type RiskGrade } from './riskScorer'
import type { ContractAudit } from '../types/clause'

export interface FullContractAudit extends ContractAudit {
  riskGrade: RiskGrade
  counterDrafts: CounterClauseDraft[]
}

export interface PersistedContractState {
  activeId: string
  title: string
  rawText: string
  customTexts: Record<string, string>
  clauseOverrides: Record<string, Record<string, string>>
  updatedAt: string
}

const STORAGE_KEY = 'clauselens.activeContract.v1'

function buildAuditId(title: string, rawText: string): string {
  const input = `${title}::${rawText}`
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `audit-${(hash >>> 0).toString(36)}`
}

export function analyzeContract(
  title: string,
  rawText: string,
): FullContractAudit {
  const cleanTitle = title.trim() || 'Untitled Contract'
  const parsedClauses = splitClauses(rawText)
  const scored = scoreContract(parsedClauses)
  const translatedClauses = translateClauses(scored.clauses)
  const enrichedClauses = attachDeadlines(translatedClauses)
  const counterDrafts = generateCounterClauses(enrichedClauses)

  const traps = enrichedClauses.flatMap((clause) => clause.traps)
  const deadlines = enrichedClauses.flatMap((clause) => clause.deadlines)

  return {
    id: buildAuditId(cleanTitle, rawText),
    title: cleanTitle,
    analyzedAt: new Date().toISOString(),
    overallRisk: scored.overallRisk,
    riskScore: scored.riskScore,
    riskGrade: scored.riskGrade,
    clauses: enrichedClauses,
    traps,
    deadlines,
    counts: scored.counts,
    counterDrafts,
  }
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      return window.localStorage
    }
  } catch {
    return null
  }
  return null
}

function createEmptyPersistedState(
  activeId: string,
  title: string,
  rawText: string,
): PersistedContractState {
  return {
    activeId,
    title,
    rawText,
    customTexts: {},
    clauseOverrides: {},
    updatedAt: new Date().toISOString(),
  }
}

export function loadActiveContractState(): PersistedContractState | null {
  const storage = getStorage()
  if (!storage) {
    return null
  }

  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<PersistedContractState>
    if (
      typeof parsed.activeId !== 'string' ||
      typeof parsed.title !== 'string' ||
      typeof parsed.rawText !== 'string'
    ) {
      return null
    }
    return {
      activeId: parsed.activeId,
      title: parsed.title,
      rawText: parsed.rawText,
      customTexts:
        parsed.customTexts && typeof parsed.customTexts === 'object'
          ? parsed.customTexts
          : {},
      clauseOverrides:
        parsed.clauseOverrides && typeof parsed.clauseOverrides === 'object'
          ? parsed.clauseOverrides
          : {},
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

function writePersistedState(state: PersistedContractState): PersistedContractState {
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      return state
    }
  }
  return state
}

export function saveActiveContractState(input: {
  activeId: string
  title: string
  rawText: string
  customTexts?: Record<string, string>
  clauseOverrides?: Record<string, Record<string, string>>
}): PersistedContractState {
  const existing = loadActiveContractState()
  const nextState: PersistedContractState = {
    activeId: input.activeId,
    title: input.title,
    rawText: input.rawText,
    customTexts: input.customTexts ?? existing?.customTexts ?? {},
    clauseOverrides: input.clauseOverrides ?? existing?.clauseOverrides ?? {},
    updatedAt: new Date().toISOString(),
  }
  return writePersistedState(nextState)
}

export function saveCustomEdit(
  contractId: string,
  rawText: string,
  title?: string,
): PersistedContractState {
  const existing =
    loadActiveContractState() ??
    createEmptyPersistedState(contractId, title ?? 'Custom Contract', rawText)

  const nextState: PersistedContractState = {
    activeId: contractId,
    title: title ?? existing.title,
    rawText,
    customTexts: {
      ...existing.customTexts,
      [contractId]: rawText,
    },
    clauseOverrides: existing.clauseOverrides,
    updatedAt: new Date().toISOString(),
  }

  return writePersistedState(nextState)
}

export function saveClauseEdit(
  contractId: string,
  clauseId: string,
  editedText: string,
): PersistedContractState | null {
  const existing = loadActiveContractState()
  if (!existing) {
    return null
  }

  const currentOverrides = existing.clauseOverrides[contractId] ?? {}
  const nextState: PersistedContractState = {
    ...existing,
    clauseOverrides: {
      ...existing.clauseOverrides,
      [contractId]: {
        ...currentOverrides,
        [clauseId]: editedText,
      },
    },
    updatedAt: new Date().toISOString(),
  }

  return writePersistedState(nextState)
}

export function resetContractEdits(contractId?: string): PersistedContractState | null {
  const storage = getStorage()
  if (!contractId) {
    if (storage) {
      try {
        storage.removeItem(STORAGE_KEY)
      } catch {
        return null
      }
    }
    return null
  }

  const existing = loadActiveContractState()
  if (!existing) {
    return null
  }

  const nextCustomTexts = { ...existing.customTexts }
  delete nextCustomTexts[contractId]

  const nextOverrides = { ...existing.clauseOverrides }
  delete nextOverrides[contractId]

  return writePersistedState({
    ...existing,
    customTexts: nextCustomTexts,
    clauseOverrides: nextOverrides,
    updatedAt: new Date().toISOString(),
  })
}

