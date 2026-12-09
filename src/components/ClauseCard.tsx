import { useEffect, useMemo, useRef, useState } from 'react'
import { Bookmark, Check, ChevronDown, Clock, Copy, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react'
import { RISK_LEXICON } from '../data/riskLexicon'
import type { CounterClauseDraft } from '../lib/counterGenerator'
import type { AnalyzedClause, RiskLevel, TrapMatch } from '../types/clause'
import { RedlineDiff } from './RedlineDiff'

export interface ClauseCardProps {
  clause: AnalyzedClause
  counterDraft?: CounterClauseDraft
  isActive: boolean
  isBookmarked?: boolean
  isAiEnriched?: boolean
  isAiLoading?: boolean
  alignment: 'left' | 'right'
  onFocusClause: (clauseId: string) => void
  onToggleBookmark?: (clauseId: string) => void
  onAnalyzeClauseWithAi?: (clauseId: string) => void
  onLayoutChange?: () => void
}

interface TextSegment {
  text: string
  risk: RiskLevel | null
}

const RISK_META: Record<
  RiskLevel,
  {
    label: string
    badge: string
    accentBorder: string
    dot: string
    mark: string
  }
> = {
  high: {
    label: 'HIGH RISK',
    badge: 'border-violet/35 bg-violet/10 text-violet',
    accentBorder: 'border-l-violet',
    dot: 'bg-violet shadow-[0_0_8px_rgba(124,58,237,0.65)]',
    mark: 'bg-violet/12 text-violet border-b border-violet/45 px-1 py-0.5 font-medium',
  },
  medium: {
    label: 'MEDIUM RISK',
    badge: 'border-amber/35 bg-amber/10 text-amber',
    accentBorder: 'border-l-amber',
    dot: 'bg-amber',
    mark: 'bg-amber/12 text-amber border-b border-amber/45 px-1 py-0.5 font-medium',
  },
  low: {
    label: 'SAFE CLAUSE',
    badge: 'border-emerald/35 bg-emerald/10 text-emerald',
    accentBorder: 'border-l-emerald',
    dot: 'bg-emerald',
    mark: '',
  },
}

function collectTrapHighlightRanges(
  text: string,
  traps: TrapMatch[],
): Array<{ start: number; end: number; risk: RiskLevel }> {
  if (traps.length === 0) {
    return []
  }

  const lowerText = text.toLowerCase()
  const rawRanges: Array<{ start: number; end: number; risk: RiskLevel }> = []

  for (const trap of traps) {
    let matchedPhrase = false

    for (const rule of RISK_LEXICON) {
      if (rule.category !== trap.category) {
        continue
      }

      for (const phrase of rule.phrases) {
        const idx = lowerText.indexOf(phrase.toLowerCase())
        if (idx !== -1) {
          rawRanges.push({
            start: idx,
            end: idx + phrase.length,
            risk: trap.risk,
          })
          matchedPhrase = true
        }
      }

      for (const pattern of rule.patterns) {
        const flags = pattern.flags.replace(/[gy]/g, '')
        const match = new RegExp(pattern.source, flags).exec(text)
        if (match && match[0]) {
          rawRanges.push({
            start: match.index,
            end: match.index + match[0].length,
            risk: trap.risk,
          })
          matchedPhrase = true
        }
      }
    }

    if (!matchedPhrase && trap.matchedText) {
      const idx = lowerText.indexOf(trap.matchedText.toLowerCase())
      if (idx !== -1) {
        rawRanges.push({
          start: idx,
          end: idx + trap.matchedText.length,
          risk: trap.risk,
        })
      }
    }
  }

  rawRanges.sort((a, b) => a.start - b.start || b.end - a.end)

  const merged: Array<{ start: number; end: number; risk: RiskLevel }> = []
  const priority: Record<RiskLevel, number> = { high: 2, medium: 1, low: 0 }

  for (const range of rawRanges) {
    const prev = merged[merged.length - 1]
    if (!prev || range.start >= prev.end) {
      merged.push({ ...range })
    } else {
      prev.end = Math.max(prev.end, range.end)
      if (priority[range.risk] > priority[prev.risk]) {
        prev.risk = range.risk
      }
    }
  }

  return merged
}

function buildHighlightedSegments(
  text: string,
  traps: TrapMatch[],
): TextSegment[] {
  const ranges = collectTrapHighlightRanges(text, traps)
  if (ranges.length === 0) {
    return [{ text, risk: null }]
  }

  const segments: TextSegment[] = []
  let cursor = 0

  for (const range of ranges) {
    if (range.start > cursor) {
      segments.push({ text: text.slice(cursor, range.start), risk: null })
    }
    segments.push({
      text: text.slice(range.start, range.end),
      risk: range.risk,
    })
    cursor = range.end
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), risk: null })
  }

  return segments
}

