import { useCallback, useEffect, useMemo, useRef } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { AnalyzedClause, RiskLevel } from '../types/clause'

export interface TelemetryRailProps {
  clauses: AnalyzedClause[]
  activeClauseId: string | null
  onSelectClause: (clauseId: string) => void
}

const TICK_COLOR_CLASSES: Record<RiskLevel, string> = {
  high: 'bg-[#7C3AED]',
  medium: 'bg-[#D97706]',
  low: 'bg-[#E4E4E9]',
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

export function TelemetryRail({
  clauses,
  activeClauseId,
  onSelectClause,
}: TelemetryRailProps) {
  const progressBarRef = useRef<HTMLDivElement>(null)
  const percentRef = useRef<HTMLSpanElement>(null)

  const activeOrder = useMemo(() => {
    const idx = clauses.findIndex((clause) => clause.id === activeClauseId)
    return idx === -1 ? null : idx + 1
  }, [clauses, activeClauseId])

  const flaggedClauses = useMemo(
    () => clauses.filter((clause) => clause.risk !== 'low'),
    [clauses],
  )

  const jumpToTrap = useCallback(
    (direction: 'next' | 'prev') => {
      const pool = flaggedClauses.length > 0 ? flaggedClauses : clauses
      if (pool.length === 0) {
        return
      }

      const currentIndex = clauses.findIndex(
        (clause) => clause.id === activeClauseId,
      )

      if (currentIndex === -1) {
        const target = direction === 'next' ? pool[0] : pool[pool.length - 1]
        onSelectClause(target.id)
        return
      }

      if (direction === 'next') {
        const nextTrap =
          pool.find((clause) => {
            const idx = clauses.findIndex((item) => item.id === clause.id)
            return idx > currentIndex
          }) ?? pool[0]
        onSelectClause(nextTrap.id)
        return
      }

      const reversed = [...pool].reverse()
      const prevTrap =
        reversed.find((clause) => {
          const idx = clauses.findIndex((item) => item.id === clause.id)
          return idx < currentIndex
        }) ?? pool[pool.length - 1]
      onSelectClause(prevTrap.id)
    },
    [activeClauseId, clauses, flaggedClauses, onSelectClause],
  )

  useEffect(() => {
    const updateScrollTelemetry = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      )
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll))
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${ratio})`
      }
      if (percentRef.current) {
        percentRef.current.textContent = `${String(Math.round(ratio * 100)).padStart(3, '0')}%`
      }
    }

    updateScrollTelemetry()
    window.addEventListener('scroll', updateScrollTelemetry, { passive: true })
    window.addEventListener('resize', updateScrollTelemetry, { passive: true })

    return () => {
      window.removeEventListener('scroll', updateScrollTelemetry)
      window.removeEventListener('resize', updateScrollTelemetry)
    }
  }, [clauses.length])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isEditableTarget(event.target)
      ) {
        return
      }

      const key = event.key.toLowerCase()
      if (key === 'j') {
        event.preventDefault()
        jumpToTrap('next')
      } else if (key === 'k') {
        event.preventDefault()
        jumpToTrap('prev')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [jumpToTrap])

  if (clauses.length === 0) {
    return null
  }

  const activeText = activeOrder
    ? String(activeOrder).padStart(2, '0')
    : '--'
  const totalText = String(clauses.length).padStart(2, '0')

  return (
    <aside
      aria-label="Clause index telemetry rail"
      className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center border border-border bg-white/80 px-2 py-3 shadow-xs backdrop-blur-md print:hidden lg:flex xl:right-5"
    >
      <div className="mb-2.5 border-b border-border pb-2 text-center font-mono text-[10px] font-medium tabular-nums tracking-wider text-ink">
        [ {activeText} / {totalText} ]
      </div>

      <div className="relative flex items-stretch gap-2.5 py-1">
        <div className="relative w-0.5 overflow-hidden bg-[#E4E4E9]">
          <div
            ref={progressBarRef}
            className="h-full w-full origin-top scale-y-0 bg-violet"
          />
        </div>

        <nav
          aria-label="Clause risk ticks"
          className="flex flex-col items-end gap-1.5"
        >
          {clauses.map((clause) => {
            const isActive = clause.id === activeClauseId
            return (
              <button
                key={clause.id}
                type="button"
                data-cursor="active"
                aria-label={`Jump to clause ${clause.index}: ${clause.title}`}
                onClick={() => onSelectClause(clause.id)}
                className="group relative flex h-3.5 items-center justify-end pl-2"
              >
                <span className="pointer-events-none absolute right-full mr-2.5 hidden whitespace-nowrap border border-border bg-white/95 px-2 py-0.5 font-mono text-[10px] text-ink shadow-xs group-hover:block">
                  {String(clause.index).padStart(2, '0')} · {clause.title}
                </span>
                <span
                  className={`block transition-all duration-200 ${TICK_COLOR_CLASSES[clause.risk]} ${
                    isActive
                      ? 'h-[3px] w-6 shadow-[0_0_8px_rgba(124,58,237,0.45)]'
                      : 'h-[2px] w-3 opacity-80 group-hover:w-5 group-hover:opacity-100'
                  }`}
                />
              </button>
            )
          })}
        </nav>
      </div>

      <div className="mt-2.5 flex w-full flex-col items-center gap-1 border-t border-border pt-2.5">
        <div className="flex w-full items-center justify-between gap-1">
          <button
            type="button"
            data-cursor="active"
            title="Previous trap (K)"
            onClick={() => jumpToTrap('prev')}
            className="flex flex-1 items-center justify-center gap-0.5 border border-border bg-surface px-1.5 py-1 font-mono text-[10px] text-ink transition-colors hover:border-violet hover:text-violet"
          >
            <ChevronUp className="h-3 w-3" />
            <span>K</span>
          </button>
          <button
            type="button"
            data-cursor="active"
            title="Next trap (J)"
            onClick={() => jumpToTrap('next')}
            className="flex flex-1 items-center justify-center gap-0.5 border border-border bg-surface px-1.5 py-1 font-mono text-[10px] text-ink transition-colors hover:border-violet hover:text-violet"
          >
            <ChevronDown className="h-3 w-3" />
            <span>J</span>
          </button>
        </div>

        <span
          ref={percentRef}
          className="mt-1 font-mono text-[9px] tabular-nums tracking-widest text-muted"
        >
          000%
        </span>
      </div>
    </aside>
  )
}

