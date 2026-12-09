import type { FullContractAudit } from './auditEngine'
import type { CounterClauseDraft } from './counterGenerator'
import { getRiskGrade } from './riskScorer'
import type { AnalyzedClause, RiskLevel } from '../types/clause'

export const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-neon:generateContent'

const GEMINI_STORAGE_KEY = 'clauselens.gemini.session.v1'

export interface GeminiConfig {
  apiKey: string
  enabled: boolean
}

export interface GeminiClauseInsight {
  clauseId: string
  riskScore: number
  plainSummary: string
  redlineRewrite: string
  negotiationNote: string
}

export interface GeminiContractResult {
  overallRiskScore: number
  clauses: GeminiClauseInsight[]
}

export interface GeminiAnalysisOutcome {
  audit: FullContractAudit
  source: 'gemini' | 'local'
  aiClauseIds: string[]
  error?: string
}

export function loadGeminiConfig(): GeminiConfig {
  try {
    if (typeof window === 'undefined' || !('sessionStorage' in window)) {
      return { apiKey: '', enabled: false }
    }
    const raw = window.sessionStorage.getItem(GEMINI_STORAGE_KEY)
    if (!raw) {
      return { apiKey: '', enabled: false }
    }
    const parsed = JSON.parse(raw) as Partial<GeminiConfig>
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      enabled: Boolean(parsed.enabled) && typeof parsed.apiKey === 'string' && parsed.apiKey.trim().length > 0,
    }
  } catch {
    return { apiKey: '', enabled: false }
  }
}

export function saveGeminiConfig(config: GeminiConfig): GeminiConfig {
  const sanitized: GeminiConfig = {
    apiKey: config.apiKey.trim(),
    enabled: Boolean(config.enabled && config.apiKey.trim()),
  }
  try {
    if (typeof window !== 'undefined' && 'sessionStorage' in window) {
      window.sessionStorage.setItem(GEMINI_STORAGE_KEY, JSON.stringify(sanitized))
    }
  } catch {
    return sanitized
  }
  return sanitized
}

export function clearGeminiConfig(): GeminiConfig {
  try {
    if (typeof window !== 'undefined' && 'sessionStorage' in window) {
      window.sessionStorage.removeItem(GEMINI_STORAGE_KEY)
    }
  } catch {
    return { apiKey: '', enabled: false }
  }
  return { apiKey: '', enabled: false }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function normalizeClauseScore(raw: number): number {
  const normalized = raw > 1 ? raw / 100 : raw
  return Math.round(clamp(normalized, 0, 1) * 100) / 100
}

function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 0.6) {
    return 'high'
  }
  if (score >= 0.3) {
    return 'medium'
  }
  return 'low'
}

function overallScoreToRisk(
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

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  return fenced ? fenced[1].trim() : trimmed
}

