import type { RiskCategory } from '../data/riskLexicon'
import type { AnalyzedClause, TrapMatch } from '../types/clause'

export type PartyContext = 'contractor' | 'lease' | 'saas' | 'general'

export interface CounterClauseDraft {
  clauseId: string
  clauseTitle: string
  categories: string[]
  subject: string
  politeNote: string
  proposedLanguage: string
  copyText: string
}

type CounterInputClause = Pick<AnalyzedClause, 'id' | 'title' | 'text' | 'traps'>

interface CategoryTemplate {
  rationale: string
  rewrite: (context: PartyContext) => string
}

const COUNTER_TEMPLATES: Record<RiskCategory, CategoryTemplate> = {
  'IP Overreach': {
    rationale:
      'clarify ownership of paid deliverables while preserving pre-existing tools and off-hours work',
    rewrite: (context) => {
      const provider = context === 'contractor' ? 'Contractor' : 'Provider'
      const recipient = context === 'contractor' ? 'Client' : 'Customer'
      return `Upon full payment of applicable fees, ${recipient} shall own all right, title, and interest in the custom Deliverables created specifically under the applicable Statement of Work. ${provider} retains sole ownership of all pre-existing tools, libraries, methodologies, and independent inventions developed outside the scope of paid Deliverables, and grants ${recipient} a non-exclusive, perpetual, royalty-free license to any background components incorporated into the Deliverables solely as needed to use them.`
    },
  },
  'Auto-Renewal Traps': {
    rationale:
      'provide a clear 15-day opt-out window and prevent silent annual lock-ins',
    rewrite: (context) => {
      if (context === 'lease') {
        return 'Upon expiration of the initial lease term, this tenancy shall continue on a month-to-month basis unless both Landlord and Tenant execute a written renewal agreement at least 15 days prior to expiration. Either party may decline renewal or terminate the month-to-month term upon 30 days written notice delivered by email or signed letter.'
      }
      return 'Following the initial term, this Agreement shall renew on a month-to-month basis unless either party delivers written notice of non-renewal via email at least 15 days prior to the end of the current period. Provider shall send a written renewal reminder at least 30 days before any scheduled renewal date, and no penalty shall apply to timely opt-out notices.'
    },
  },
  'Unilateral Modifications': {
    rationale:
      'keep pricing predictable during the active term and allow penalty-free exit on rate changes',
    rewrite: (context) => {
      if (context === 'lease') {
        return 'Base rent and recurring service fees shall remain fixed throughout the active Lease term. Any adjustment to non-utility building charges may take effect only upon mutual renewal, with at least 30 days advance written notice, and Tenant retains the right to decline renewal without penalty.'
      }
      return 'Fees specified in the Order Form shall remain fixed for the active Subscription Term. Any proposed rate adjustment upon renewal requires at least 30 days advance written notice, shall not exceed 5% per year, and entitles Customer to terminate prior to the renewal date without penalty if the updated pricing is not accepted.'
    },
  },
  'Broad Indemnity': {
    rationale:
      'establish mutual, fault-based indemnification with a symmetric liability cap',
    rewrite: (context) => {
      if (context === 'lease') {
        return 'Each party shall be responsible for bodily injury or property damage to the extent caused by its own negligence or willful misconduct. Nothing in this Lease waives Landlord liability for building maintenance failures, code violations, or Landlord negligence, and Tenant indemnification applies solely to losses directly caused by Tenant or Tenant guests inside the Premises.'
      }
      return "Each party shall mutually indemnify, defend, and hold the other harmless from third-party claims directly resulting from the indemnifying party's gross negligence, willful misconduct, or material breach of law, provided the indemnified party gives prompt written notice and reasonable cooperation. Except for willful misconduct, each party's aggregate liability under this Agreement shall be mutually capped at the total fees paid or payable during the preceding 12 months."
    },
  },
  'Non-Compete Locks': {
    rationale:
      'protect confidential trade secrets without restricting future independent work',
    rewrite: () =>
      'Nothing in this Agreement restricts either party from offering general services, developing independent software, or working with clients in similar industries, provided that both parties strictly honor their mutual Confidentiality obligations and refrain from using the other party’s proprietary trade secrets. For 12 months following termination, neither party shall directly solicit employees with whom it worked closely during the engagement, excluding responses to general public job postings.',
  },
  'Late Fee Spikes': {
    rationale:
      'align termination, cure periods, and refunds proportionally for both parties',
    rewrite: (context) => {
      if (context === 'lease') {
        return 'Tenant may terminate this Lease early upon 30 days written notice subject to a single-month administrative re-letting fee, or upon Landlord finding a qualified replacement tenant, whichever cost is lower. Landlord shall return the security deposit less itemized actual repairs beyond normal wear and tear within 30 days of surrender.'
      }
      return 'Either party may terminate for convenience upon 30 days written notice, with compensation payable for all completed milestones and documented work in progress (or a pro-rata refund of unused prepaid fees). Access suspension or late interest applies only to undisputed invoices remaining unpaid 15 business days after written notice of delinquency.'
    },
  },
  'Data Resale Rights': {
    rationale:
      'ensure uploaded data remains strictly confidential and excluded from commercial AI training',
    rewrite: () =>
      'Customer retains 100% ownership and all intellectual property rights in Customer Data. Vendor may process Customer Data solely to deliver, maintain, and secure the contracted services for Customer, and shall never sell, share, or use Customer Data or uploaded documents to train, fine-tune, or commercialize machine learning models across customers. Upon termination, Vendor shall export and permanently delete all Customer Data within 30 days.',
  },
}

