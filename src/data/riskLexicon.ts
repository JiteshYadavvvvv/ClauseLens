import type { RiskLevel } from '../types/clause'

export const RISK_CATEGORIES = [
  'IP Overreach',
  'Auto-Renewal Traps',
  'Unilateral Modifications',
  'Broad Indemnity',
  'Non-Compete Locks',
  'Late Fee Spikes',
  'Data Resale Rights',
] as const

export type RiskCategory = (typeof RISK_CATEGORIES)[number]

export interface RiskRule {
  id: string
  label: string
  category: RiskCategory
  risk: RiskLevel
  weight: number
  patterns: RegExp[]
  phrases: string[]
  explanation: string
  suggestion: string
  extractSnippet: (text: string) => string | null
}

function findFirstMatch(
  text: string,
  patterns: RegExp[],
  phrases: string[],
): { index: number; length: number } | null {
  let best: { index: number; length: number } | null = null

  for (const pattern of patterns) {
    const flags = pattern.flags.replace(/[gy]/g, '')
    const safePattern = new RegExp(pattern.source, flags)
    const match = safePattern.exec(text)
    if (match && match[0]) {
      if (!best || match.index < best.index) {
        best = { index: match.index, length: match[0].length }
      }
    }
  }

  const lowerText = text.toLowerCase()
  for (const phrase of phrases) {
    const idx = lowerText.indexOf(phrase.toLowerCase())
    if (idx !== -1) {
      if (!best || idx < best.index) {
        best = { index: idx, length: phrase.length }
      }
    }
  }

  return best
}

function extractSentenceAroundMatch(
  text: string,
  index: number,
  length: number,
): string {
  let start = 0
  for (let i = index - 1; i >= 0; i -= 1) {
    const ch = text[i]
    if (ch === '\n') {
      start = i + 1
      break
    }
    if ((ch === '.' || ch === '!' || ch === '?') && /\s/.test(text[i + 1] ?? '')) {
      start = i + 2
      break
    }
  }

  let end = text.length
  for (let i = index + length; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === '\n') {
      end = i
      break
    }
    if ((ch === '.' || ch === '!' || ch === '?') && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      end = i + 1
      break
    }
  }

  const sentence = text.slice(start, end).replace(/\s+/g, ' ').trim()
  if (sentence.length <= 260) {
    return sentence
  }

  const relativeIndex = Math.max(0, index - start)
  const sliceStart = Math.max(0, relativeIndex - 70)
  const sliceEnd = Math.min(sentence.length, relativeIndex + length + 110)
  const prefix = sliceStart > 0 ? '...' : ''
  const suffix = sliceEnd < sentence.length ? '...' : ''
  return `${prefix}${sentence.slice(sliceStart, sliceEnd).trim()}${suffix}`
}

function createSnippetExtractor(
  patterns: RegExp[],
  phrases: string[],
): (text: string) => string | null {
  return (text: string) => {
    const match = findFirstMatch(text, patterns, phrases)
    if (!match) {
      return null
    }
    return extractSentenceAroundMatch(text, match.index, match.length)
  }
}

function defineRule(
  rule: Omit<RiskRule, 'extractSnippet'>,
): RiskRule {
  return {
    ...rule,
    extractSnippet: createSnippetExtractor(rule.patterns, rule.phrases),
  }
}