function mergeInsightsIntoAudit(
  baseAudit: FullContractAudit,
  insights: GeminiClauseInsight[],
  explicitOverallScore?: number,
): { audit: FullContractAudit; aiClauseIds: string[] } {
  const insightMap = new Map<string, GeminiClauseInsight>()
  for (const item of insights) {
    if (item.clauseId) {
      insightMap.set(item.clauseId, item)
    }
  }

  const aiClauseIds: string[] = []
  const counts: Record<RiskLevel, number> = { high: 0, medium: 0, low: 0 }
  let scoreSum = 0
  let maxScore = 0

  const updatedClauses: AnalyzedClause[] = baseAudit.clauses.map((clause) => {
    const insight = insightMap.get(clause.id)
    if (!insight) {
      counts[clause.risk] += 1
      scoreSum += clause.score
      if (clause.score > maxScore) {
        maxScore = clause.score
      }
      return clause
    }

    aiClauseIds.push(clause.id)
    const nextScore = normalizeClauseScore(insight.riskScore)
    const nextRisk = scoreToRiskLevel(nextScore)
    counts[nextRisk] += 1
    scoreSum += nextScore
    if (nextScore > maxScore) {
      maxScore = nextScore
    }

    return {
      ...clause,
      risk: nextRisk,
      score: nextScore,
      summary: insight.plainSummary.trim() || clause.summary,
    }
  })

  const draftMap = new Map<string, CounterClauseDraft>(
    baseAudit.counterDrafts.map((draft) => [draft.clauseId, draft]),
  )

  for (const clause of updatedClauses) {
    const insight = insightMap.get(clause.id)
    if (!insight) {
      continue
    }
    const rewrite = insight.redlineRewrite.trim()
    const note = insight.negotiationNote.trim()
    if (!rewrite && !note) {
      continue
    }

    const existing = draftMap.get(clause.id)
    const proposedLanguage = rewrite || existing?.proposedLanguage || clause.text
    const politeNote =
      note ||
      existing?.politeNote ||
      `Regarding "${clause.title}", we propose the following balanced revision:`

    draftMap.set(clause.id, {
      clauseId: clause.id,
      clauseTitle: clause.title,
      categories:
        existing?.categories && existing.categories.length > 0
          ? existing.categories
          : ['Gemini Deep Review'],
      subject: existing?.subject ?? `Suggested Revision: ${clause.title}`,
      politeNote,
      proposedLanguage,
      copyText: `${politeNote}\n\n"${proposedLanguage}"`,
    })
  }

  const avgScore =
    updatedClauses.length > 0 ? scoreSum / updatedClauses.length : 0
  const densityDenominator = Math.max(3, updatedClauses.length * 0.45)
  const density = Math.min(
    1,
    (counts.high + counts.medium * 0.5) / densityDenominator,
  )
  const computedOverall = Math.round(
    Math.min(100, (avgScore * 0.35 + maxScore * 0.25 + density * 0.4) * 100),
  )

  const riskScore =
    typeof explicitOverallScore === 'number' && Number.isFinite(explicitOverallScore)
      ? Math.round(clamp(explicitOverallScore, 0, 100))
      : computedOverall

  const counterDrafts = updatedClauses
    .map((clause) => draftMap.get(clause.id))
    .filter((draft): draft is CounterClauseDraft => Boolean(draft))

  return {
    aiClauseIds,
    audit: {
      ...baseAudit,
      analyzedAt: new Date().toISOString(),
      riskScore,
      riskGrade: getRiskGrade(riskScore),
      overallRisk: overallScoreToRisk(riskScore, counts),
      counts,
      clauses: updatedClauses,
      counterDrafts,
    },
  }
}

async function callGeminiGenerateContent(
  apiKey: string,
  prompt: string,
  responseSchema: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(GEMINI_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
    signal,
  })

  if (!response.ok) {
    throw new Error(`Gemini API request failed (${response.status})`)
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>
      }
    }>
  }

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text
  if (!rawText) {
    throw new Error('Gemini API returned an empty response')
  }

  return JSON.parse(extractJsonText(rawText)) as unknown
}

