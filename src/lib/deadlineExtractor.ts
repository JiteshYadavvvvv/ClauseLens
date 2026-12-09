import type { AnalyzedClause, ExtractedDeadline } from '../types/clause'

interface SpanCandidate {
  kind: 'net' | 'time' | 'money' | 'percent'
  start: number
  end: number
  timeframe: string
  days?: number
}

const NET_PAYMENT_PATTERN = /\bnet[- ]?(\d+)(?:\s*(?:calendar\s+|business\s+)?days?)?\b/gi
const TIME_WINDOW_PATTERN =
  /\b(\d+)[- ]?(business\s+days?|calendar\s+days?|days?|hours?|weeks?|months?|years?)(?:\s+notice)?\b/gi
const MONEY_PATTERN =
  /(?:\$\s*\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?(?:\s*(?:million|billion|k|m|b))?|\bUSD\s+\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/gi
const PERCENT_PATTERN =
  /(?<![\d.])\d+(?:\.\d+)?%(?:\s*(?:APR|per\s+month|per\s+annum|per\s+year))?/gi

function extractSentence(text: string, index: number, length: number): string {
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
    if (
      (ch === '.' || ch === '!' || ch === '?') &&
      (i + 1 === text.length || /\s/.test(text[i + 1]))
    ) {
      end = i + 1
      break
    }
  }

  const sentence = text.slice(start, end).replace(/\s+/g, ' ').trim()
  if (sentence.length <= 240) {
    return sentence
  }

  const rel = Math.max(0, index - start)
  const sliceStart = Math.max(0, rel - 65)
  const sliceEnd = Math.min(sentence.length, rel + length + 105)
  const prefix = sliceStart > 0 ? '...' : ''
  const suffix = sliceEnd < sentence.length ? '...' : ''
  return `${prefix}${sentence.slice(sliceStart, sliceEnd).trim()}${suffix}`
}

function toDays(amount: number, unit: string): number {
  const normalized = unit.toLowerCase()
  if (normalized.startsWith('hour')) {
    return Math.round((amount / 24) * 100) / 100
  }
  if (normalized.startsWith('week')) {
    return amount * 7
  }
  if (normalized.startsWith('month')) {
    return amount * 30
  }
  if (normalized.startsWith('year')) {
    return amount * 365
  }
  return amount
}

function overlaps(
  occupied: Array<{ start: number; end: number }>,
  start: number,
  end: number,
): boolean {
  return occupied.some((range) => start < range.end && end > range.start)
}

function inferLabelAndConsequence(
  candidate: SpanCandidate,
  localWindow: string,
  sentence: string,
): { label: string; consequence: string } {
  const local = localWindow.toLowerCase()
  const ctx = `${local} ${sentence.toLowerCase()}`

  if (candidate.kind === 'net') {
    return {
      label: 'Payment Term',
      consequence: `Invoices must be settled within ${candidate.days ?? candidate.timeframe} days of receipt.`,
    }
  }

  if (candidate.kind === 'money') {
    if (/\bsecurity\s+deposit\b/.test(local) || (/\bdeposit\b/.test(ctx) && !/\brent\b/.test(local))) {
      if (/\bforfeit/.test(ctx)) {
        return {
          label: 'Deposit Forfeiture',
          consequence: 'Security deposit is at risk of full forfeiture on early exit.',
        }
      }
      return {
        label: 'Security Deposit',
        consequence: 'Held as security and subject to itemized post-move-out accounting.',
      }
    }
    if (/\bpenalty|liquidated\b/.test(ctx)) {
      return {
        label: 'Early Exit Penalty',
        consequence: 'Triggered as a liquidated penalty upon early termination.',
      }
    }
    if (/\blate\s+fee\b/.test(ctx)) {
      return {
        label: 'Late Fee',
        consequence: 'Assessed if payment is received after the grace period expires.',
      }
    }
    if (/\bretainer\b/.test(ctx)) {
      return {
        label: 'Monthly Retainer',
        consequence: 'Recurring monthly retainer charge under the ongoing support term.',
      }
    }
    if (/\brent\b/.test(ctx)) {
      return {
        label: 'Base Rent',
        consequence: 'Recurring monthly rent obligation due under the lease schedule.',
      }
    }
    if (/\bdishonored|returned|reimbursement\b/.test(ctx)) {
      return {
        label: 'Returned Payment Fee',
        consequence: 'Maximum reimbursement charge for dishonored or returned payments.',
      }
    }
    if (/\binstallment|milestone|fixed\s+fee|fee\b/.test(ctx)) {
      return {
        label: 'Contract Fee',
        consequence: 'Scheduled compensation amount tied to contract milestones.',
      }
    }
    return {
      label: 'Monetary Amount',
      consequence: sentence,
    }
  }

  if (candidate.kind === 'percent') {
    if (/\bservice\s+credit|credit\b/.test(local)) {
      return {
        label: 'SLA Credit',
        consequence: 'Maximum monthly fee credit available if uptime drops below target.',
      }
    }
    if (/\buptime|availability\b/.test(ctx)) {
      return {
        label: 'Uptime SLA',
        consequence: 'Monthly availability target; shortfalls may qualify for service credits.',
      }
    }
    if (/\bapr|interest|accrue|late\b/.test(ctx)) {
      return {
        label: 'Late Interest Rate',
        consequence: 'Interest rate applied to overdue balances past the due date.',
      }
    }
    return {
      label: 'Percentage Term',
      consequence: sentence,
    }
  }

  if (/\bauto|renew|non-renewal|opt-out|cancel|intent\s+to\s+vacate/.test(ctx)) {
    return {
      label: 'Renewal / Opt-Out Window',
      consequence: 'Missing this notice window locks in an automatic term renewal.',
    }
  }
  if (/\bgrace\s+period\b/.test(ctx)) {
    return {
      label: 'Grace Period',
      consequence: 'Penalty-free payment window before late fees are assessed.',
    }
  }
  if (/\bbreach|unauthorized\b/.test(ctx)) {
    return {
      label: 'Breach Notice Window',
      consequence: 'Maximum timeframe to notify affected parties after confirming a breach.',
    }
  }
  if (/\bliquidated\s+penalty|early\s+termination\b/.test(local)) {
    return {
      label: 'Early Exit Penalty',
      consequence: 'Triggered as a liquidated penalty upon early termination.',
    }
  }
  if (/\bsuspend|overdue|invoice|payable|due\b/.test(ctx)) {
    return {
      label: 'Payment / Suspension Window',
      consequence: 'Triggers late charges or service suspension once elapsed.',
    }
  }
  if (/\bwarrant|defect|patch|remediat|repair|urgent\b/.test(ctx)) {
    return {
      label: 'Cure / Repair Window',
      consequence: 'Timeframe committed for defect fixes or urgent repairs.',
    }
  }
  if (/\bentering\s+the\s+premises|landlord\s+entry|maintenance\b/.test(ctx)) {
    return {
      label: 'Advance Entry Notice',
      consequence: 'Required advance notice before non-emergency premises entry.',
    }
  }
  if (/\bsecurity\s+deposit|surrender|return|destroy|certification|destruction\b/.test(ctx)) {
    return {
      label: 'Return / Accounting Window',
      consequence: 'Deadline to return deposits or destroy confidential materials.',
    }
  }
  if (/\bsolicit|non-compet|following\s+expiration|surviv|remain\s+in\s+effect\b/.test(ctx)) {
    return {
      label: 'Post-Term Restriction',
      consequence: 'Duration obligations remain enforceable after contract end.',
    }
  }
  if (/\bcredit|acceptance|dispute|negotiation|cure\b/.test(ctx)) {
    return {
      label: 'Action Deadline',
      consequence: 'Required window to raise claims, credits, or cure notices.',
    }
  }
  if (/\bterm|commencing|fixed|preceding\b/.test(ctx)) {
    return {
      label: 'Term / Valuation Period',
      consequence: sentence,
    }
  }
  return {
    label: 'Time Window',
    consequence: sentence,
  }
}

