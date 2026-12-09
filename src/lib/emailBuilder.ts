import type { CounterClauseDraft } from './counterGenerator'
import type { AnalyzedClause } from '../types/clause'

export type NegotiationTone = 'Collaborative' | 'Firm' | 'Client-Friendly'

export interface EmailBuilderInput {
  contractTitle: string
  counterpartyName?: string
  senderName?: string
  tone: NegotiationTone
  clauses: AnalyzedClause[]
  draftsByClauseId: Map<string, CounterClauseDraft>
}

export interface GeneratedNegotiationEmail {
  subject: string
  body: string
  fullText: string
  markdownText: string
}

function getGreeting(counterpartyName: string | undefined, tone: NegotiationTone): string {
  const name = counterpartyName?.trim()
  if (name) {
    return tone === 'Firm' ? `Dear ${name},` : `Hi ${name},`
  }
  return tone === 'Firm' ? 'Dear Legal & Contracting Team,' : 'Hi Team,'
}

function getOpening(contractTitle: string, count: number, tone: NegotiationTone): string {
  const title = contractTitle.trim() || 'the agreement'
  if (tone === 'Collaborative') {
    return `Thank you for sending over ${title}. We are excited to move forward together. After reviewing the terms, we noted ${count} ${count === 1 ? 'section' : 'sections'} where targeted adjustments will help align risk and expectations cleanly for both sides:`
  }
  if (tone === 'Firm') {
    return `Following our review of ${title}, we require the following ${count} ${count === 1 ? 'revision' : 'revisions'} before executing the agreement. Each item below addresses an asymmetric allocation of liability, lock-in, or pricing terms:`
  }
  return `Thanks again for sharing ${title} — we appreciate the partnership and want to get this finalized smoothly. To keep things straightforward and balanced for our team, could we align on the ${count} ${count === 1 ? 'update' : 'updates'} below?`
}

function getClosing(senderName: string | undefined, tone: NegotiationTone): string {
  const sender = senderName?.trim()
  const signOff =
    tone === 'Collaborative'
      ? `If these updates work on your end, we are ready to sign promptly. Happy to hop on a brief call if helpful.\n\nBest regards,`
      : tone === 'Firm'
        ? `Please incorporate these revisions into an updated draft so we can proceed to execution.\n\nSincerely,`
        : `Let us know if these adjustments look good on your side, and we can turn around a signed copy right away.\n\nWarm regards,`

  return sender ? `${signOff}\n${sender}` : signOff
}

export function buildNegotiationEmail(
  input: EmailBuilderInput,
): GeneratedNegotiationEmail {
  const cleanTitle = input.contractTitle.trim() || 'Contract Agreement'
  const subject = `Proposed Revisions: ${cleanTitle}`
  const greeting = getGreeting(input.counterpartyName, input.tone)
  const opening = getOpening(cleanTitle, input.clauses.length, input.tone)
  const closing = getClosing(input.senderName, input.tone)

  if (input.clauses.length === 0) {
    const emptyBody = `${greeting}\n\n${opening}\n\n(Select one or more flagged or bookmarked clauses to generate proposed revisions.)\n\n${closing}`
    return {
      subject,
      body: emptyBody,
      fullText: `Subject: ${subject}\n\n${emptyBody}`,
      markdownText: `# ${subject}\n\n${emptyBody}`,
    }
  }

  const textSections = input.clauses.map((clause, index) => {
    const draft = input.draftsByClauseId.get(clause.id)
    const header = `${index + 1}. Section ${clause.index} — ${clause.title}`

    if (!draft) {
      return `${header}\nReason: ${clause.summary}`
    }

    const reasonPrefix =
      input.tone === 'Firm'
        ? `Issue (${draft.categories.join(', ')}):`
        : 'Reason:'
    return `${header}\n${reasonPrefix} ${draft.politeNote}\n\nProposed Language:\n"${draft.proposedLanguage}"`
  })

  const mdSections = input.clauses.map((clause, index) => {
    const draft = input.draftsByClauseId.get(clause.id)
    const header = `### ${index + 1}. Section ${clause.index} — ${clause.title}`

    if (!draft) {
      return `${header}\n\n- **Reason:** ${clause.summary}`
    }

    return `${header}\n\n- **Focus:** ${draft.categories.join(', ')}\n- **Reason:** ${draft.politeNote}\n\n> ${draft.proposedLanguage}`
  })

  const body = `${greeting}\n\n${opening}\n\n${textSections.join('\n\n---\n\n')}\n\n${closing}`
  const markdownBody = `${greeting}\n\n${opening}\n\n${mdSections.join('\n\n')}\n\n${closing}`

  return {
    subject,
    body,
    fullText: `Subject: ${subject}\n\n${body}`,
    markdownText: `# ${subject}\n\n${markdownBody}`,
  }
}

