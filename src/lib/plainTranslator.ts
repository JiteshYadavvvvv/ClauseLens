import { RISK_LEXICON, type RiskCategory } from '../data/riskLexicon'
import type { AnalyzedClause, TrapMatch } from '../types/clause'

type TranslatableClause = Pick<AnalyzedClause, 'title' | 'text' | 'risk' | 'traps'>

const CATEGORY_TRANSLATIONS: Record<string, string> = {
  'IP Overreach':
    'Transfers ownership of off-hours inventions or pre-existing background tools rather than just the paid deliverables.',
  'Auto-Renewal Traps':
    'Automatically locks you into another full term unless you cancel inside a strict advance notice window.',
  'Unilateral Modifications':
    'Lets the counterparty raise rates or add new fees unilaterally without giving you an exit.',
  'Broad Indemnity':
    'Exposes you to uncapped third-party damages and defense costs or waives liability for their own negligence.',
  'Non-Compete Locks':
    'Restricts you from working in your industry or with related contacts after the contract ends.',
  'Late Fee Spikes':
    'Applies steep early-exit penalties, deposit forfeiture, or rapid lockouts instead of proportional cure terms.',
  'Data Resale Rights':
    'Grants permanent rights to train AI models on your uploaded data or commercialize it after termination.',
}

const SAFE_TOPIC_SUMMARIES: Array<{ pattern: RegExp; summary: string }> = [
  {
    pattern: /\b(confidential|non-public|trade\s+secret)\b/i,
    summary:
      'Balanced confidentiality terms protecting non-public information with standard return or destruction timelines.',
  },
  {
    pattern: /\b(uptime|sla|soc\s*2|encrypt|breach|repair|maintenance|entry)\b/i,
    summary:
      'Clear service, security, or maintenance commitments with defined response and notice expectations.',
  },
  {
    pattern: /\b(invoice|payment|rent|grace\s+period|security\s+deposit|escrow)\b/i,
    summary:
      'Standard billing, rent, or deposit mechanics with clear due dates and no hidden fee escalations.',
  },
  {
    pattern: /\b(warrant|defect|remediation|patch)\b/i,
    summary:
      'Sets a standard defect-remediation commitment with a bounded review and cure window.',
  },
  {
    pattern: /\b(deliverable|scope|statement\s+of\s+work|subscription|authorized\s+users|premises|occupancy)\b/i,
    summary:
      'Defines core scope, access, or occupancy boundaries without hidden lock-in terms.',
  },
  {
    pattern: /\b(arbitration|governing\s+law|independent\s+contractor|quiet\s+enjoyment|community\s+rules)\b/i,
    summary:
      'Establishes governing law, legal relationship, or standard dispute and conduct rules.',
  },
]

function extractHighlightPhrase(trap: TrapMatch): string {
  const source = trap.matchedText
  const lowerSource = source.toLowerCase()

  for (const rule of RISK_LEXICON) {
    if (rule.category !== trap.category) {
      continue
    }
    for (const phrase of rule.phrases) {
      const idx = lowerSource.indexOf(phrase.toLowerCase())
      if (idx !== -1) {
        return source.slice(idx, idx + phrase.length)
      }
    }
    for (const pattern of rule.patterns) {
      const flags = pattern.flags.replace(/[gy]/g, '')
      const match = new RegExp(pattern.source, flags).exec(source)
      if (match && match[0]) {
        const compact = match[0].replace(/\s+/g, ' ').trim()
        if (compact.length <= 72) {
          return compact
        }
      }
    }
  }

  const trimmed = source.replace(/\s+/g, ' ').trim()
  if (trimmed.length <= 68) {
    return trimmed
  }
  return `${trimmed.slice(0, 65).trimEnd()}...`
}

function summarizeSafeClause(clause: TranslatableClause): string {
  for (const topic of SAFE_TOPIC_SUMMARIES) {
    if (topic.pattern.test(clause.title)) {
      return topic.summary
    }
  }
  for (const topic of SAFE_TOPIC_SUMMARIES) {
    if (topic.pattern.test(clause.text)) {
      return topic.summary
    }
  }
  const cleanTitle = clause.title.trim() || 'this section'
  return `Standard terms for ${cleanTitle} with no predatory triggers detected.`
}

function summarizeFlaggedClause(traps: TrapMatch[]): string {
  const ordered = [...traps].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 }
    return rank[a.risk] - rank[b.risk]
  })

  const lead = ordered[0]
  const anchor = extractHighlightPhrase(lead)
  const coreMeaning =
    CATEGORY_TRANSLATIONS[lead.category as RiskCategory] ?? lead.explanation

  const secondaryCategories = Array.from(
    new Set(ordered.slice(1).map((trap) => trap.category)),
  ).filter((category) => category !== lead.category)

  const leadLine = `Flags "${anchor}": ${coreMeaning}`
  if (secondaryCategories.length === 0) {
    return leadLine
  }

  return `${leadLine} Also triggers ${secondaryCategories.join(' and ')}.`
}

export function translateClause(clause: TranslatableClause): string {
  if (clause.traps.length === 0) {
    return summarizeSafeClause(clause)
  }
  return summarizeFlaggedClause(clause.traps)
}

export function translateClauses(clauses: AnalyzedClause[]): AnalyzedClause[] {
  return clauses.map((clause) => ({
    ...clause,
    summary: translateClause(clause),
  }))
}
