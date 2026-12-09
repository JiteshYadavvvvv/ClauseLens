import { FOSTER_STAGES } from '../data/fosterPlaybooks'
import { slugifyFilename } from './shareState'
import type { FosterMetrics, FosterPlaybook } from '../types/foster'

const CUSTOM_TRACKS_KEY = 'clauselens.foster.customTracks.v1'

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

export async function encodeFosterShareHash(
  playbook: FosterPlaybook,
): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify(playbook))

  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressed = await compressBytes(encoded)
      return `#f=${bytesToBase64Url(compressed)}`
    } catch {
      return `#fu=${bytesToBase64Url(encoded)}`
    }
  }

  return `#fu=${bytesToBase64Url(encoded)}`
}

export async function buildFosterShareUrl(
  playbook: FosterPlaybook,
): Promise<string> {
  const hash = await encodeFosterShareHash(playbook)
  const url = new URL(window.location.href)
  url.hash = hash
  return url.toString()
}

function isValidPlaybook(candidate: unknown): candidate is FosterPlaybook {
  if (!candidate || typeof candidate !== 'object') {
    return false
  }
  const obj = candidate as Partial<FosterPlaybook>
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.repoSlug === 'string' &&
    Array.isArray(obj.milestones) &&
    Array.isArray(obj.blockers) &&
    Array.isArray(obj.checkIns) &&
    typeof obj.currentStage === 'string' &&
    FOSTER_STAGES.includes(obj.currentStage)
  )
}

export async function parseFosterShareFromHash(
  hash: string,
): Promise<FosterPlaybook | null> {
  if (!hash || (!hash.startsWith('#f=') && !hash.startsWith('#fu='))) {
    return null
  }

  try {
    if (hash.startsWith('#f=') && typeof DecompressionStream !== 'undefined') {
      const compressed = base64UrlToBytes(hash.slice(3))
      const rawBytes = await decompressBytes(compressed)
      const parsed = JSON.parse(new TextDecoder().decode(rawBytes)) as unknown
      return isValidPlaybook(parsed) ? parsed : null
    }

    if (hash.startsWith('#fu=')) {
      const rawBytes = base64UrlToBytes(hash.slice(4))
      const parsed = JSON.parse(new TextDecoder().decode(rawBytes)) as unknown
      return isValidPlaybook(parsed) ? parsed : null
    }
  } catch {
    return null
  }

  return null
}

export function buildFosterContributingMarkdown(
  playbook: FosterPlaybook,
  metrics: FosterMetrics,
): string {
  const lines: string[] = [
    `# Contributing to ${playbook.name} (\`${playbook.repoSlug}\`)`,
    '',
    playbook.summary,
    '',
    `- **Category:** ${playbook.category}`,
    `- **Active Track Stage:** ${playbook.currentStage}`,
    `- **Health Momentum:** ${metrics.momentumScore}/100`,
    `- **Stage Readiness:** ${metrics.readinessScore}% (${metrics.readinessLevel})`,
    '',
    '## Contributor Foster Roadmap',
    '',
  ]

  for (const stage of FOSTER_STAGES) {
    const milestones = playbook.milestones.filter((m) => m.stage === stage)
    const checkIns = playbook.checkIns.filter((c) => c.stage === stage)
    const blockers = playbook.blockers.filter((b) => b.stage === stage)

    lines.push(`### ${stage}`)
    lines.push('')

    if (milestones.length > 0) {
      lines.push('**Milestones:**')
      for (const m of milestones) {
        lines.push(
          `- [${m.completed ? 'x' : ' '}] **${m.title}** (~${m.estimatedHours}h · ${m.weight} pts) — ${m.description}`,
        )
      }
      lines.push('')
    }

    if (checkIns.length > 0) {
      lines.push('**Mentor Check-In Windows:**')
      for (const c of checkIns) {
        lines.push(
          `- [${c.completed ? 'x' : ' '}] **${c.title}** (${c.cadence}): ${c.prompt}`,
        )
      }
      lines.push('')
    }

    if (blockers.length > 0) {
      lines.push('**Known Blockers & Mitigations:**')
      for (const b of blockers) {
        lines.push(
          `- **${b.label}** (\`${b.severity}\` · ${b.resolved ? 'resolved' : 'open'}): ${b.mitigation}`,
        )
      }
      lines.push('')
    }
  }

  return lines.join('\n')
}

export function buildFosterSnapshotJson(
  playbook: FosterPlaybook,
  metrics: FosterMetrics,
): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      playbook,
      metrics,
    },
    null,
    2,
  )
}

export function getFosterSnapshotFilename(
  playbook: FosterPlaybook,
  ext: 'json' | 'md',
): string {
  if (ext === 'md') {
    return `${slugifyFilename(playbook.name)}-CONTRIBUTING.md`
  }
  return `${slugifyFilename(playbook.name)}-foster-snapshot.json`
}

export function loadCustomFosterTracks(): FosterPlaybook[] {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return []
    }
    const raw = window.localStorage.getItem(CUSTOM_TRACKS_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter(isValidPlaybook)
  } catch {
    return []
  }
}

export function saveCustomFosterTracks(tracks: FosterPlaybook[]): void {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      window.localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(tracks))
    }
  } catch {
    return
  }
}

