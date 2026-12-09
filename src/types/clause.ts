export type RiskLevel = 'high' | 'medium' | 'low'

export interface TrapMatch {
  id: string
  label: string
  category: string
  risk: RiskLevel
  matchedText: string
  explanation: string
  suggestion: string
}

export interface ExtractedDeadline {
  id: string
  label: string
  timeframe: string
  days?: number
  sourceText: string
  consequence: string
}

export interface AnalyzedClause {
  id: string
  index: number
  title: string
  text: string
  risk: RiskLevel
  score: number
  summary: string
  traps: TrapMatch[]
  deadlines: ExtractedDeadline[]
}

export interface ContractPreset {
  id: string
  name: string
  category: string
  summary: string
  text: string
}

export interface ContractAudit {
  id: string
  title: string
  analyzedAt: string
  overallRisk: RiskLevel
  riskScore: number
  clauses: AnalyzedClause[]
  traps: TrapMatch[]
  deadlines: ExtractedDeadline[]
  counts: Record<RiskLevel, number>
}