export async function analyzeContractWithGemini(
  baseAudit: FullContractAudit,
  apiKey: string,
  signal?: AbortSignal,
): Promise<GeminiAnalysisOutcome> {
  const trimmedKey = apiKey.trim()
  if (!trimmedKey || baseAudit.clauses.length === 0) {
    return {
      audit: baseAudit,
      source: 'local',
      aiClauseIds: [],
    }
  }

  const clausePayload = baseAudit.clauses.map((clause) => ({
    clauseId: clause.id,
    title: clause.title,
    text: clause.text,
  }))

  const prompt = `Analyze the following contract "${baseAudit.title}" clause by clause for hidden legal traps, asymmetric risk, auto-renewal lock-ins, IP overreach, unilateral fee hikes, and broad liability. Return JSON with overallRiskScore (0-100 integer, higher = riskier) and an entry for each clause containing clauseId, riskScore (0-100 integer), plainSummary (concise 1-2 sentence plain-English explanation), redlineRewrite (politely balanced replacement clause text if risky or improved wording if safe), and negotiationNote (brief diplomatic rationale for the counterparty).\n\nClauses:\n${JSON.stringify(clausePayload)}`

  const schema = {
    type: 'OBJECT',
    properties: {
      overallRiskScore: { type: 'NUMBER' },
      clauses: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            clauseId: { type: 'STRING' },
            riskScore: { type: 'NUMBER' },
            plainSummary: { type: 'STRING' },
            redlineRewrite: { type: 'STRING' },
            negotiationNote: { type: 'STRING' },
          },
          required: [
            'clauseId',
            'riskScore',
            'plainSummary',
            'redlineRewrite',
            'negotiationNote',
          ],
        },
      },
    },
    required: ['overallRiskScore', 'clauses'],
  }

  try {
    const parsed = (await callGeminiGenerateContent(
      trimmedKey,
      prompt,
      schema,
      signal,
    )) as Partial<GeminiContractResult>

    if (!Array.isArray(parsed.clauses) || parsed.clauses.length === 0) {
      throw new Error('Invalid Gemini contract analysis payload')
    }

    const merged = mergeInsightsIntoAudit(
      baseAudit,
      parsed.clauses,
      parsed.overallRiskScore,
    )

    return {
      audit: merged.audit,
      source: 'gemini',
      aiClauseIds: merged.aiClauseIds,
    }
  } catch (error) {
    return {
      audit: baseAudit,
      source: 'local',
      aiClauseIds: [],
      error:
        error instanceof Error ? error.message : 'Gemini analysis failed',
    }
  }
}

export async function analyzeClauseWithGemini(
  baseAudit: FullContractAudit,
  clauseId: string,
  apiKey: string,
  signal?: AbortSignal,
): Promise<GeminiAnalysisOutcome> {
  const trimmedKey = apiKey.trim()
  const target = baseAudit.clauses.find((clause) => clause.id === clauseId)

  if (!trimmedKey || !target) {
    return {
      audit: baseAudit,
      source: 'local',
      aiClauseIds: [],
    }
  }

  const prompt = `Analyze clause "${target.title}" from "${baseAudit.title}". Return JSON with riskScore (0-100 integer, higher = riskier), plainSummary (concise 1-2 sentence plain-English explanation), redlineRewrite (politely balanced replacement clause text), and negotiationNote (brief diplomatic rationale for the counterparty).\n\nClause text:\n${target.text}`

  const schema = {
    type: 'OBJECT',
    properties: {
      riskScore: { type: 'NUMBER' },
      plainSummary: { type: 'STRING' },
      redlineRewrite: { type: 'STRING' },
      negotiationNote: { type: 'STRING' },
    },
    required: [
      'riskScore',
      'plainSummary',
      'redlineRewrite',
      'negotiationNote',
    ],
  }

  try {
    const parsed = (await callGeminiGenerateContent(
      trimmedKey,
      prompt,
      schema,
      signal,
    )) as Partial<Omit<GeminiClauseInsight, 'clauseId'>>

    if (
      typeof parsed.riskScore !== 'number' ||
      typeof parsed.plainSummary !== 'string'
    ) {
      throw new Error('Invalid Gemini clause analysis payload')
    }

    const merged = mergeInsightsIntoAudit(baseAudit, [
      {
        clauseId: target.id,
        riskScore: parsed.riskScore,
        plainSummary: parsed.plainSummary,
        redlineRewrite: parsed.redlineRewrite ?? '',
        negotiationNote: parsed.negotiationNote ?? '',
      },
    ])

    return {
      audit: merged.audit,
      source: 'gemini',
      aiClauseIds: merged.aiClauseIds,
    }
  } catch (error) {
    return {
      audit: baseAudit,
      source: 'local',
      aiClauseIds: [],
      error:
        error instanceof Error ? error.message : 'Gemini clause analysis failed',
    }
  }
}