async function copyTextToClipboard(value: string): Promise<boolean> {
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

export function ClauseCard({
  clause,
  counterDraft,
  isActive,
  isBookmarked = false,
  isAiEnriched = false,
  isAiLoading = false,
  alignment,
  onFocusClause,
  onToggleBookmark,
  onAnalyzeClauseWithAi,
  onLayoutChange,
}: ClauseCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [copiedMode, setCopiedMode] = useState<'clause' | 'email' | null>(null)
  const copyTimerRef = useRef<number | null>(null)

  const segments = useMemo(
    () => buildHighlightedSegments(clause.text, clause.traps),
    [clause.text, clause.traps],
  )

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const handleToggleDrawer = () => {
    setDrawerOpen((prev) => !prev)
    if (onLayoutChange) {
      window.setTimeout(onLayoutChange, 320)
    }
  }

  const handleCopy = async (mode: 'clause' | 'email', text: string) => {
    const ok = await copyTextToClipboard(text)
    if (!ok) {
      return
    }
    setCopiedMode(mode)
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedMode(null)
    }, 1800)
  }

  const meta = RISK_META[clause.risk]

  return (
    <article
      data-cursor="active"
      onMouseEnter={() => onFocusClause(clause.id)}
      onFocus={() => onFocusClause(clause.id)}
      className={`relative border backdrop-blur-xl bg-white/75 transition-all duration-300 print:break-inside-avoid print:bg-white print:backdrop-blur-none print:shadow-none ${
        isActive
          ? 'border-violet/50 shadow-[0_24px_60px_-24px_rgba(124,58,237,0.22)]'
          : 'border-border shadow-xs hover:border-ink/25'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs font-semibold tabular-nums text-muted">
            {String(clause.index).padStart(2, '0')}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider ${meta.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
          {isAiEnriched && (
            <span className="inline-flex items-center gap-1 border border-violet/35 bg-violet/10 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-violet uppercase">
              <Sparkles className="h-2.5 w-2.5" />
              AI
            </span>
          )}
          <span className="font-mono text-[10px] tracking-wider text-muted uppercase">
            {alignment === 'left' ? 'L-CHANNEL' : 'R-CHANNEL'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums">
          {isActive && (
            <span className="inline-flex items-center gap-1 text-[10px] tracking-wider text-violet uppercase print:hidden">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet" />
              3D Lock
            </span>
          )}
          <span className="text-muted">
            IDX {clause.score.toFixed(2)}
          </span>
          {onAnalyzeClauseWithAi && (
            <button
              type="button"
              data-cursor="active"
              disabled={isAiLoading}
              onClick={() => onAnalyzeClauseWithAi(clause.id)}
              className="inline-flex items-center gap-1 border border-border bg-surface px-2 py-0.5 text-[10px] tracking-wider text-ink uppercase transition-colors hover:border-violet hover:text-violet disabled:opacity-50 print:hidden"
            >
              <Sparkles className="h-3 w-3 text-violet" />
              <span>{isAiLoading ? 'AI...' : 'Deep AI'}</span>
            </button>
          )}
          {onToggleBookmark && (
            <button
              type="button"
              data-cursor="active"
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark clause'}
              onClick={() => onToggleBookmark(clause.id)}
              className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[10px] tracking-wider uppercase transition-colors print:hidden ${
                isBookmarked
                  ? 'border-violet bg-violet text-white'
                  : 'border-border bg-surface text-muted hover:border-violet hover:text-violet'
              }`}
            >
              <Bookmark className="h-3 w-3" />
              <span>{isBookmarked ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <h2 className="font-sans text-xl font-semibold tracking-[-0.02em] text-ink sm:text-2xl">
            {clause.title}
          </h2>
          {clause.risk === 'low' ? (
            <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-emerald" />
          ) : (
            <ShieldAlert
              className={`mt-1 h-5 w-5 shrink-0 ${
                clause.risk === 'high' ? 'text-violet' : 'text-amber'
              }`}
            />
          )}
        </header>

        <div
          className={`border border-border/80 border-l-2 bg-background/70 px-4 py-3.5 ${meta.accentBorder}`}
        >
          <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
            <span>Plain-English Translation</span>
          </div>
          <p className="text-sm font-medium leading-relaxed text-ink">
            {clause.summary}
          </p>
        </div>

        <div className="space-y-2">
          <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
            Original Clause Text
          </div>
          <p className="text-[13.5px] leading-relaxed text-ink/85">
            {segments.map((segment, index) =>
              segment.risk ? (
                <mark key={index} className={RISK_META[segment.risk].mark}>
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
          </p>
        </div>

        {clause.deadlines.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              <Clock className="h-3 w-3" />
              <span>Extracted Deadlines & Terms</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {clause.deadlines.map((deadline) => (
                <div
                  key={deadline.id}
                  title={deadline.consequence}
                  className="inline-flex items-center gap-2 border border-border bg-surface/90 px-2.5 py-1 font-mono text-[11px]"
                >
                  <span className="text-muted">{deadline.label}</span>
                  <span className="font-semibold text-ink">
                    {deadline.timeframe}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {counterDraft && (
          <div className="border-t border-border/80 pt-4">
            <button
              type="button"
              data-cursor="active"
              aria-expanded={drawerOpen}
              onClick={handleToggleDrawer}
              className="flex w-full items-center justify-between gap-3 border border-border bg-surface/90 px-4 py-2.5 text-left transition-colors hover:border-violet/50 print:hidden"
            >
              <span className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-wider text-ink uppercase">
                <Sparkles className="h-3.5 w-3.5 text-violet" />
                <span>Fair Counter-Clause</span>
                <span className="text-muted">
                  ({counterDraft.categories.join(' · ')})
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-muted transition-transform duration-300 ${
                  drawerOpen ? 'rotate-180 text-violet' : ''
                }`}
              />
            </button>

            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out print:grid-rows-[1fr] print:opacity-100 ${
                drawerOpen
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <div className="mt-3 space-y-3 border border-violet/25 bg-violet/[0.04] p-4 print:bg-white">
                  <p className="text-xs leading-relaxed text-muted">
                    {counterDraft.politeNote}
                  </p>
                  <RedlineDiff
                    originalText={clause.text}
                    revisedText={counterDraft.proposedLanguage}
                    risk={clause.risk}
                  />
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <button
                      type="button"
                      data-cursor="active"
                      onClick={() =>
                        handleCopy('clause', counterDraft.proposedLanguage)
                      }
                      className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-medium tracking-wider uppercase transition-all ${
                        copiedMode === 'clause'
                          ? 'border-emerald/45 bg-emerald/10 text-emerald'
                          : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                      }`}
                    >
                      {copiedMode === 'clause' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied Clause</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Fair Clause</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-cursor="active"
                      onClick={() => handleCopy('email', counterDraft.copyText)}
                      className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-medium tracking-wider uppercase transition-all ${
                        copiedMode === 'email'
                          ? 'border-emerald/45 bg-emerald/10 text-emerald'
                          : 'border-border bg-surface text-ink hover:border-violet/50'
                      }`}
                    >
                      {copiedMode === 'email' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied Email</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy With Note</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