export const RISK_LEXICON: RiskRule[] = [
  defineRule({
    id: 'ip-sweeping-assignment',
    label: 'Sweeping IP & Off-Hours Invention Assignment',
    category: 'IP Overreach',
    risk: 'high',
    weight: 30,
    patterns: [
      /irrevocably\s+assigns?\b[\s\S]{0,80}\b(all\s+right|title|inventions|intellectual\s+property)/i,
      /whether\s+or\s+not\s+(created|conceived|developed)\s+(during|on)\s+working\s+hours/i,
      /\b(all|any)\s+inventions[\s\S]{0,60}conceived[\s\S]{0,60}reduced\s+to\s+practice/i,
    ],
    phrases: [
      'whether or not created during working hours',
      'irrevocably assigns to client all right, title, and interest',
      'waives all moral rights',
    ],
    explanation:
      'Captures inventions and creative work made outside working hours or unrelated to the engagement, alongside a waiver of moral rights.',
    suggestion:
      'Limit IP assignment strictly to paid deliverables created within the Statement of Work, and explicitly exclude off-hours projects.',
  }),
  defineRule({
    id: 'ip-prior-tools-capture',
    label: 'Background & Prior Inventions Capture',
    category: 'IP Overreach',
    risk: 'high',
    weight: 28,
    patterns: [
      /prior\s+(developer\s+utilities|inventions|codebases|tools|ip)[\s\S]{0,80}(assigned|work\s+made\s+for\s+hire)/i,
      /pre-existing\s+(codebases|materials|libraries|tools)[\s\S]{0,80}assigned\s+in\s+full/i,
    ],
    phrases: [
      'assigned in full as work made for hire',
      'pre-existing codebases',
      'background technology is hereby assigned',
    ],
    explanation:
      'Transfers ownership of your pre-existing libraries, tooling, and reusable utilities rather than granting a limited license.',
    suggestion:
      'Carve out Background IP on Schedule B so you retain ownership and grant only a non-exclusive license for deliverables.',
  }),
  defineRule({
    id: 'auto-renewal-lock-in',
    label: '60-Day Automatic Renewal Lock-In',
    category: 'Auto-Renewal Traps',
    risk: 'high',
    weight: 26,
    patterns: [
      /automatically\s+renew\s+for\s+(successive|additional|a\s+full)\s+\d+[- ]?(month|year)/i,
      /(at\s+least|minimum\s+of)\s+(45|60|90)\s+days\s+prior\s+to/i,
      /binds?\s+\w+\s+to\s+an\s+additional\s+\d+[- ]?(month|year)\s+(commitment|term)/i,
    ],
    phrases: [
      'automatically renew for successive 12-month periods',
      'automatically renew for a full 12-month fixed term',
      'at least 60 days prior to',
    ],
    explanation:
      'Locks you into another full annual commitment unless written cancellation arrives in an easily missed 60+ day advance window.',
    suggestion:
      'Switch renewal to month-to-month after the initial term or require affirmative written opt-in and a 15-to-30-day reminder notice.',
  }),
  defineRule({
    id: 'auto-renewal-narrow-window',
    label: 'Restrictive Cancellation Window & Channel',
    category: 'Auto-Renewal Traps',
    risk: 'medium',
    weight: 18,
    patterns: [
      /no\s+more\s+than\s+\d+\s+days\s+prior/i,
      /outside\s+that\s+\d+[- ]?day\s+window[\s\S]{0,40}(void|invalid|ineffective)/i,
      /rather\s+than\s+the\s+portal\s+are\s+void/i,
    ],
    phrases: [
      'outside that 30-day window',
      'cancellation requests submitted outside',
      'rather than the portal are void',
    ],
    explanation:
      'Invalidates cancellation notices sent too early or via standard email, creating procedural traps around renewal deadlines.',
    suggestion:
      'Allow written cancellation via email at any time up to 30 days before renewal without an earliest-notice cutoff.',
  }),
  defineRule({
    id: 'unilateral-price-hike',
    label: 'Uncapped Unilateral Fee & Rate Escalation',
    category: 'Unilateral Modifications',
    risk: 'high',
    weight: 28,
    patterns: [
      /unilaterally\s+(modify|increase|adjust|change)\s+(subscription\s+)?(rates|fees|pricing)/i,
      /increase\s+(per-seat\s+)?pricing\s+without\s+cap/i,
      /sole\s+right\s+to\s+(adjust|modify|increase)[\s\S]{0,80}(fees|charges|rates)/i,
    ],
    phrases: [
      'increase per-seat pricing without cap',
      'reserves the sole right to adjust',
      'unilaterally modify subscription rates',
    ],
    explanation:
      'Permits the counterparty to raise pricing or introduce uncapped fee adjustments unilaterally during or upon renewal.',
    suggestion:
      'Cap annual price increases at CPI or 3–5% upon renewal and freeze mid-term rates unless mutually signed.',
  }),
  defineRule({
    id: 'unilateral-surcharge-waiver',
    label: 'Mid-Term Surcharges & Termination Waiver',
    category: 'Unilateral Modifications',
    risk: 'high',
    weight: 24,
    patterns: [
      /introduce\s+new\s+(building\s+service|usage-based\s+overage|administrative)?\s*(charges|fees)\s+at\s+any\s+time/i,
      /waives?\s+any\s+right\s+to\s+(withhold\s+payment\s+or\s+)?terminate[\s\S]{0,50}fee\s+increases/i,
    ],
    phrases: [
      'introduce new building service charges at any time',
      'introduce new usage-based overage fees at any time',
      'deemed enforceable as additional rent',
    ],
    explanation:
      'Allows new fees to be added mid-term on short notice while stripping away your right to exit the contract.',
    suggestion:
      'Prohibit new mid-term surcharges or grant a penalty-free termination window if fees increase.',
  }),
  defineRule({
    id: 'indemnity-uncapped-defense',
    label: 'Uncapped Broad Indemnification & Counsel Control',
    category: 'Broad Indemnity',
    risk: 'high',
    weight: 30,
    patterns: [
      /\b(broadly\s+)?indemnify,?\s+defend,?\s+and\s+hold\s+harmless\b/i,
      /(indemnification\s+obligation\s+is\s+uncapped|no\s+monetary\s+cap\s+on\s+\w+['’]s\s+indemnification)/i,
      /sole\s+discretion\s+to\s+select\s+counsel\s+and\s+approve\s+settlements/i,
    ],
    phrases: [
      'indemnification obligation is uncapped',
      'excludes any limitation of liability',
      'no monetary cap on customer\'s indemnification',
    ],
    explanation:
      'Exposes you to unlimited third-party damages and legal defense costs while surrendering control of counsel and settlement terms.',
    suggestion:
      'Make indemnification mutual, tie it strictly to third-party IP or gross negligence claims, and subject it to the overall liability cap.',
  }),
  defineRule({
    id: 'indemnity-negligence-waiver',
    label: 'Counterparty Negligence & Liability Waiver',
    category: 'Broad Indemnity',
    risk: 'high',
    weight: 27,
    patterns: [
      /waive\s+all\s+claims\s+against[\s\S]{0,100}ordinary\s+negligence/i,
      /regardless\s+of\s+cause[\s\S]{0,60}ordinary\s+negligence/i,
      /shall\s+not\s+exceed\s+the\s+subscription\s+fees[\s\S]{0,40}\b(1|3)\s+months\b/i,
    ],
    phrases: [
      'including losses resulting from landlord\'s ordinary negligence',
      'release, waive all claims against',
      'during the 3 months immediately preceding',
    ],
    explanation:
      'Forces you to absorb losses caused by the counterparty’s own negligence or compresses their liability to a tiny fee window.',
    suggestion:
      'Delete waivers of counterparty negligence and require a symmetric liability cap of at least 12 months of fees.',
  }),
  defineRule({
    id: 'non-compete-restriction',
    label: 'Broad Post-Term Non-Compete Restriction',
    category: 'Non-Compete Locks',
    risk: 'high',
    weight: 26,
    patterns: [
      /for\s+a\s+period\s+of\s+(12|18|24|36)\s+months\s+following[\s\S]{0,80}shall\s+not\s+(directly\s+or\s+indirectly|compete|develop)/i,
      /shall\s+not\s+directly\s+or\s+indirectly\s+(develop|work|engage|advise|compete)/i,
    ],
    phrases: [
      'shall not directly or indirectly develop software for',
      'within north america or europe',
      'for a period of 18 months following expiration or termination',
    ],
    explanation:
      'Restricts your ability to take future work across an entire industry vertical and geography for 12–24+ months after the contract ends.',
    suggestion:
      'Remove the non-compete entirely and rely on standard confidentiality terms to protect trade secrets.',
  }),
  defineRule({
    id: 'non-solicitation-overreach',
    label: 'Extended Non-Solicitation Lock',
    category: 'Non-Compete Locks',
    risk: 'medium',
    weight: 16,
    patterns: [
      /nor\s+solicit\s+any\s+(employee|contractor|customer|client)/i,
      /non-solicitation[\s\S]{0,80}(18|24|36)\s+months/i,
    ],
    phrases: [
      'nor solicit any employee or customer',
    ],
    explanation:
      'Extends broad customer and personnel non-solicitation restrictions beyond standard 12-month direct-contact limits.',
    suggestion:
      'Narrow non-solicitation to 12 months, limited to personnel you directly worked with, and carve out general job postings.',
  }),
  defineRule({
    id: 'late-fee-break-penalty',
    label: 'Punitive Early Termination & Deposit Forfeiture',
    category: 'Late Fee Spikes',
    risk: 'high',
    weight: 26,
    patterns: [
      /early\s+termination\s+(liquidated\s+)?penalty\s+equal\s+to\s+\d+\s+months/i,
      /forfeit\s+the\s+full\s+security\s+deposit/i,
      /(?:late\s+fee|interest)[\s\S]{0,50}(?:(?<![\d.])(?:[2-9]|\d{2,})(?:\.\d+)?%\s+per\s+month|\b(?:1[89]|[2-9]\d)%\s+per\s+annum)/i,
      /late\s+fee\s+(?:of|equal\s+to)\s+\$(?:[1-9]\d{2,}(?:,\d{3})*)/i,
    ],
    phrases: [
      'liquidated penalty equal to 3 months of base rent',
      'forfeit the full security deposit',
    ],
    explanation:
      'Imposes multi-month liquidated penalties, automatic deposit forfeiture, or aggressive compounding late charges if you exit or pay late.',
    suggestion:
      'Cap early break fees to actual re-letting costs or 1 month of fees, prohibit blanket deposit forfeiture, and allow a cure period.',
  }),
  defineRule({
    id: 'late-fee-suspension-no-refund',
    label: 'Rapid Suspension & Zero-Refund Lockout',
    category: 'Late Fee Spikes',
    risk: 'medium',
    weight: 17,
    patterns: [
      /immediately\s+suspend[\s\S]{0,40}\b([1-7])\s+days\s+notice/i,
      /may\s+not\s+terminate\s+for\s+convenience\s+or\s+receive\s+pro-rata\s+refunds/i,
      /without\s+early\s+termination\s+fee\s+or\s+payment\s+for\s+unbilled\s+work/i,
    ],
    phrases: [
      'receive pro-rata refunds of prepaid annual fees',
      'payment for unbilled work in progress',
    ],
    explanation:
      'Allows rapid access suspension or unilateral cancellation without compensating work in progress or refunding unused prepaid fees.',
    suggestion:
      'Require 15 business days notice for undisputed overdue amounts only, and guarantee pro-rata refunds or kill fees on convenience termination.',
  }),
  defineRule({
    id: 'data-perpetual-ai-license',
    label: 'Perpetual Data & AI Training Commercialization License',
    category: 'Data Resale Rights',
    risk: 'high',
    weight: 30,
    patterns: [
      /perpetual,\s+irrevocable,[\s\S]{0,60}license\s+to[\s\S]{0,80}(train|aggregate|commercialize|sell|sublicense)/i,
      /train,\s+fine-tune,?\s+and\s+commercialize[\s\S]{0,60}(machine\s+learning|ai|analytics|models)/i,
      /(sell|resell|monetize|commercialize)\s+(customer\s+data|user\s+data|telemetry|derivative\s+analytics)/i,
    ],
    phrases: [
      'perpetual, irrevocable, worldwide, royalty-free license',
      'train, fine-tune, and commercialize',
      'this license survives termination indefinitely',
    ],
    explanation:
      'Grants permanent rights to ingest your uploaded documents and data into commercial AI models or derivative products that survive termination.',
    suggestion:
      'Restrict data processing strictly to delivering the contracted service, prohibit AI training on Customer Data, and require deletion on exit.',
  }),
  defineRule({
    id: 'data-third-party-sharing',
    label: 'Broad Third-Party Data Sharing & Telemetry Rights',
    category: 'Data Resale Rights',
    risk: 'medium',
    weight: 18,
    patterns: [
      /(share|disclose|transfer)\s+(aggregated|usage|customer)\s+data\s+(with|to)\s+third\s+parties/i,
      /derivative\s+analytics\s+products/i,
    ],
    phrases: [
      'derivative analytics products',
      'system telemetry to train',
    ],
    explanation:
      'Permits repackaging telemetry or aggregated usage data into external analytics offerings without explicit opt-out controls.',
    suggestion:
      'Require strict anonymization standards and an explicit contractual opt-out from cross-customer analytics.',
  }),
]
