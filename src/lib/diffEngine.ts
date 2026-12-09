export type DiffKind = 'equal' | 'removed' | 'added'

export interface DiffSegment {
  kind: DiffKind
  value: string
}

export interface DiffResult {
  segments: DiffSegment[]
  addedWords: number
  removedWords: number
  unchangedWords: number
}

const MAX_LCS_TOKENS = 420

function tokenizeWords(text: string): string[] {
  if (!text.trim()) {
    return []
  }
  return text.split(/(\s+)/).filter((token) => token.length > 0)
}

function isWhitespaceToken(token: string): boolean {
  return /^\s+$/.test(token)
}

function mergeAdjacentSegments(raw: DiffSegment[]): DiffSegment[] {
  const merged: DiffSegment[] = []
  for (const seg of raw) {
    if (!seg.value) {
      continue
    }
    const prev = merged[merged.length - 1]
    if (prev && prev.kind === seg.kind) {
      prev.value += seg.value
    } else {
      merged.push({ ...seg })
    }
  }
  return merged
}

function buildFallbackDiff(
  leftTokens: string[],
  rightTokens: string[],
): DiffSegment[] {
  let prefixLen = 0
  const minLen = Math.min(leftTokens.length, rightTokens.length)
  while (
    prefixLen < minLen &&
    leftTokens[prefixLen] === rightTokens[prefixLen]
  ) {
    prefixLen += 1
  }

  let suffixLen = 0
  while (
    suffixLen < minLen - prefixLen &&
    leftTokens[leftTokens.length - 1 - suffixLen] ===
      rightTokens[rightTokens.length - 1 - suffixLen]
  ) {
    suffixLen += 1
  }

  const segments: DiffSegment[] = []
  if (prefixLen > 0) {
    segments.push({
      kind: 'equal',
      value: leftTokens.slice(0, prefixLen).join(''),
    })
  }
  const removedSlice = leftTokens.slice(prefixLen, leftTokens.length - suffixLen)
  if (removedSlice.length > 0) {
    segments.push({ kind: 'removed', value: removedSlice.join('') })
  }
  const addedSlice = rightTokens.slice(prefixLen, rightTokens.length - suffixLen)
  if (addedSlice.length > 0) {
    segments.push({ kind: 'added', value: addedSlice.join('') })
  }
  if (suffixLen > 0) {
    segments.push({
      kind: 'equal',
      value: leftTokens.slice(leftTokens.length - suffixLen).join(''),
    })
  }

  return mergeAdjacentSegments(segments)
}

export function diffClauseTexts(
  originalText: string,
  revisedText: string,
): DiffResult {
  const leftTokens = tokenizeWords(originalText)
  const rightTokens = tokenizeWords(revisedText)

  if (leftTokens.length === 0 && rightTokens.length === 0) {
    return {
      segments: [],
      addedWords: 0,
      removedWords: 0,
      unchangedWords: 0,
    }
  }

  if (leftTokens.length === 0) {
    return {
      segments: [{ kind: 'added', value: revisedText }],
      addedWords: rightTokens.filter((t) => !isWhitespaceToken(t)).length,
      removedWords: 0,
      unchangedWords: 0,
    }
  }

  if (rightTokens.length === 0) {
    return {
      segments: [{ kind: 'removed', value: originalText }],
      addedWords: 0,
      removedWords: leftTokens.filter((t) => !isWhitespaceToken(t)).length,
      unchangedWords: 0,
    }
  }

  let segments: DiffSegment[]

  if (leftTokens.length > MAX_LCS_TOKENS || rightTokens.length > MAX_LCS_TOKENS) {
    segments = buildFallbackDiff(leftTokens, rightTokens)
  } else {
    const m = leftTokens.length
    const n = rightTokens.length
    const width = n + 1
    const dp = new Uint16Array((m + 1) * width)

    for (let i = m - 1; i >= 0; i -= 1) {
      const rowOffset = i * width
      const nextRowOffset = (i + 1) * width
      for (let j = n - 1; j >= 0; j -= 1) {
        if (leftTokens[i] === rightTokens[j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1
        } else {
          const down = dp[nextRowOffset + j]
          const right = dp[rowOffset + j + 1]
          dp[rowOffset + j] = down >= right ? down : right
        }
      }
    }

    const raw: DiffSegment[] = []
    let i = 0
    let j = 0

    while (i < m && j < n) {
      if (leftTokens[i] === rightTokens[j]) {
        raw.push({ kind: 'equal', value: leftTokens[i] })
        i += 1
        j += 1
      } else if (dp[(i + 1) * width + j] >= dp[i * width + (j + 1)]) {
        raw.push({ kind: 'removed', value: leftTokens[i] })
        i += 1
      } else {
        raw.push({ kind: 'added', value: rightTokens[j] })
        j += 1
      }
    }

    while (i < m) {
      raw.push({ kind: 'removed', value: leftTokens[i] })
      i += 1
    }

    while (j < n) {
      raw.push({ kind: 'added', value: rightTokens[j] })
      j += 1
    }

    segments = mergeAdjacentSegments(raw)
  }

  let addedWords = 0
  let removedWords = 0
  let unchangedWords = 0

  for (const seg of segments) {
    const count = seg.value
      .split(/\s+/)
      .filter((word) => word.length > 0).length
    if (seg.kind === 'added') {
      addedWords += count
    } else if (seg.kind === 'removed') {
      removedWords += count
    } else {
      unchangedWords += count
    }
  }

  return {
    segments,
    addedWords,
    removedWords,
    unchangedWords,
  }
}