export function extractDeadlines(
  text: string,
  clauseId = 'clause',
): ExtractedDeadline[] {
  if (!text.trim()) {
    return []
  }

  const occupied: Array<{ start: number; end: number }> = []
  const candidates: SpanCandidate[] = []

  for (const match of text.matchAll(NET_PAYMENT_PATTERN)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    const days = Number(match[1])
    occupied.push({ start, end })
    candidates.push({
      kind: 'net',
      start,
      end,
      timeframe: match[0].replace(/\s+/g, ' ').trim(),
      days,
    })
  }

  for (const match of text.matchAll(TIME_WINDOW_PATTERN)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (overlaps(occupied, start, end)) {
      continue
    }
    const amount = Number(match[1])
    const unit = match[2]
    occupied.push({ start, end })
    candidates.push({
      kind: 'time',
      start,
      end,
      timeframe: match[0].replace(/\s+/g, ' ').trim(),
      days: toDays(amount, unit),
    })
  }

  for (const match of text.matchAll(MONEY_PATTERN)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (overlaps(occupied, start, end)) {
      continue
    }
    occupied.push({ start, end })
    candidates.push({
      kind: 'money',
      start,
      end,
      timeframe: match[0].replace(/\s+/g, ' ').trim(),
    })
  }

  for (const match of text.matchAll(PERCENT_PATTERN)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (overlaps(occupied, start, end)) {
      continue
    }
    occupied.push({ start, end })
    candidates.push({
      kind: 'percent',
      start,
      end,
      timeframe: match[0].replace(/\s+/g, ' ').trim(),
    })
  }

  candidates.sort((a, b) => a.start - b.start)

  const seen = new Set<string>()
  const deadlines: ExtractedDeadline[] = []

  for (const candidate of candidates) {
    const sourceText = extractSentence(text, candidate.start, candidate.end - candidate.start)
    const dedupeKey = `${candidate.timeframe.toLowerCase()}::${sourceText}`
    if (seen.has(dedupeKey)) {
      continue
    }
    seen.add(dedupeKey)

    const windowStart = Math.max(0, candidate.start - 45)
    const windowEnd = Math.min(text.length, candidate.end + 45)
    const localWindow = text.slice(windowStart, windowEnd)
    const { label, consequence } = inferLabelAndConsequence(
      candidate,
      localWindow,
      sourceText,
    )

    const item: ExtractedDeadline = {
      id: `${clauseId}-dl-${deadlines.length + 1}`,
      label,
      timeframe: candidate.timeframe,
      sourceText,
      consequence,
    }

    if (candidate.days !== undefined) {
      item.days = candidate.days
    }

    deadlines.push(item)
  }

  return deadlines
}

export function extractDeadlinesFromClause(
  clause: Pick<AnalyzedClause, 'id' | 'text'>,
): ExtractedDeadline[] {
  return extractDeadlines(clause.text, clause.id)
}

export function attachDeadlines(clauses: AnalyzedClause[]): AnalyzedClause[] {
  return clauses.map((clause) => ({
    ...clause,
    deadlines: extractDeadlinesFromClause(clause),
  }))
}
