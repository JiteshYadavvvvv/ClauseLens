import { RISK_LEXICON } from '../data/riskLexicon'
import type { ParsedClause } from './clauseSplitter'
import type { AnalyzedClause, RiskLevel, TrapMatch } from '../types/clause'

export type RiskGrade = 'A' | 'B' | 'C' | 'D' | 'F'

export interface ContractRiskSummary {
  overallRisk: RiskLevel
  riskScore: number
  riskGrade: RiskGrade
  counts: Record<RiskLevel, number>
  clauses: AnalyzedClause[]
  traps: TrapMatch[]
}

const CLAUSE_WEIGHT_CEILING = 45

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100
}

function buildClauseSummary(traps: TrapMatch[]): string {
  if (traps.length === 0) {
    return 'No predatory patterns or trap triggers detected in this clause.'
  }
  const labels = traps.map((trap) => trap.label).join(', ')
  return `Detected ${traps.length} risk ${traps.length === 1 ? 'trigger' : 'triggers'}: ${labels}.`
}

function deriveClauseRisk(traps: TrapMatch[], score: number): RiskLevel {
  if (traps.some((trap) => trap.risk === 'high') || score >= 0.6) {
    return 'high'
  }
  if (traps.length > 0 || score >= 0.3) {
    return 'medium'
  }
  return 'low'
}

export function scoreClause(clause: ParsedClause): AnalyzedClause {
  const traps: TrapMatch[] = []
  let weightTotal = 0

  for (const rule of RISK_LEXICON) {
    const matchedText = rule.extractSnippet(clause.text)
    if (matchedText) {
      weightTotal += rule.weight
      traps.push({
        id: `${clause.id}-${rule.id}`,
        label: rule.label,
        category: rule.category,
        risk: rule.risk,
        matchedText,
        explanation: rule.explanation,
        suggestion: rule.suggestion,
      })
    }
  }

  const score = roundToTwo(Math.min(1, weightTotal / CLAUSE_WEIGHT_CEILING))
  const risk = deriveClauseRisk(traps, score)

  return {
    id: clause.id,
    index: clause.index,
    title: clause.title,
    text: clause.text,
    risk,
    score,
    summary: buildClauseSummary(traps),
    traps,
    deadlines: [],
  }
}

export function getRiskGrade(riskScore: number): RiskGrade {
  if (riskScore >= 75) {
    return 'F'
  }
  if (riskScore >= 55) {
    return 'D'
  }
  if (riskScore >= 35) {
    return 'C'
  }
  if (riskScore >= 15) {
    return 'B'
  }
  return 'A'
}

function deriveOverallRisk(
  riskScore: number,
  counts: Record<RiskLevel, number>,
): RiskLevel {
  if (riskScore >= 60 || counts.high >= 2) {
    return 'high'
  }
  if (riskScore >= 25 || counts.high >= 1 || counts.medium >= 2) {
    return 'medium'
  }
  return 'low'
}

export function scoreContract(clauses: ParsedClause[]): ContractRiskSummary {
  const scoredClauses = clauses.map(scoreClause)
  const counts: Record<RiskLevel, number> = {
    high: 0,
    medium: 0,
    low: 0,
  }

  const allTraps: TrapMatch[] = []
  let scoreSum = 0
  let maxScore = 0

  for (const clause of scoredClauses) {
    counts[clause.risk] += 1
    scoreSum += clause.score
    if (clause.score > maxScore) {
      maxScore = clause.score
    }
    allTraps.push(...clause.traps)
  }

  if (scoredClauses.length === 0) {
    return {
      overallRisk: 'low',
      riskScore: 0,
      riskGrade: 'A',
      counts,
      clauses: [],
      traps: [],
    }
  }

  const avgScore = scoreSum / scoredClauses.length
  const densityDenominator = Math.max(3, scoredClauses.length * 0.45)
  const density = Math.min(
    1,
    (counts.high + counts.medium * 0.5) / densityDenominator,
  )

  const riskScore = Math.round(
    Math.min(100, (avgScore * 0.35 + maxScore * 0.25 + density * 0.4) * 100),
  )

  return {
    overallRisk: deriveOverallRisk(riskScore, counts),
    riskScore,
    riskGrade: getRiskGrade(riskScore),
    counts,
    clauses: scoredClauses,
    traps: allTraps,
  }
}

