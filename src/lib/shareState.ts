import type { FullContractAudit } from './auditEngine'
import type { ContractPreset } from '../types/clause'

export interface SharedContractPayload {
  t: string
  x: string
}

export interface ResolvedShareContract {
  id: string
  title: string
  text: string
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(token: string): Uint8Array {
  const padded =
    token.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((token.length + 3) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function compressBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes.buffer as ArrayBuffer])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

async function decompressBytes(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes.buffer as ArrayBuffer])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

export async function encodeShareHash(input: {
  contractId: string
  title: string
  rawText: string
  presets: ContractPreset[]
}): Promise<string> {
  const matchingPreset = input.presets.find(
    (preset) =>
      preset.id === input.contractId &&
      preset.name === input.title &&
      preset.text === input.rawText,
  )

  if (matchingPreset) {
    return `#p=${encodeURIComponent(matchingPreset.id)}`
  }

  const payload: SharedContractPayload = {
    t: input.title,
    x: input.rawText,
  }
  const encoded = new TextEncoder().encode(JSON.stringify(payload))

  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressed = await compressBytes(encoded)
      return `#c=${bytesToBase64Url(compressed)}`
    } catch {
      return `#u=${bytesToBase64Url(encoded)}`
    }
  }

  return `#u=${bytesToBase64Url(encoded)}`
}

export async function buildShareUrl(input: {
  contractId: string
  title: string
  rawText: string
  presets: ContractPreset[]
}): Promise<string> {
  const hash = await encodeShareHash(input)
  const url = new URL(window.location.href)
  url.hash = hash
  return url.toString()
}

export async function parseShareFromHash(
  hash: string,
  presets: ContractPreset[],
): Promise<ResolvedShareContract | null> {
  if (!hash || hash.length < 4) {
    return null
  }

  if (hash.startsWith('#p=')) {
    const presetId = decodeURIComponent(hash.slice(3))
    const preset = presets.find((item) => item.id === presetId)
    if (!preset) {
      return null
    }
    return {
      id: preset.id,
      title: preset.name,
      text: preset.text,
    }
  }

  try {
    if (hash.startsWith('#c=') && typeof DecompressionStream !== 'undefined') {
      const compressed = base64UrlToBytes(hash.slice(3))
      const rawBytes = await decompressBytes(compressed)
      const parsed = JSON.parse(
        new TextDecoder().decode(rawBytes),
      ) as Partial<SharedContractPayload>
      if (typeof parsed.t === 'string' && typeof parsed.x === 'string') {
        return {
          id: 'shared',
          title: parsed.t,
          text: parsed.x,
        }
      }
      return null
    }

    if (hash.startsWith('#u=')) {
      const rawBytes = base64UrlToBytes(hash.slice(3))
      const parsed = JSON.parse(
        new TextDecoder().decode(rawBytes),
      ) as Partial<SharedContractPayload>
      if (typeof parsed.t === 'string' && typeof parsed.x === 'string') {
        return {
          id: 'shared',
          title: parsed.t,
          text: parsed.x,
        }
      }
    }
  } catch {
    return null
  }

  return null
}

export function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'clauselens-contract'
}

export function buildMarkdownReport(
  audit: FullContractAudit,
  bookmarkedIds: string[],
): string {
  const bookmarkSet = new Set(bookmarkedIds)
  const draftMap = new Map(
    audit.counterDrafts.map((draft) => [draft.clauseId, draft]),
  )

  const lines: string[] = [
    `# ClauseLens Audit Report — ${audit.title}`,
    '',
    `- **Audit ID**: \`${audit.id}\``,
    `- **Analyzed At**: ${audit.analyzedAt}`,
    `- **Overall Risk**: ${audit.overallRisk.toUpperCase()} (${audit.riskScore}/100 · Grade ${audit.riskGrade})`,
    `- **Clauses**: ${audit.clauses.length} total (${audit.counts.high} high, ${audit.counts.medium} medium, ${audit.counts.low} safe)`,
    `- **Detected Traps**: ${audit.traps.length}`,
    `- **Extracted Deadlines**: ${audit.deadlines.length}`,
    '',
    '## Clause-by-Clause Breakdown',
    '',
  ]

  for (const clause of audit.clauses) {
    const bookmarkTag = bookmarkSet.has(clause.id) ? ' · [BOOKMARKED]' : ''
    lines.push(
      `### ${String(clause.index).padStart(2, '0')}. ${clause.title} — ${clause.risk.toUpperCase()} (${clause.score.toFixed(2)})${bookmarkTag}`,
    )
    lines.push('')
    lines.push(`**Plain-English Translation:** ${clause.summary}`)
    lines.push('')

    if (clause.traps.length > 0) {
      lines.push('**Flagged Traps:**')
      for (const trap of clause.traps) {
        lines.push(
          `- **${trap.category} — ${trap.label}** (\`${trap.risk}\`): "${trap.matchedText}"`,
        )
      }
      lines.push('')
    }

    if (clause.deadlines.length > 0) {
      lines.push('**Deadlines & Terms:**')
      for (const deadline of clause.deadlines) {
        lines.push(
          `- ${deadline.label}: **${deadline.timeframe}** — ${deadline.consequence}`,
        )
      }
      lines.push('')
    }

    const draft = draftMap.get(clause.id)
    if (draft) {
      lines.push('**Proposed Fair Counter-Clause:**')
      lines.push('')
      lines.push(`> ${draft.proposedLanguage}`)
      lines.push('')
    }

    lines.push('**Original Text:**')
    lines.push('')
    lines.push(clause.text)
    lines.push('')
  }

  return lines.join('\n')
}

export function buildJsonReport(
  audit: FullContractAudit,
  contractId: string,
  bookmarkedIds: string[],
): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      contractId,
      bookmarkedIds,
      audit,
    },
    null,
    2,
  )
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export async function copyText(value: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      return fallbackCopyText(value)
    }
  }
  return fallbackCopyText(value)
}

function fallbackCopyText(value: string): boolean {
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.focus()
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

