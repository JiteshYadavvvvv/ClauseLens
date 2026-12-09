import { useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { FullContractAudit } from '../lib/auditEngine'
import type { CounterClauseDraft } from '../lib/counterGenerator'
import { ClauseCard } from './ClauseCard'

gsap.registerPlugin(ScrollTrigger)

export interface ClauseWalkthroughProps {
  audit: FullContractAudit
  activeClauseId: string | null
  bookmarkedIds?: string[]
  aiClauseIds?: string[]
  aiLoadingClauseId?: string | null
  onActiveClauseChange: (clauseId: string | null) => void
  onToggleBookmark?: (clauseId: string) => void
  onAnalyzeClauseWithAi?: (clauseId: string) => void
}

export function ClauseWalkthrough({
  audit,
  activeClauseId,
  bookmarkedIds = [],
  aiClauseIds = [],
  aiLoadingClauseId = null,
  onActiveClauseChange,
  onToggleBookmark,
  onAnalyzeClauseWithAi,
}: ClauseWalkthroughProps) {
  const walkthroughRef = useRef<HTMLDivElement>(null)

  const countersByClauseId = useMemo(() => {
    const map = new Map<string, CounterClauseDraft>()
    for (const draft of audit.counterDrafts) {
      map.set(draft.clauseId, draft)
    }
    return map
  }, [audit.counterDrafts])

  useEffect(() => {
    const container = walkthroughRef.current
    if (!container) {
      return
    }

    const ctx = gsap.context(() => {
      const slots = gsap.utils.toArray<HTMLElement>('[data-clause-slot]')

      slots.forEach((slot) => {
        const clauseId = slot.dataset.clauseId
        if (!clauseId) {
          return
        }

        ScrollTrigger.create({
          trigger: slot,
          start: 'top center',
          end: 'bottom center',
          onEnter: () => onActiveClauseChange(clauseId),
          onEnterBack: () => onActiveClauseChange(clauseId),
        })
      })

      ScrollTrigger.create({
        trigger: container,
        start: 'top center',
        end: 'bottom center',
        onLeave: () => onActiveClauseChange(null),
        onLeaveBack: () => onActiveClauseChange(null),
      })
    }, container)

    ScrollTrigger.refresh()

    return () => {
      ctx.revert()
    }
  }, [audit.id, audit.clauses.length, onActiveClauseChange])

  const handleLayoutChange = () => {
    ScrollTrigger.refresh()
  }

  return (
    <section
      ref={walkthroughRef}
      aria-label="Clause walkthrough"
      className="relative py-12 print:py-4 sm:py-24"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-y border-border/75 py-3 font-mono text-[10px] tracking-[0.14em] text-muted uppercase sm:mb-12 sm:text-[11px]">
        <span>01 // ASYMMETRIC CLAUSE WALKTHROUGH</span>
        <span className="print:hidden">SCROLL TO LOCK SPATIAL LENS ON EACH SHARD</span>
      </div>

      <div className="space-y-6 print:space-y-4 sm:space-y-12">
        {audit.clauses.map((clause, index) => {
          const alignment = index % 2 === 0 ? 'left' : 'right'
          return (
            <div
              key={clause.id}
              data-clause-slot
              data-clause-id={clause.id}
              className="grid min-h-0 grid-cols-1 items-center py-4 print:block print:min-h-0 print:py-2 sm:min-h-[68vh] sm:py-8 lg:grid-cols-12 lg:gap-8"
            >
              <div
                className={
                  alignment === 'left'
                    ? 'lg:col-span-6 lg:col-start-1'
                    : 'lg:col-span-6 lg:col-start-7'
                }
              >
                <ClauseCard
                  clause={clause}
                  counterDraft={countersByClauseId.get(clause.id)}
                  isActive={activeClauseId === clause.id}
                  isBookmarked={bookmarkedIds.includes(clause.id)}
                  isAiEnriched={aiClauseIds.includes(clause.id)}
                  isAiLoading={aiLoadingClauseId === clause.id}
                  alignment={alignment}
                  onFocusClause={onActiveClauseChange}
                  onToggleBookmark={onToggleBookmark}
                  onAnalyzeClauseWithAi={onAnalyzeClauseWithAi}
                  onLayoutChange={handleLayoutChange}
                />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