export function detectPartyContext(text: string): PartyContext {
  const lower = text.toLowerCase()
  if (/\b(landlord|tenant|premises|lease)\b/.test(lower)) {
    return 'lease'
  }
  if (/\b(vendor|customer|subscription|platform|saas)\b/.test(lower)) {
    return 'saas'
  }
  if (/\b(contractor|client|deliverables|statement of work)\b/.test(lower)) {
    return 'contractor'
  }
  return 'general'
}

function getOrderedUniqueCategories(traps: TrapMatch[]): RiskCategory[] {
  const rank = { high: 0, medium: 1, low: 2 }
  const sorted = [...traps].sort((a, b) => rank[a.risk] - rank[b.risk])
  const seen = new Set<string>()
  const categories: RiskCategory[] = []

  for (const trap of sorted) {
    if (!seen.has(trap.category) && trap.category in COUNTER_TEMPLATES) {
      seen.add(trap.category)
      categories.push(trap.category as RiskCategory)
    }
  }

  return categories
}

export function generateCounterForCategory(
  category: RiskCategory,
  context: PartyContext = 'general',
): { politeNote: string; proposedLanguage: string; copyText: string } {
  const template = COUNTER_TEMPLATES[category]
  const politeNote = `To ${template.rationale}, we kindly propose the following balanced revision:`
  const proposedLanguage = template.rewrite(context)
  return {
    politeNote,
    proposedLanguage,
    copyText: `${politeNote}\n\n"${proposedLanguage}"`,
  }
}

export function generateCounterClause(
  clause: CounterInputClause,
): CounterClauseDraft | null {
  if (clause.traps.length === 0) {
    return null
  }

  const categories = getOrderedUniqueCategories(clause.traps)
  if (categories.length === 0) {
    return null
  }

  const context = detectPartyContext(`${clause.title} ${clause.text}`)
  const rationales = categories.map((cat) => COUNTER_TEMPLATES[cat].rationale)
  const rationaleText =
    rationales.length === 1
      ? rationales[0]
      : `${rationales.slice(0, -1).join(', ')} and ${rationales[rationales.length - 1]}`

  const politeNote = `Regarding "${clause.title}", to ${rationaleText}, we would appreciate updating this section as follows:`
  const proposedLanguage = categories
    .map((cat) => COUNTER_TEMPLATES[cat].rewrite(context))
    .join('\n\n')

  return {
    clauseId: clause.id,
    clauseTitle: clause.title,
    categories,
    subject: `Suggested Revision: ${clause.title}`,
    politeNote,
    proposedLanguage,
    copyText: `${politeNote}\n\n"${proposedLanguage}"`,
  }
}

export function generateCounterClauses(
  clauses: CounterInputClause[],
): CounterClauseDraft[] {
  return clauses
    .map(generateCounterClause)
    .filter((draft): draft is CounterClauseDraft => draft !== null)
}
