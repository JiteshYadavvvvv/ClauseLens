export interface ParsedClause {
  id: string
  index: number
  sectionNumber: string | null
  title: string
  paragraphs: string[]
  text: string
}

interface HeadingMatch {
  sectionNumber: string
  label: string
  rest: string
}

const SECTION_WORD_PATTERN =
  /^(section|article|clause)\s+(\d+(?:\.\d+)*|[ivxlcdm]+)\s*(?:[.:)—–-]\s*(.*))?$/i

const NUMBERED_PATTERN = /^(\d+(?:\.\d+)+[.)]?|\d+[.)])\s+(.+)$/

function normalizeLineEndings(rawText: string): string {
  return rawText.replace(/\r\n?/g, '\n').trim()
}

function matchHeading(line: string): HeadingMatch | null {
  const trimmed = line.trim()
  if (!trimmed) {
    return null
  }

  const wordMatch = trimmed.match(SECTION_WORD_PATTERN)
  if (wordMatch) {
    const keyword =
      wordMatch[1].charAt(0).toUpperCase() + wordMatch[1].slice(1).toLowerCase()
    const num = wordMatch[2].toUpperCase()
    const sectionNumber = `${keyword} ${num}`
    return {
      sectionNumber,
      label: sectionNumber,
      rest: (wordMatch[3] ?? '').trim(),
    }
  }

  const numMatch = trimmed.match(NUMBERED_PATTERN)
  if (numMatch) {
    const sectionNumber = numMatch[1].replace(/[.)]$/, '')
    return {
      sectionNumber,
      label: `Clause ${sectionNumber}`,
      rest: numMatch[2].trim(),
    }
  }

  return null
}

function countWords(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length
}

function isLikelyHeadingLine(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 85) {
    return false
  }
  if (/[.!?;,]$/.test(trimmed)) {
    return false
  }
  return countWords(trimmed) <= 12
}

function splitTitleAndBody(
  rest: string,
  fallbackTitle: string,
  hasFollowingBody: boolean,
): { title: string; inlineBody: string | null } {
  if (!rest) {
    return { title: fallbackTitle, inlineBody: null }
  }

  const colonMatch = rest.match(/^([^:]{2,70}):\s+(.+)$/)
  if (colonMatch && countWords(colonMatch[1]) <= 10) {
    return { title: colonMatch[1].trim(), inlineBody: colonMatch[2].trim() }
  }

  const dashMatch = rest.match(/^([^—–-]{2,70}?)\s+[—–-]\s+(.+)$/)
  if (dashMatch && countWords(dashMatch[1]) <= 10) {
    return { title: dashMatch[1].trim(), inlineBody: dashMatch[2].trim() }
  }

  const periodSplitMatch = rest.match(/^([^.]{2,60})\.\s+(.+)$/)
  if (
    periodSplitMatch &&
    countWords(periodSplitMatch[1]) <= 7 &&
    !/\d$/.test(periodSplitMatch[1])
  ) {
    return {
      title: periodSplitMatch[1].trim(),
      inlineBody: periodSplitMatch[2].trim(),
    }
  }

  if (hasFollowingBody) {
    if (isLikelyHeadingLine(rest)) {
      return { title: rest, inlineBody: null }
    }
    const stripped = rest.replace(/\.$/, '')
    if (rest.endsWith('.') && countWords(stripped) <= 6 && stripped.length <= 60) {
      return { title: stripped, inlineBody: null }
    }
    return { title: fallbackTitle, inlineBody: rest }
  }

  if (isLikelyHeadingLine(rest) && countWords(rest) <= 8) {
    return { title: rest, inlineBody: null }
  }

  return { title: fallbackTitle, inlineBody: rest }
}

function buildParagraphs(lines: string[]): string[] {
  const paragraphs: string[] = []
  let buffer: string[] = []

  const flush = () => {
    if (buffer.length > 0) {
      paragraphs.push(buffer.join(' ').replace(/\s+/g, ' ').trim())
      buffer = []
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      flush()
    } else {
      buffer.push(trimmed)
    }
  }
  flush()

  return paragraphs
}

function splitPlainParagraphs(normalized: string): ParsedClause[] {
  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean)

  return blocks.map((block, idx) => {
    const index = idx + 1
    const fallbackTitle = `Clause ${index}`
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (lines.length >= 2 && isLikelyHeadingLine(lines[0])) {
      const title = lines[0]
      const paragraphs = [lines.slice(1).join(' ').replace(/\s+/g, ' ').trim()]
      const text = paragraphs.join('\n\n')
      return {
        id: `clause-${index}`,
        index,
        sectionNumber: null,
        title,
        paragraphs,
        text,
      }
    }

    const joined = lines.join(' ').replace(/\s+/g, ' ').trim()
    const colonMatch = joined.match(/^([^:.]{2,60}):\s+(.+)$/)
    if (colonMatch && countWords(colonMatch[1]) <= 6) {
      const title = colonMatch[1].trim()
      const body = colonMatch[2].trim()
      return {
        id: `clause-${index}`,
        index,
        sectionNumber: null,
        title,
        paragraphs: [body],
        text: body,
      }
    }

    return {
      id: `clause-${index}`,
      index,
      sectionNumber: null,
      title: fallbackTitle,
      paragraphs: [joined],
      text: joined,
    }
  })
}

export function splitClauses(rawText: string): ParsedClause[] {
  const normalized = normalizeLineEndings(rawText)
  if (!normalized) {
    return []
  }

  const lines = normalized.split('\n')

  interface RawSection {
    heading: HeadingMatch
    bodyLines: string[]
  }

  const sections: RawSection[] = []
  let preambleLines: string[] = []
  let current: RawSection | null = null

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const trimmed = line.trim()
    const prevNonEmpty = i > 0 ? lines[i - 1].trim() : ''
    const isIndented = /^\s{2,}|\t/.test(line)
    const heading = !isIndented ? matchHeading(trimmed) : null
    const precededByColon = prevNonEmpty.endsWith(':')

    if (heading && !(current && precededByColon)) {
      if (current) {
        sections.push(current)
      }
      current = {
        heading,
        bodyLines: [],
      }
    } else if (current) {
      current.bodyLines.push(line)
    } else {
      preambleLines.push(line)
    }
  }

  if (current) {
    sections.push(current)
  }

  if (sections.length === 0) {
    return splitPlainParagraphs(normalized)
  }

  const clauses: ParsedClause[] = []

  const preambleParagraphs = buildParagraphs(preambleLines)
  if (preambleParagraphs.length > 0) {
    clauses.push({
      id: 'clause-preamble',
      index: 1,
      sectionNumber: null,
      title: 'Preamble',
      paragraphs: preambleParagraphs,
      text: preambleParagraphs.join('\n\n'),
    })
  }

  for (const section of sections) {
    const bodyParagraphs = buildParagraphs(section.bodyLines)
    const { title, inlineBody } = splitTitleAndBody(
      section.heading.rest,
      section.heading.label,
      bodyParagraphs.length > 0,
    )

    const paragraphs = inlineBody ? [inlineBody, ...bodyParagraphs] : bodyParagraphs
    const text = paragraphs.length > 0 ? paragraphs.join('\n\n') : title
    const index = clauses.length + 1

    clauses.push({
      id: `clause-${index}`,
      index,
      sectionNumber: section.heading.sectionNumber,
      title,
      paragraphs,
      text,
    })
  }

  return clauses
}
