import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Columns2, Copy, Rows2 } from 'lucide-react'
import { diffClauseTexts } from '../lib/diffEngine'
import type { RiskLevel } from '../types/clause'

export interface RedlineDiffProps {
  originalText: string
  revisedText: string
  risk: RiskLevel
  defaultMode?: 'split' | 'inline'
}

const REMOVED_STYLES: Record<RiskLevel, string> = {
  high: 'bg-[#7C3AED]/12 text-[#7C3AED] line-through decoration-[#7C3AED]/70 px-0.5',
  medium:
    'bg-[#D97706]/12 text-[#D97706] line-through decoration-[#D97706]/70 px-0.5',
  low: 'bg-[#7C3AED]/10 text-[#7C3AED] line-through decoration-[#7C3AED]/60 px-0.5',
}

async function copyRevisedText(value: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      return fallbackCopy(value)
    }
  }
  return fallbackCopy(value)
}

function fallbackCopy(value: string): boolean {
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

export function RedlineDiff({
  originalText,
  revisedText,
  risk,
  defaultMode = 'split',
}: RedlineDiffProps) {
  const [mode, setMode] = useState<'split' | 'inline'>(defaultMode)
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  const diff = useMemo(
    () => diffClauseTexts(originalText, revisedText),
    [originalText, revisedText],
  )

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleCopy = async () => {
    const ok = await copyRevisedText(revisedText)
    if (!ok) {
      return
    }
    setCopied(true)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false)
    }, 1800)
  }

  const removedClass = REMOVED_STYLES[risk]

  return (
    <div className="border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/70 px-3.5 py-2">
        <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
          <span className="border border-violet/30 bg-violet/10 px-1.5 py-0.5 text-violet">
            −{diff.removedWords}w
          </span>
          <span className="border border-emerald/30 bg-emerald/10 px-1.5 py-0.5 text-emerald">
            +{diff.addedWords}w
          </span>
          <span className="hidden text-muted sm:inline">
            {diff.unchangedWords}w kept
          </span>
        </div>

        <div className="flex items-center gap-1.5 print:hidden">
          <div className="flex border border-border bg-surface">
            <button
              type="button"
              data-cursor="active"
              onClick={() => setMode('split')}
              className={`inline-flex items-center gap-1 border-r border-border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                mode === 'split'
                  ? 'bg-ink text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Columns2 className="h-3 w-3" />
              <span>Split</span>
            </button>
            <button
              type="button"
              data-cursor="active"
              onClick={() => setMode('inline')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                mode === 'inline'
                  ? 'bg-ink text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Rows2 className="h-3 w-3" />
              <span>Inline</span>
            </button>
          </div>

          <button
            type="button"
            data-cursor="active"
            onClick={() => void handleCopy()}
            className={`inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
              copied
                ? 'border-emerald/45 bg-emerald/10 text-emerald'
                : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy Revised</span>
              </>
            )}
          </button>
        </div>
      </div>

      {mode === 'split' ? (
        <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="p-3.5 sm:p-4">
            <div className="mb-2 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
              Original Text
            </div>
            <p className="text-[13px] leading-relaxed text-ink/85">
              {diff.segments.map((seg, index) => {
                if (seg.kind === 'added') {
                  return null
                }
                if (seg.kind === 'removed') {
                  return (
                    <del key={index} className={removedClass}>
                      {seg.value}
                    </del>
                  )
                }
                return <span key={index}>{seg.value}</span>
              })}
            </p>
          </div>

          <div className="bg-emerald/[0.025] p-3.5 sm:p-4">
            <div className="mb-2 font-mono text-[10px] tracking-[0.14em] text-emerald uppercase">
              Fair Rewrite
            </div>
            <p className="text-[13px] leading-relaxed text-ink">
              {diff.segments.map((seg, index) => {
                if (seg.kind === 'removed') {
                  return null
                }
                if (seg.kind === 'added') {
                  return (
                    <ins
                      key={index}
                      className="border-b border-emerald/45 bg-emerald/12 px-0.5 text-ink no-underline"
                    >
                      {seg.value}
                    </ins>
                  )
                }
                return <span key={index}>{seg.value}</span>
              })}
            </p>
          </div>
        </div>
      ) : (
        <div className="p-3.5 sm:p-4">
          <div className="mb-2 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
            Inline Redline
          </div>
          <p className="text-[13px] leading-relaxed text-ink">
            {diff.segments.map((seg, index) => {
              if (seg.kind === 'removed') {
                return (
                  <del key={index} className={removedClass}>
                    {seg.value}
                  </del>
                )
              }
              if (seg.kind === 'added') {
                return (
                  <ins
                    key={index}
                    className="border-b border-emerald/45 bg-emerald/12 px-0.5 text-ink no-underline"
                  >
                    {seg.value}
                  </ins>
                )
              }
              return <span key={index}>{seg.value}</span>
            })}
          </p>
        </div>
      )}
    </div>
  )
}

